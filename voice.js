// Voice shared by Arc (index.html) and the Bunker command bar (cc.js), so talking feels the same in both.
// Pause to think and nothing is lost: the browser ends recognition after a silence, so a new one starts quietly
// and the words are appended. Only stop() (his tap, or Send) ends it; a full minute of quiet is the only automatic stop.
// One mic at a time: starting one pauses whichever other voice was listening, keeping its words.
//
//   const v = OpVoice.createVoice({ text, onText(text), onState(state, info), onBlocked(reason) });
//   v.start()  v.stop()  v.toggle()  v.pause()  v.reset()   v.text (get/set)   v.listening
//   state: 'listening' | 'quiet' (listening, he has paused) | 'idle'.  info on idle: { failed, blocked }
//   onBlocked: the mic can't be used here ('unsupported', 'not-allowed', ...): offer the keyboard instead.
// Load with <script src="voice.js"> or import './voice.js'; both set window.OpVoice.
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const BLOCKED = ['not-allowed', 'service-not-allowed', 'audio-capture'];
  const join = (...p) => p.map((x) => (x || '').trim()).filter(Boolean).join(' ');
  let active = null;

  function createVoice({ lang = 'en-CA', text = '', quietHintMs = 5000, maxQuietMs = 60000, onText = () => {}, onState = () => {}, onBlocked = () => {} } = {}) {
    let rec = null, base = '', cur = text || '', idle = null, hint = null, failed = '', userStop = false, quiet = false, fastFails = 0;
    const clear = () => { clearTimeout(idle); clearTimeout(hint); };
    const emit = () => onState(rec ? (quiet ? 'quiet' : 'listening') : 'idle', { failed, blocked: false });
    const heard = () => { quiet = false; clear(); hint = setTimeout(() => { quiet = true; emit(); }, quietHintMs); idle = setTimeout(stop, maxQuietMs); };

    function stop() { userStop = true; clear(); quiet = false; if (rec) { try { rec.stop(); } catch {} } }
    function finish() {
      rec = null; clear(); quiet = false; if (active === v) active = null;
      const blocked = BLOCKED.includes(failed) && !cur.trim();
      onState('idle', { failed, blocked });
      if (blocked) onBlocked(failed);
    }
    function segment() {
      const r = new SR(); rec = r; r.lang = lang; r.interimResults = true; r.continuous = true;
      base = cur; const began = Date.now();
      r.onresult = (e) => { if (rec !== r) return; const said = Array.from(e.results).map((x) => x[0].transcript).join(' '); cur = join(base, said); fastFails = 0; onText(cur); heard(); emit(); };
      r.onerror = (e) => { if (rec === r) failed = e.error || 'error'; };
      r.onend = () => {
        if (rec !== r) return;
        // He only paused: keep listening and append, unless he tapped stop or the mic is blocked.
        if (!userStop && !BLOCKED.includes(failed)) {
          fastFails = Date.now() - began < 800 ? fastFails + 1 : 0;
          if (fastFails < 4) { failed = ''; try { segment(); return; } catch {} }
        }
        finish();
      };
      r.start();
    }
    function start() {
      if (!SR) { onBlocked('unsupported'); return false; }
      if (rec) return true;                                  // already listening: ignore a double tap
      if (active && active !== v) { try { active.pause(); } catch {} }
      active = v; failed = ''; userStop = false; fastFails = 0;
      try { segment(); } catch { rec = null; active = null; onBlocked('error'); return false; }
      heard(); emit();
      if (navigator.vibrate) navigator.vibrate(8);
      return true;
    }
    const v = {
      start, stop,
      toggle() { return rec ? (stop(), false) : start(); },
      pause() { if (rec) stop(); },                         // another mic took over: keep the words
      reset() { const r = rec; rec = null; clear(); quiet = false; if (r) { try { r.abort(); } catch {} } cur = ''; if (active === v) active = null; onText(''); onState('idle', { failed: '', blocked: false }); },
      get text() { return cur; },
      set text(t) { cur = t || ''; },
      get listening() { return !!rec; },
    };
    return v;
  }

  window.OpVoice = { createVoice, supported: !!SR, join };
})();
