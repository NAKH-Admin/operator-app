// Live sync shared by Arc (index.html) and the Bunker command center (bunker.html, cc.js).
// One Supabase Realtime topic carries every real change in the op_ tables, with its content (supabase/004_live.sql).
// The topic name is a secret handed only to paired devices (op_app_live). No SDK: the Realtime socket protocol
// is small, so this speaks it directly. Load with <script src="live.js"> or import './live.js'; both set window.OpLive.
//
//   const live = OpLive.start({ url, key, rpc, onPatch(msg), onResync(), onStatus(s) });
//   OpLive.apply(state, msg)   // merge one change into an op_app_home snapshot, same rules as op_app_home
//   OpLive.changed()           // tell other open tabs on this device to refresh (BroadcastChannel 'operator')
//
// msg is { t: table, op: 'I'|'U'|'D', row }. onResync fires after a reconnect or when the screen comes back,
// so the caller can pull a full op_app_home and miss nothing. onStatus gets 'live' | 'connecting' | 'off'.
(function () {
  const BC = (() => { try { return new BroadcastChannel('operator'); } catch { return null; } })();
  const DAY = 86400e3;
  const byDesc = (k) => (a, b) => String(b[k] || '').localeCompare(String(a[k] || ''));

  function upsert(list, row, key = 'id') {
    const i = list.findIndex((x) => x[key] === row[key]);
    if (i >= 0) list[i] = { ...list[i], ...row }; else list.push(row);
    return list;
  }
  function drop(list, row, key = 'id') { return list.filter((x) => x[key] !== row[key]); }

  function apply(state, msg) {
    if (!state || !msg || !msg.t) return state;
    const { t, op, row } = msg; const del = op === 'D';
    switch (t) {
      case 'op_cards': {
        let cards = drop(state.cards || [], row);
        if (!del && row.status !== 'closed' && (row.answer == null || row.status === 'working')) cards.push(row);
        state.cards = cards.sort(byDesc('created_at'));
        break;
      }
      case 'op_state': {
        state.state = state.state || {};
        if (del) delete state.state[row.key]; else state.state[row.key] = row.value;
        break;
      }
      case 'op_activity':
        state.activity = (del ? drop(state.activity || [], row) : upsert(state.activity || [], row)).sort(byDesc('at')).slice(0, 25); break;
      case 'op_requests': {
        const r = del ? row : { id: row.id, created_at: row.created_at, updated_at: row.updated_at, text: row.text, status: row.status, reply: row.reply, agent: row.agent, parent: row.parent, convo: row.convo };
        state.requests = (del ? drop(state.requests || [], r) : upsert(state.requests || [], r)).sort(byDesc('created_at')).slice(0, 60); break;
      }
      case 'op_agents':
        state.crew = (del ? drop(state.crew || [], row) : upsert(state.crew || [], row)).sort((a, b) => (a.ord || 0) - (b.ord || 0)); break;
      case 'op_crew_events':
        state.events = (del ? drop(state.events || [], row) : upsert(state.events || [], row)).sort(byDesc('at')).slice(0, 120); break;
      case 'op_jobs': {
        const keep = (j) => j.status === 'open' || j.status === 'waiting' || ((j.status === 'done' || j.status === 'dropped') && Date.now() - new Date(j.done_at || 0) < 3 * DAY);
        const done = (j) => j.status === 'done' || j.status === 'dropped';
        let jobs = drop(state.jobs || [], row);
        if (!del && keep(row)) jobs.push(row);
        state.jobs = jobs.sort((a, b) => (done(a) - done(b)) || String(a.due || '9999').localeCompare(String(b.due || '9999')) || String(a.created_at).localeCompare(String(b.created_at)));
        break;
      }
      case 'op_convos': {
        const keep = (v) => v.state !== 'archived' && (v.state !== 'done' || Date.now() - new Date(v.last_at || 0) < 14 * DAY);
        let convos = drop(state.convos || [], row);
        if (!del && keep(row)) convos.push(row);
        state.convos = convos.sort(byDesc('last_at'));
        break;
      }
      case 'op_convo_posts':
        state.posts = (del ? drop(state.posts || [], row) : upsert(state.posts || [], row)).sort((a, b) => String(a.at).localeCompare(String(b.at))); break;
      case 'op_todos':
        state.todos = (del ? drop(state.todos || [], row) : upsert(state.todos || [], row)).sort((a, b) => (a.ord || 0) - (b.ord || 0)); break;
      default: break; // op_projects and anything new: callers reload what they show
    }
    return state;
  }

  function start({ url, key, rpc, onPatch = () => {}, onResync = () => {}, onStatus = () => {} }) {
    let ws = null, topic = null, ref = 0, beat = null, retry = 0, stopped = false, timer = null, joined = false;
    const wsUrl = url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(key) + '&vsn=1.0.0';
    const send = (m) => { try { ws && ws.readyState === 1 && ws.send(JSON.stringify({ ...m, ref: String(++ref) })); } catch {} };

    async function connect() {
      if (stopped) return;
      clearTimeout(timer); onStatus('connecting');
      try { if (!topic) topic = (await rpc('op_app_live', {}))?.topic; } catch { return later(); }
      if (!topic) return later();
      try { ws = new WebSocket(wsUrl); } catch { return later(); }
      const me = ws; joined = false;
      ws.onopen = () => {
        send({ topic: 'realtime:' + topic, event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } } });
        clearInterval(beat); beat = setInterval(() => send({ topic: 'phoenix', event: 'heartbeat', payload: {} }), 25e3);
      };
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m.event === 'phx_reply' && m.topic === 'realtime:' + topic) {
          if (m.payload?.status === 'ok' && !joined) { joined = true; const again = retry > 0; retry = 0; onStatus('live'); if (again) onResync(); }
          else if (m.payload?.status === 'error') { me.close(); }
        } else if (m.event === 'broadcast' && m.payload?.event === 'change') {
          try { onPatch(m.payload.payload); } catch (err) { console.error('live patch', err); }
        } else if (m.event === 'phx_error' || m.event === 'phx_close') { me.close(); }
      };
      ws.onclose = () => { if (ws === me) { clearInterval(beat); ws = null; joined = false; later(); } };
      ws.onerror = () => { try { me.close(); } catch {} };
    }
    function later() {
      if (stopped) return; onStatus('off');
      retry++; clearTimeout(timer); timer = setTimeout(connect, Math.min(30e3, 500 * 2 ** Math.min(retry, 6)));
    }
    // Phones freeze sockets in the background: when the screen comes back, check the line and catch up.
    const wake = () => {
      if (document.visibilityState !== 'visible' || stopped) return;
      onResync();
      if (!ws || ws.readyState > 1) { retry = Math.max(retry, 1); connect(); }
      else send({ topic: 'phoenix', event: 'heartbeat', payload: {} });
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    if (BC) BC.onmessage = (e) => { if (e.data && e.data.type === 'changed') onResync(); };
    connect();
    return {
      stop() { stopped = true; clearTimeout(timer); clearInterval(beat); try { ws && ws.close(); } catch {} document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); },
      get live() { return joined; },
    };
  }

  function changed() { try { BC && BC.postMessage({ type: 'changed' }); } catch {} }

  window.OpLive = { start, apply, changed };
})();
