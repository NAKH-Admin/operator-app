// The Bunker command center: the live layer over the 3D office. Stats strip, Needs you (answer cards right here),
// Today (overdue and due jobs, the live feed), and a command bar with voice that asks the Crew through the same door
// Arc uses (op_app_ask). TV mode (#tv or the TV button) makes it big, cycles the views and hides the cursor.
// Everything here reads op_app_home; nothing is invented. Money figures appear only once the Crew publishes them.

const CC_CSS = `
  :root { --cc-gold: #d8b46a; --cc-red: #ef8a80; --cc-green: #7fd1a3; --cc-glass: rgba(14,16,22,.62); --cc-line: rgba(255,255,255,.1); --cc-dim: #8d8b86; }
  #top { padding-bottom: 8px; }
  #top .cc-clock { position: absolute; left: 50%; transform: translateX(-50%); text-align: center; pointer-events: none; }
  #top .cc-clock b { display: block; font: 600 22px -apple-system, "SF Pro Display", sans-serif; letter-spacing: .5px; font-variant-numeric: tabular-nums; }
  #top .cc-clock span { font-size: 11px; letter-spacing: 1.6px; text-transform: uppercase; color: var(--cc-dim); }
  #top .cc-chip { pointer-events: auto; margin-left: 6px; font-size: 12px; padding: 6px 11px; border-radius: 99px; border: 1px solid #2a2a33; background: rgba(20,20,26,.7); color: #cfcdc7; white-space: nowrap; }
  #top .cc-chip.live { border-color: rgba(127,209,163,.5); color: #bfead2; }
  #top .cc-chip.stop { border-color: rgba(239,138,128,.7); color: #ffc9c2; background: rgba(90,24,20,.6); }
  #top .cc-first { margin-left: auto; }
  #top .cc-first ~ a { margin-left: 6px; }
  #cc-kpis { position: fixed; top: calc(env(safe-area-inset-top) + 58px); left: 50%; transform: translateX(-50%); z-index: 5; display: flex; gap: 0; width: max-content; max-width: 96vw; overflow-x: auto; scrollbar-width: none; padding: 0 6px; border-radius: 12px;
    background: var(--cc-glass); border: 1px solid var(--cc-line); backdrop-filter: blur(14px) saturate(140%); -webkit-backdrop-filter: blur(14px) saturate(140%); }
  #cc-kpis::-webkit-scrollbar { display: none; }
  /* one slim taskbar: number and label on a single line, thin dividers, no separate cards */
  .cc-kpi { flex: none; display: flex; align-items: baseline; gap: 7px; padding: 7px 14px; background: none; border: 0; border-radius: 0; position: relative;
    cursor: pointer; text-align: left; font-family: inherit; color: inherit; transition: background .2s; }
  .cc-kpi + .cc-kpi::before { content: ''; position: absolute; left: 0; top: 9px; bottom: 9px; width: 1px; background: var(--cc-line); }
  .cc-kpi:hover { background: rgba(255,255,255,.04); }
  .cc-kpi b { display: inline; font: 650 16px -apple-system, "SF Pro Display", sans-serif; font-variant-numeric: tabular-nums; line-height: 1.1; }
  .cc-kpi span { font-size: 10px; letter-spacing: 1.1px; white-space: nowrap; text-transform: uppercase; color: var(--cc-dim); }
  .cc-kpi.hot b { color: #ffb4aa; }
  .cc-kpi.good b { color: #a9e8c4; }
  .cc-kpi.bump { animation: ccbump .6s ease; }
  @keyframes ccbump { 40% { transform: scale(1.06); border-color: var(--cc-gold); } }
  .cc-rail { position: fixed; top: calc(env(safe-area-inset-top) + 104px); bottom: calc(env(safe-area-inset-bottom) + 150px); width: min(340px, 27vw); z-index: 5; display: flex; flex-direction: column;
    border-radius: 18px; background: var(--cc-glass); border: 1px solid var(--cc-line); backdrop-filter: blur(16px) saturate(140%); -webkit-backdrop-filter: blur(16px) saturate(140%); box-shadow: 0 12px 40px rgba(0,0,0,.35);
    transition: transform .35s ease, opacity .35s ease; }
  #cc-needs { left: 16px; } #cc-today { right: 16px; }
  .cc-rail.shut { opacity: 0; pointer-events: none; } #cc-needs.shut { transform: translateX(-30px); } #cc-today.shut { transform: translateX(30px); }
  .cc-rail header { display: flex; align-items: center; gap: 8px; padding: 13px 14px 9px; border-bottom: 1px solid rgba(255,255,255,.06); }
  .cc-rail header h2 { margin: 0; font-size: 13px; letter-spacing: 1.6px; text-transform: uppercase; font-weight: 650; }
  .cc-rail header em { font-style: normal; font-size: 12px; color: var(--cc-dim); margin-left: auto; }
  .cc-rail header button { border: 0; background: rgba(255,255,255,.07); color: #ccc; width: 24px; height: 24px; border-radius: 50%; cursor: pointer; font-size: 12px; }
  .cc-list { overflow-y: auto; padding: 6px 10px 10px; scrollbar-width: thin; flex: 1; }
  .cc-card { padding: 8px 8px; margin: 0; border-radius: 8px; background: none; border: 1px solid transparent; border-bottom-color: var(--cc-line); cursor: pointer; transition: opacity .3s, transform .3s, background .2s; }
  /* slim rows: who and the ask on two short lines; the reason, buttons and Arc link open on hover or tap */
  .cc-card:hover, .cc-card.open { background: rgba(255,255,255,.04); }
  #cc-needs { bottom: auto; max-height: calc(100vh - 254px); } body.tv #cc-needs { max-height: calc(100vh - 238px); }   /* fits its rows, scrolls when long */
  .cc-card p, .cc-card .cc-acts, .cc-card .cc-open, .cc-card .cc-detail, .cc-card .cc-reasons, .cc-card .cc-askit { display: none; }
  .cc-card.open .cc-detail, .cc-card:focus-within .cc-detail { display: block; } .cc-card.open .cc-reasons, .cc-card:focus-within .cc-reasons { display: block; }
  .cc-card.open .cc-askit, .cc-card:focus-within .cc-askit, .cc-card:hover .cc-askit { display: inline-block; }
  .cc-detail { margin: 8px 0 0; padding: 8px 10px; border-radius: 8px; background: rgba(0,0,0,.25); border: 1px solid var(--cc-line); font-size: 12px; line-height: 1.45; color: #dcd8cf; white-space: pre-wrap; max-height: 260px; overflow-y: auto; cursor: text; user-select: text; }
  .cc-reasons { margin: 6px 0 0; padding-left: 16px; font-size: 11.5px; color: #b9b6af; line-height: 1.4; }
  .cc-askit { margin: 8px 10px 0 0; font: 600 11.5px -apple-system, sans-serif; padding: 5px 10px; border-radius: 99px; cursor: pointer; border: 1px solid rgba(216,180,106,.45); background: rgba(216,180,106,.12); color: #f1dfb6; }
  .cc-askit:hover { background: rgba(216,180,106,.22); }
  .cc-card:hover p, .cc-card.open p, .cc-card:focus-within p { display: -webkit-box; }
  .cc-card:hover .cc-acts, .cc-card.open .cc-acts, .cc-card:focus-within .cc-acts { display: flex; }
  .cc-card:hover .cc-open, .cc-card.open .cc-open, .cc-card:focus-within .cc-open { display: inline-block; }
  .cc-card.gone { opacity: 0; transform: translateX(-20px); }
  .cc-meta { display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: var(--cc-dim); margin-bottom: 2px; }
  .cc-meta i { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
  .cc-meta .v { margin-left: auto; font-size: 9px; letter-spacing: 1.2px; text-transform: uppercase; color: #9d9a93; }
  .cc-card h4 { margin: 0; font-size: 13px; font-weight: 600; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .cc-card.open h4, .cc-card:hover h4 { white-space: normal; }
  .cc-card p { margin: 4px 0 0; font-size: 12px; color: #b9b6af; line-height: 1.35; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .cc-acts { gap: 5px; margin-top: 8px; }
  .cc-acts button { flex: 1; font: 600 11.5px -apple-system, sans-serif; padding: 6px 0; border-radius: 9px; cursor: pointer; border: 1px solid rgba(255,255,255,.09); background: rgba(255,255,255,.06); color: #e6e3dc; }
  .cc-acts button:hover { background: rgba(255,255,255,.13); }
  .cc-acts button.yes { background: rgba(127,209,163,.2); border-color: rgba(127,209,163,.45); color: #d4f5e2; }
  .cc-acts button.no { color: #ffc9c2; }
  .cc-sec { font-size: 10px; letter-spacing: 1.5px; text-transform: uppercase; color: var(--cc-dim); margin: 12px 4px 4px; display: flex; gap: 6px; }
  .cc-sec b { color: #ffb4aa; font-weight: 650; } .cc-sec.ok b { color: var(--cc-gold); }
  .cc-job { display: flex; gap: 8px; align-items: flex-start; padding: 7px 4px; border-bottom: 1px solid rgba(255,255,255,.05); font-size: 12.5px; cursor: pointer; }
  .cc-job:hover { background: rgba(255,255,255,.04); }
  .cc-job i { flex: none; width: 7px; height: 7px; border-radius: 50%; margin-top: 5px; }
  .cc-job small { display: block; color: var(--cc-dim); font-size: 11px; margin-top: 1px; }
  .cc-job .d { margin-left: auto; flex: none; font-size: 11px; color: var(--cc-dim); font-variant-numeric: tabular-nums; }
  .cc-job .d.late { color: #ffb4aa; }
  .cc-ev { padding: 6px 4px; font-size: 12px; color: #d8d5ce; border-bottom: 1px solid rgba(255,255,255,.04); }
  .cc-ev b { font-weight: 600; } .cc-ev small { color: var(--cc-dim); margin-left: 4px; }
  .cc-open { margin-top: 7px; font-size: 11.5px; color: #cbbf9f; text-decoration: none; } .cc-open:hover { color: var(--cc-gold); text-decoration: underline; }
  .cc-card.flash { border-color: var(--cc-gold); border-radius: 8px; box-shadow: 0 0 0 2px rgba(216,180,106,.35); }
  .cc-empty { color: var(--cc-dim); font-size: 12.5px; padding: 14px 6px; text-align: center; }
  #cc-ask { display: flex; gap: 6px; align-items: center; }
  #cc-ask input { flex: 1; min-width: 160px; font: 14px -apple-system, sans-serif; color: #f1efe9; background: rgba(0,0,0,.35); border: 1px solid rgba(255,255,255,.12); border-radius: 12px; padding: 9px 12px; outline: none; }
  #cc-ask input:focus { border-color: rgba(216,180,106,.6); }
  #cc-ask select { font: 12px -apple-system, sans-serif; color: #d9d6cf; background: rgba(0,0,0,.35); border: 1px solid rgba(255,255,255,.12); border-radius: 10px; padding: 8px 6px; }
  #dock #cc-ask button { padding: 8px 12px; border-radius: 12px; }
  #dock #cc-ask .mic { width: 38px; justify-content: center; padding: 8px 0; font-size: 15px; }
  #dock #cc-ask .mic.rec { background: rgba(239,138,128,.3); border-color: var(--cc-red); animation: ccpulse 1.2s infinite; } #dock #cc-ask .mic.quiet { opacity: .7; }
  #dock #cc-ask .send { background: var(--cc-gold); color: #0a0a0c; border-color: var(--cc-gold); font-weight: 650; }
  @keyframes ccpulse { 50% { box-shadow: 0 0 0 6px rgba(239,138,128,.15); } }
  #cc-sugg button { color: #cbbf9f !important; }
  #cc-mail { position: fixed; inset: 0; z-index: 30; display: none; align-items: center; justify-content: center; background: rgba(6,7,10,.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
  #cc-mail.show { display: flex; }
  #cc-mail .box { width: min(760px, 94vw); height: min(86vh, 900px); display: flex; flex-direction: column; border-radius: 16px; overflow: hidden; background: #111318; border: 1px solid var(--cc-line); box-shadow: 0 30px 80px rgba(0,0,0,.5); }
  #cc-mail .hd { padding: 16px 20px 12px; border-bottom: 1px solid var(--cc-line); font: 13px -apple-system, sans-serif; color: #cfcdc7; }
  #cc-mail .hd div { display: flex; gap: 10px; padding: 2px 0; } #cc-mail .hd b { width: 58px; flex: none; color: var(--cc-dim); font-weight: 500; }
  #cc-mail .hd .subj { color: #f4f1ea; font-weight: 600; } #cc-mail .note { margin-top: 6px; font-size: 12px; color: var(--cc-dim); }
  #cc-mail iframe { flex: 1; width: 100%; border: 0; background: #fff; }
  #cc-mail .wait { flex: 1; display: flex; align-items: center; justify-content: center; color: var(--cc-dim); font: 14px -apple-system, sans-serif; }
  #cc-mail .err { padding: 10px 20px; color: #ffc9c2; background: rgba(90,24,20,.45); font: 13px -apple-system, sans-serif; display: none; }
  #cc-mail .ft { display: flex; gap: 8px; justify-content: flex-end; padding: 12px 16px; border-top: 1px solid var(--cc-line); }
  #cc-mail .ft button { font: 600 13px -apple-system, sans-serif; padding: 9px 18px; border-radius: 99px; border: 1px solid #2a2a33; background: transparent; color: #cfcdc7; cursor: pointer; }
  #cc-mail .ft .go { background: var(--cc-gold); border-color: var(--cc-gold); color: #16120e; } #cc-mail .ft .go:disabled { opacity: .4; cursor: default; }
  .cc-card .cc-view { margin-top: 8px; font: 600 12px -apple-system, sans-serif; color: var(--cc-gold); background: none; border: 1px solid rgba(216,180,106,.4); border-radius: 99px; padding: 6px 12px; cursor: pointer; }
  #cc-reply { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(env(safe-area-inset-bottom) + 160px); z-index: 6; width: min(680px, 92vw); display: none;
    padding: 12px 16px; border-radius: 16px; background: rgba(14,16,22,.78); border: 1px solid rgba(216,180,106,.35); backdrop-filter: blur(16px); font-size: 14px; line-height: 1.45; box-shadow: 0 12px 40px rgba(0,0,0,.45); }
  #cc-reply.show { display: block; }
  #cc-reply .q { font-size: 11px; color: var(--cc-dim); margin-bottom: 4px; letter-spacing: .3px; }
  #cc-reply .wait { color: var(--cc-dim); } #cc-reply .wait::after { content: ' …'; animation: ccdots 1.2s steps(3) infinite; }
  #cc-reply button { position: absolute; top: 8px; right: 8px; border: 0; background: none; color: #999; cursor: pointer; font-size: 14px; }
  @keyframes ccdots { 50% { opacity: .3; } }
  #feed { display: none; }
  #cc-toast { position: fixed; left: 50%; top: calc(env(safe-area-inset-top) + 130px); transform: translateX(-50%); z-index: 9; padding: 8px 14px; border-radius: 99px; background: rgba(14,16,22,.85); border: 1px solid var(--cc-line); font-size: 13px; opacity: 0; transition: opacity .3s; pointer-events: none; }
  body.cc-hide #cc-kpis, body.cc-hide .cc-rail, body.cc-hide #cc-reply { display: none !important; }
  #top button.on { background: rgba(216,180,106,.22); border-color: rgba(216,180,106,.55); color: #f4e3bd; }
  body.tv #dock { width: min(820px, 90vw); transition: opacity .4s; } body.tv:not(.cc-moved) #dock:not(:focus-within):not(:has(.mic.rec)) { opacity: 0; pointer-events: none; }
  body.tv { cursor: none; } body.tv.cc-moved { cursor: default; }
  body.tv #cc-kpis { top: calc(env(safe-area-inset-top) + 66px); } body.tv .cc-kpi { padding: 9px 18px; } body.tv .cc-kpi b { font-size: 20px; } body.tv .cc-kpi span { font-size: 11px; }
  body.tv #top .cc-clock b { font-size: 30px; } body.tv #top h1 { font-size: 22px; }
  body.tv .cc-rail { top: calc(env(safe-area-inset-top) + 118px); bottom: calc(env(safe-area-inset-bottom) + 120px); width: min(400px, 26vw); }
  body.tv .cc-card h4 { font-size: 14.5px; } body.tv .cc-card { padding: 10px 8px; } body.tv .cc-card p, body.tv .cc-job, body.tv .cc-ev { font-size: 14px; }
  body.tv #dock .row:not(:first-child) { display: none; } body.tv #cc-sugg { display: none !important; }
  @media (max-width: 900px) { .cc-rail { display: none; } #top .cc-clock { display: none; } }
  @media (max-width: 520px) { #cc-kpis { top: calc(env(safe-area-inset-top) + 84px); } .cc-kpi { padding: 6px 10px; } .cc-kpi b { font-size: 14px; } #cc-ask select { display: none; } }
  /* ---------- Mac look (Dec 31): a menu bar on top, widgets down the right, a dock at the bottom. One accent (gold), quiet greys ---------- */
  #top { height: 30px; padding: env(safe-area-inset-top) 10px 0; gap: 2px; background: rgba(18,19,24,.55); border-bottom: 1px solid rgba(255,255,255,.07);
    backdrop-filter: blur(24px) saturate(160%); -webkit-backdrop-filter: blur(24px) saturate(160%); pointer-events: auto; font-size: 13px; }
  #top .dot { width: 7px; height: 7px; margin: 0 6px 0 4px; } #top .dot.on { box-shadow: none; }
  #top h1 { font-size: 13px; font-weight: 700; letter-spacing: 0; margin-right: 10px; }
  #top .s { font-size: 13px; color: rgba(255,255,255,.55); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  #top a, #top button, #top .cc-chip { margin-left: 0; font: 500 13px -apple-system, BlinkMacSystemFont, sans-serif; color: rgba(255,255,255,.86); background: none; border: 0; padding: 3px 9px; border-radius: 5px; white-space: nowrap; }
  #top a:hover, #top button:hover { background: rgba(255,255,255,.12); }
  #top button.on { background: rgba(255,255,255,.16); color: #fff; border: 0; }
  #top .cc-first { margin-left: 0; } #top .cc-chip.live { color: #a9e8c4; } #top .cc-chip.stop { color: #fff; background: rgba(200,60,50,.75); }
  #top .cc-clock { position: static; transform: none; pointer-events: none; padding: 0 6px 0 10px; font: 500 13px -apple-system, sans-serif; color: rgba(255,255,255,.86); white-space: nowrap; font-variant-numeric: tabular-nums; }
  #cc-kpis { position: static; transform: none; margin-left: auto; padding: 0; background: none; border: 0; border-radius: 0; backdrop-filter: none; -webkit-backdrop-filter: none; max-width: none; overflow: visible; gap: 2px; }
  .cc-kpi { padding: 3px 9px; border-radius: 5px; align-items: center; gap: 5px; }
  .cc-kpi + .cc-kpi::before { display: none; } .cc-kpi:hover { background: rgba(255,255,255,.12); }
  .cc-kpi b { font: 600 13px -apple-system, sans-serif; color: rgba(255,255,255,.92); }
  .cc-kpi span { font-size: 13px; letter-spacing: 0; text-transform: none; color: rgba(255,255,255,.6); }
  .cc-kpi.hot b { color: #ffb4aa; } .cc-kpi.good b { color: rgba(255,255,255,.92); }
  .cc-kpi[data-k="open"], .cc-kpi[data-k="waiting"], .cc-kpi[data-k="working"], .cc-kpi[data-k="late"]:not(.hot) { display: none; }
  #top .cc-sep { width: 1px; height: 14px; background: rgba(255,255,255,.14); margin: 0 6px; flex: none; }
  /* widgets: Needs you over Today, one column on the right like Notification Center */
  #cc-side { position: fixed; right: 10px; top: calc(env(safe-area-inset-top) + 40px); bottom: calc(env(safe-area-inset-bottom) + 96px); width: min(330px, 26vw); z-index: 5;
    display: flex; flex-direction: column; gap: 10px; pointer-events: none; transition: opacity .6s ease, translate .6s ease; }
  #cc-side .cc-rail { position: static; width: auto; max-height: none; pointer-events: auto; border-radius: 16px; background: rgba(22,23,29,.6); border: 1px solid rgba(255,255,255,.08);
    box-shadow: 0 8px 30px rgba(0,0,0,.28); backdrop-filter: blur(28px) saturate(170%); -webkit-backdrop-filter: blur(28px) saturate(170%); transform: none; min-height: 0; }
  #cc-side #cc-needs { flex: 0 1 auto; max-height: 52%; } #cc-side #cc-today { flex: 0 1 auto; }   /* widgets fit what they hold */
  #cc-side .cc-rail.shut { display: none; }
  .cc-rail header { padding: 11px 14px 6px; border-bottom: 0; }
  .cc-rail header h2 { font-size: 12px; letter-spacing: 0; text-transform: none; font-weight: 600; color: rgba(255,255,255,.7); }
  .cc-rail header em { font-size: 12px; }
  .cc-rail header button { width: 18px; height: 18px; font-size: 9px; background: rgba(255,255,255,.08); opacity: 0; transition: opacity .2s; } .cc-rail:hover header button { opacity: 1; }
  .cc-list { padding: 0 8px 8px; }
  .cc-card { border-radius: 10px; border-bottom-color: transparent; padding: 7px 8px; } .cc-card + .cc-card { margin-top: 1px; }
  .cc-card h4 { font-size: 13px; font-weight: 500; }
  .cc-meta { font-size: 11px; } .cc-meta .v { font-size: 10px; letter-spacing: .4px; }
  .cc-sec { font-size: 11px; letter-spacing: 0; text-transform: none; margin: 10px 6px 2px; font-weight: 600; }
  .cc-job, .cc-ev { border-bottom: 0; padding: 6px 6px; border-radius: 8px; font-size: 12.5px; }
  .cc-empty { font-size: 12px; padding: 4px 6px 8px; text-align: left; }
  /* long real titles: two lines (title plus who) and the full text on hover */
  .cc-job > div { min-width: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
  .cc-job small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cc-ev { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }
  .cc-job:hover > div, .cc-ev:hover { -webkit-line-clamp: unset; } .cc-job:hover small { white-space: normal; }
  .cc-acts button { border-radius: 7px; } .cc-acts button.yes { background: rgba(216,180,106,.22); border-color: rgba(216,180,106,.45); color: #f4e3bd; }
  /* the dock: ask the Crew and the crew; views and suggestions come up when you reach for it */
  #dock { bottom: calc(env(safe-area-inset-bottom) + 10px); padding: 6px; border-radius: 20px; background: rgba(28,29,36,.42); border: 1px solid rgba(255,255,255,.12);
    backdrop-filter: blur(30px) saturate(180%); -webkit-backdrop-filter: blur(30px) saturate(180%); box-shadow: 0 10px 40px rgba(0,0,0,.35); }
  #dock .row + .row { border-top: 0; margin-top: 4px; padding-top: 0; }
  #dock #views, #dock #cc-sugg { display: none; } #dock:hover #views, #dock:focus-within #views, #dock:focus-within #cc-sugg { display: flex; }
  #dock button { background: none; border-color: transparent; border-radius: 10px; } #dock button:hover { background: rgba(255,255,255,.1); }
  #dock button.on { background: rgba(255,255,255,.12); border-color: transparent; color: #fff; }
  #cc-ask input { border-radius: 12px; background: rgba(255,255,255,.06); border-color: rgba(255,255,255,.08); }
  #cc-ask select { background: rgba(255,255,255,.06); border-color: rgba(255,255,255,.08); }
  #cc-toast { top: calc(env(safe-area-inset-top) + 44px); }
  /* in the room: no floor labels, slim name tags, activity pills only for someone waiting on you (the desk screens show the work) */
  .room { display: none; }
  .tag .n { font-size: 11px; font-weight: 500; padding: 2px 8px; background: rgba(18,19,24,.6); border-color: rgba(255,255,255,.06); box-shadow: none; }
  .tag .t { display: none !important; }   /* the desk screens and the person card show what they are doing */
  body.cc-hide #cc-side { display: none !important; }
  body.intro #cc-side { opacity: 0 !important; translate: 0 -10px; }
  body.tv #top { height: 38px; } body.tv #top, body.tv #top a, body.tv #top button, body.tv .cc-kpi b, body.tv .cc-kpi span, body.tv #top .cc-clock, body.tv #top .s, body.tv #top h1 { font-size: 16px; }
  body.tv #cc-side { top: calc(env(safe-area-inset-top) + 50px); width: min(400px, 26vw); }
  @media (max-width: 900px) { #cc-side { display: none; } #top .cc-clock { display: block; } }
  @media (max-width: 700px) { #top .s, #top .cc-sep, #top a, #top #tour, .cc-kpi span { display: none; } }
  @media (max-width: 520px) { #top { flex-wrap: nowrap; } .cc-kpi { padding: 3px 6px; } }
`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ago = (iso) => { const s = (Date.now() - new Date(iso)) / 1000; return s < 90 ? 'now' : s < 3600 ? Math.round(s / 60) + 'm' : s < 86400 ? Math.round(s / 3600) + 'h' : Math.round(s / 86400) + 'd'; };
const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayOf = (due) => (due ? String(due).slice(0, 10) : null);
const KIND = { draft_email: 'Draft', archive_email: 'Archive', add_reminder: 'Reminder', propose_folder_fix: 'Filing', purge_cleared: 'Clean up', project_plan: 'Plan', project_review: 'Review', project_gate: 'Go ahead?' };
const SUGG = ['What needs me today?', "What's overdue?", 'What did the Crew get done today?', "What's on my calendar this week?", 'Who is waiting on me?'];

export function createCC({ rpc, demo, colors, names, onAgent, dock, changed = () => {} }) {
  const st = document.createElement('style'); st.textContent = CC_CSS; document.head.appendChild(st);
  const $ = (id) => document.getElementById(id);
  const col = (id) => colors[id] || '#d8b46a';
  const who = (id) => names[id || 'chief'] || id || 'Six';

  // ---------- top bar: clock, mode, stop state, TV and HUD toggles ----------
  const top = $('top');
  const clock = document.createElement('div'); clock.className = 'cc-clock';
  const mode = document.createElement('span'); mode.className = 'cc-chip cc-first'; mode.style.display = 'none';
  const arc = top.querySelector('a'); top.insertBefore(mode, arc);
  const tvBtn = document.createElement('button'); tvBtn.textContent = 'TV'; tvBtn.title = 'TV mode (T)'; top.appendChild(tvBtn);
  const hudBtn = document.createElement('button'); hudBtn.textContent = 'Panels'; hudBtn.className = 'on'; hudBtn.title = 'Show or hide the panels (H)'; top.appendChild(hudBtn);
  top.appendChild(clock);
  // like the Mac menu bar: "Thu Dec 31  1:05 AM"
  const tick = () => { const d = new Date(); clock.textContent = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '') + '\u2002' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
  tick(); setInterval(tick, 5000);

  // ---------- stats strip ----------
  const kp = document.createElement('div'); kp.id = 'cc-kpis'; top.insertBefore(kp, mode);
  const sep = document.createElement('i'); sep.className = 'cc-sep'; top.insertBefore(sep, mode);
  const KPIS = [['needs', 'Needs you'], ['late', 'Overdue'], ['today', 'Due today'], ['open', 'Open jobs'], ['waiting', 'Waiting on others'], ['done', 'Done today'], ['working', 'Working now']];
  const kEl = {}, kVal = {};
  for (const [k, label] of KPIS) { const b = document.createElement('button'); b.className = 'cc-kpi'; b.dataset.k = k; b.innerHTML = `<b>·</b><span>${label}</span>`; b.onclick = () => kpiClick(k); kp.appendChild(b); kEl[k] = b; }

  // ---------- rails ----------
  const rail = (id, title) => { const r = document.createElement('section'); r.id = id; r.className = 'cc-rail';
    r.innerHTML = `<header><h2>${title}</h2><em></em><button aria-label="Close">&#10005;</button></header><div class="cc-list"></div>`;
    r.querySelector('button').onclick = () => setRail(r, false); document.body.appendChild(r); return r; };
  const needs = rail('cc-needs', 'Needs you'), today = rail('cc-today', 'Today');
  const side = document.createElement('div'); side.id = 'cc-side'; side.append(needs, today); document.body.appendChild(side);
  const setRail = (r, on) => { r.classList.toggle('shut', !on); try { localStorage.setItem('cc.' + r.id, on ? '1' : '0'); } catch {} };
  for (const r of [needs, today]) { let v = null; try { v = localStorage.getItem('cc.' + r.id); } catch {} if (v === '0') r.classList.add('shut'); }

  // ---------- command bar (top row of the dock) with suggestions and voice ----------
  const ask = document.createElement('div'); ask.className = 'row'; ask.id = 'cc-ask';
  ask.innerHTML = `<button class="mic" title="Talk (hold V)" aria-label="Talk">&#127908;</button><input id="cc-q" placeholder="Ask the Crew anything, or press / to type" autocomplete="off">
    <select id="cc-to" title="Who to ask"><option value="">Six (whole Crew)</option></select><button class="send">Ask</button>`;
  const sugg = document.createElement('div'); sugg.className = 'row'; sugg.id = 'cc-sugg';
  sugg.innerHTML = '<span class="hint">Try</span>' + SUGG.map((s) => `<button>${esc(s)}</button>`).join('');
  const dockEl = $('dock'); dockEl.insertBefore(sugg, dockEl.firstChild); dockEl.insertBefore(ask, dockEl.firstChild);
  const q = $('cc-q'), to = $('cc-to'), mic = ask.querySelector('.mic');
  const reply = document.createElement('div'); reply.id = 'cc-reply'; reply.innerHTML = '<button aria-label="Close">&#10005;</button><div class="q"></div><div class="a"></div><a class="cc-open" href="./">Carry on in Arc</a>'; document.body.appendChild(reply);
  reply.querySelector('button').onclick = () => { reply.classList.remove('show'); pending = null; };
  const toastEl = document.createElement('div'); toastEl.id = 'cc-toast'; document.body.appendChild(toastEl);
  let toastT = 0; const toast = (t) => { toastEl.textContent = t; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => (toastEl.style.opacity = 0), 2200); };

  let data = null, pending = null, replyHide = 0;
  const answered = new Set();
  async function send(text) {
    text = (text || '').trim(); if (!text) return;
    const agent = to.value || null;
    q.value = ''; q.blur();
    pending = { text, agent, at: Date.now() };
    showReply();
    if (demo) { setTimeout(() => { if (pending?.text === text) { pending.demoReply = `${who(agent || 'chief')}: here's where things stand. Three cards need you, two jobs are overdue, and the Crew finished nine things today.`; showReply(); } }, 1800); return; }
    try { await rpc('op_app_ask', agent ? { p_text: text, p_agent: agent } : { p_text: text }); changed(); } catch { pending = null; reply.classList.remove('show'); toast('Did not send. Try again.'); }
  }
  function showReply() {
    if (!pending) return;
    // the newest request with this text, made after we sent it
    const r = (data?.requests || []).find((x) => x.text === pending.text && new Date(x.created_at) > pending.at - 120e3);
    const ans = pending.demoReply || r?.reply;
    reply.querySelector('.q').textContent = `You asked ${pending.agent ? who(pending.agent) : 'the Crew'}: ${pending.text}`;
    const a = reply.querySelector('.a');
    if (ans) { a.className = 'a'; a.textContent = ans; clearTimeout(replyHide); replyHide = setTimeout(() => { reply.classList.remove('show'); pending = null; }, 45000); }
    else { a.className = 'a wait'; a.textContent = r?.status === 'working' || r?.status === 'taken' ? 'Working on it' : 'Sent. Waiting for an answer'; }
    reply.querySelector('.cc-open').href = './#room=' + encodeURIComponent(pending.agent || 'chief');
    reply.style.bottom = (dockEl.offsetHeight + 24) + 'px';
    reply.classList.add('show');
  }
  ask.querySelector('.send').onclick = () => send(q.value);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(q.value); if (e.key === 'Escape') q.blur(); e.stopPropagation(); });
  sugg.querySelectorAll('button').forEach((b) => (b.onclick = () => send(b.textContent)));

  // voice: tap the mic, or hold V (app/voice.js, the same engine as Arc). Pausing to think keeps listening;
  // tapping again, or letting go of V, sends what was heard.
  const PH = 'Ask the Crew anything, or press / to type';
  const voice = window.OpVoice?.supported ? window.OpVoice.createVoice({ lang: 'en-CA',
    onText: (t) => { q.value = t; },
    onState: (st) => { mic.classList.toggle('rec', st !== 'idle'); mic.classList.toggle('quiet', st === 'quiet'); q.placeholder = st === 'quiet' ? 'Still listening…' : st === 'listening' ? 'Listening…' : PH;
      if (st === 'idle' && sendOnStop) { sendOnStop = false; const t = voice.text; voice.reset(); send(t); } },
    onBlocked: () => { toast('Mic not available here. Type instead.'); q.focus(); } }) : null;
  let sendOnStop = false;
  if (!voice) mic.style.display = 'none';
  function listen(on) {
    if (!voice) return;
    if (on && !voice.listening) { q.value = ''; voice.reset(); voice.start(); }
    else if (!on && voice.listening) { sendOnStop = true; voice.stop(); }
  }
  mic.onclick = () => listen(!voice?.listening);
  addEventListener('keydown', (e) => {
    if (/input|textarea|select/i.test(e.target?.tagName || '')) return;
    if (e.key === '/') { e.preventDefault(); q.focus(); }
    else if (e.key === 'v' && !e.repeat) listen(true);
    else if (e.key === 'h') toggleHud();
    else if (e.key === 't') setTV(!document.body.classList.contains('tv'));
    else if (e.key === 'n') setRail(needs, needs.classList.contains('shut'));
  }, true);
  addEventListener('keyup', (e) => { if (e.key === 'v' && voice?.listening) listen(false); });

  // ---------- HUD and TV mode ----------
  function toggleHud() { const h = document.body.classList.toggle('cc-hide'); hudBtn.classList.toggle('on', !h); }
  hudBtn.onclick = toggleHud;
  let tvTimer = 0, moveT = 0, lastInput = 0;
  for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, () => { lastInput = performance.now(); }, true);
  function setTV(on) {
    document.body.classList.toggle('tv', on); tvBtn.classList.toggle('on', on); try { localStorage.setItem('cc.tv', on ? '1' : '0'); } catch {}
    clearInterval(tvTimer);
    const d = dock();
    if (!on) { if (d) { d.setFlat(false); d.goView('overview'); } return; }
    // the TV is a flat panel: the whole office at a glance. Pick a room or a person and it flies there; a minute
    // after the last touch it settles back to the plan
    if (d) d.setFlat(true); else setTimeout(() => dock()?.setFlat(true), 1500);
    tvTimer = setInterval(() => { const dd = dock(); if (dd && performance.now() - lastInput > 60000 && !dd.busy()) dd.setFlat(true); }, 5000);
  }
  tvBtn.onclick = () => setTV(!document.body.classList.contains('tv'));
  addEventListener('pointermove', () => { document.body.classList.add('cc-moved'); clearTimeout(moveT); moveT = setTimeout(() => document.body.classList.remove('cc-moved'), 3000); });
  { let v = null; try { v = localStorage.getItem('cc.tv'); } catch {} if (location.hash.includes('tv') || v === '1') setTimeout(() => setTV(true), 1500); }

  // ---------- View email and Send: the exact email he looked at is the one that goes (op_app_preview / op_app_send) ----------
  // Previews exist only for NAKH, KAY and KAY/Samson draft cards. The email shows in a sandboxed frame (no scripts).
  // Send passes the preview's hash; if the email changed since, the Crew refuses and we show the new one.
  const canSend = (c) => c.kind === 'draft_email' && (demo || /nakh|kay|samson/i.test(c.vault || ''));
  const mail = document.createElement('div'); mail.id = 'cc-mail';
  mail.innerHTML = `<div class="box"><div class="hd"></div><div class="err"></div><div class="wait">Preparing preview</div><iframe sandbox title="Email preview"></iframe>
    <div class="ft"><button class="x">Close</button><button class="go" disabled>Send</button></div></div>`;
  document.body.appendChild(mail);
  const mHd = mail.querySelector('.hd'), mErr = mail.querySelector('.err'), mWait = mail.querySelector('.wait'), mFrame = mail.querySelector('iframe'), mGo = mail.querySelector('.go');
  let mId = null, mHash = null, mTimer = 0, mBusy = false;
  const DEMO_MAIL = { html: '<div style="font:15px Georgia,serif;padding:24px;color:#222">Hi Priya,<br><br>Thanks for reaching out. The January cohort starts Monday, January 12.<br><br>Registrar, NAKH Institute</div>', hash: 'demo', from: 'registrar@nakhinstitute.com', to: 'priya@example.com', cc: '', subject: 'Re: January intake', reply: true };   // sample only
  function closeMail() { mail.classList.remove('show'); clearTimeout(mTimer); mId = mHash = null; mFrame.srcdoc = ''; }
  async function loadMail() {
    if (!mId) return; const id = mId;
    let p = null; try { p = demo ? DEMO_MAIL : await rpc('op_app_preview', { p_id: id }); } catch { p = null; }
    if (id !== mId) return;
    if (!p || !p.html) { mWait.style.display = ''; mFrame.style.display = 'none'; mGo.disabled = true; mHash = null; mTimer = setTimeout(loadMail, 4000); return; }
    mHash = p.hash; mWait.style.display = 'none'; mFrame.style.display = ''; mFrame.srcdoc = p.html; mGo.disabled = false;
    const row = (k, v) => v ? `<div><b>${k}</b><span${k === 'Subject' ? ' class="subj"' : ''}>${esc(Array.isArray(v) ? v.join(', ') : v)}</span></div>` : '';
    mHd.innerHTML = row('From', p.from) + row('To', p.to) + row('Cc', p.cc) + row('Subject', p.subject) + (p.reply ? '<div class="note">The earlier thread is quoted below.</div>' : '');
  }
  function openMail(id) { closeMail(); mId = id; mErr.style.display = 'none'; mHd.innerHTML = ''; mail.classList.add('show'); loadMail(); }
  mail.querySelector('.x').onclick = closeMail;
  mail.addEventListener('click', (e) => { if (e.target === mail) closeMail(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mail.classList.contains('show')) closeMail(); });
  mGo.onclick = async () => {
    if (!mId || !mHash || mBusy) return; mBusy = true; mGo.disabled = true; mGo.textContent = 'Sending';
    const id = mId, hash = mHash;
    try {
      if (!demo) await rpc('op_app_send', { p_id: id, p_hash: hash });
      answered.add(id); closeMail(); render(); changed(); toast('Sent');
    } catch (e) {
      const m = String(e?.message || e || '');
      mErr.textContent = /changed/i.test(m) ? 'The email changed after you looked at it. Look again, then tap Send.' : 'Did not send. Try again.'; mErr.style.display = 'block';
      if (/changed/i.test(m)) { mGo.disabled = true; loadMail(); } else mGo.disabled = false;
    } finally { mBusy = false; mGo.textContent = 'Send'; }
  };

  // ---------- answering cards ----------
  async function answer(id, a, el) {
    answered.add(id); el?.classList.add('gone'); setTimeout(render, 320);
    if (demo) { toast(a === 'yes' ? 'Approved' : a === 'no' ? 'Declined' : a === 'later' ? 'Snoozed' : 'Arc will decide'); return; }
    try { await rpc('op_app_answer', { p_id: id, p_answer: a, p_note: null, p_body: null }); changed(); toast(a === 'yes' ? 'Approved' : a === 'no' ? 'Declined' : a === 'later' ? 'Snoozed' : 'Arc will decide'); }
    catch { answered.delete(id); render(); toast('Did not go through. Try again.'); }
  }
  var openCard = null;
  needs.addEventListener('click', (e) => { const card = e.target.closest('.cc-card'); const ak = e.target.closest('[data-ask]'); if (ak) { if ([...to.options].some((o) => o.value === ak.dataset.ask)) to.value = ak.dataset.ask; q.value = `About "${ak.dataset.title}": `; q.focus(); q.setSelectionRange(q.value.length, q.value.length); return; }
    const vw = e.target.closest('[data-view]'); if (vw) { openMail(vw.closest('.cc-card').dataset.id); return; }
    if (card && !e.target.closest('[data-a], a, .cc-detail')) { const on = !card.classList.contains('open'); needs.querySelectorAll('.cc-card.open').forEach((x) => x.classList.remove('open')); card.classList.toggle('open', on); openCard = on ? card.dataset.id : null; return; }
    const b = e.target.closest('[data-a]'); if (!b) return; const c = b.closest('.cc-card'); answer(c.dataset.id, b.dataset.a, c); });
  today.addEventListener('click', (e) => { const j = e.target.closest('[data-agent]'); if (j) onAgent(j.dataset.agent); });

  function kpiClick(k) {
    if (k === 'needs') { setRail(needs, true); needs.querySelector('.cc-list').scrollTop = 0; }
    else if (k === 'working') { const busy = (data?.crew || []).find((a) => a.state === 'working'); if (busy) onAgent(busy.id); }
    else { setRail(today, true); filter = k === filter ? null : k; render(); }
  }
  let filter = null;

  // ---------- render ----------
  const last = {};
  function setK(k, v, cls) { const el = kEl[k]; if (kVal[k] !== undefined && kVal[k] !== v) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } kVal[k] = v; el.firstChild.textContent = v; el.className = 'cc-kpi' + (cls ? ' ' + cls : '') + (el.classList.contains('bump') ? ' bump' : ''); }
  function render() {
    if (!data) return;
    const s = data.state || {};
    const crew = data.crew || [], jobs = data.jobs || [], cards = (data.cards || []).filter((c) => !answered.has(c.id) && c.status !== 'snoozed');
    const day = localDay();
    const live = jobs.filter((j) => j.status === 'open' || j.status === 'waiting');
    const late = live.filter((j) => dayOf(j.due) && dayOf(j.due) < day), due = live.filter((j) => dayOf(j.due) === day);
    const done = crew.reduce((n, a) => n + (Number(a.done_today) || 0), 0), working = crew.filter((a) => a.state === 'working').length;
    setK('needs', cards.length, cards.length ? 'hot' : 'good'); setK('late', late.length, late.length ? 'hot' : ''); setK('today', due.length);
    setK('open', live.filter((j) => j.status === 'open').length); setK('waiting', live.filter((j) => j.status === 'waiting').length);
    setK('done', done, done ? 'good' : ''); setK('working', `${working}/${crew.length || 12}`);

    // mode chip: stopped beats everything; then live or shadow
    const killed = s.killed === 'true' || s.killed === true;
    mode.style.display = ''; mode.className = 'cc-chip cc-first' + (killed ? ' stop' : s.safe_live === 'true' || s.safe_live === true ? ' live' : '');
    mode.textContent = killed ? 'Stopped' : s.label || (s.safe_live === 'true' || s.safe_live === true ? 'Safe live' : s.mode || 'Shadow');

    // Needs you
    needs.querySelector('em').textContent = cards.length ? `${cards.length} waiting` : '';
    const nl = needs.querySelector('.cc-list');
    const nKey = cards.map((c) => c.id).join();
    if (last.needs !== nKey) { last.needs = nKey;
      nl.innerHTML = cards.length ? cards.slice(0, 40).map((c) => `<div class="cc-card${c.id === openCard ? ' open' : ''}" data-id="${esc(c.id)}">
          <div class="cc-meta"><i style="background:${col(c.agent)}"></i>${esc(who(c.agent))} · ${esc(KIND[c.kind] || c.kind || 'Card')} · ${ago(c.created_at)}${c.vault ? `<span class="v">${esc(c.vault)}</span>` : ''}</div>
          <h4>${esc(c.title)}</h4>${c.why ? `<p>${esc(c.why)}</p>` : ''}${c.detail ? `<div class="cc-detail">${esc(c.detail)}</div>` : ''}${Array.isArray(c.reasons) && c.reasons.length ? `<ul class="cc-reasons">${c.reasons.slice(0, 5).map((r) => `<li>${esc(typeof r === 'string' ? r : r.text || r.reason || '')}</li>`).join('')}</ul>` : ''}
          ${canSend(c) ? `<button class="cc-view" data-view="1">View email</button>` : ''}
          <div class="cc-acts"><button class="yes" data-a="yes">Yes</button><button data-a="later">Later</button><button data-a="decide">You decide</button><button class="no" data-a="no">No</button></div><button class="cc-askit" data-ask="${esc(c.agent || '')}" data-title="${esc(c.title)}">Ask ${esc(who(c.agent))} about this</button><a class="cc-open" href="./#card=${encodeURIComponent(c.id)}">Open in Arc to edit or add a note</a></div>`).join('')
        + (cards.length > 40 ? `<div class="cc-empty">${cards.length - 40} more in Arc</div>` : '')
        : '<div class="cc-empty">Nothing needs you. Nice.</div>'; }

    // Today: overdue, due today, then the live feed
    const tl = today.querySelector('.cc-list');
    const pick = filter === 'open' ? live.filter((j) => j.status === 'open') : filter === 'waiting' ? live.filter((j) => j.status === 'waiting') : filter === 'done' ? jobs.filter((j) => j.status === 'done' && dayOf(j.done_at) === day) : null;
    today.querySelector('em').textContent = filter ? { open: 'Open jobs', waiting: 'Waiting on others', done: 'Done today', late: 'Overdue', today: 'Due today' }[filter] + ' · tap the tile again for all' : day === localDay() ? '' : '';
    const job = (j) => { const dd = dayOf(j.due); const lateJ = dd && dd < day;
      return `<div class="cc-job" data-agent="${esc(j.agent)}"><i style="background:${col(j.agent)}"></i><div>${esc(j.title)}<small>${esc(who(j.agent))}${j.status === 'waiting' ? ' · waiting on ' + esc(j.waiting_on || 'someone') : ''}${j.progress ? ' · ' + esc(j.progress) : ''}</small></div>
        ${dd ? `<span class="d${lateJ ? ' late' : ''}">${lateJ ? Math.round((new Date(day) - new Date(dd)) / 864e5) + 'd late' : dd === day ? 'today' : esc(new Date(dd + 'T12:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }))}</span>` : ''}</div>`; };
    const events = (data.events || []).filter((e) => e.type !== 'started' && e.type !== 'duplicate').slice(0, 14);
    const tKey = JSON.stringify([filter, late.map((j) => j.id + j.status), due.map((j) => j.id + j.status), pick?.map((j) => j.id), events.map((e) => e.id), day]);
    if (last.today !== tKey) { last.today = tKey;
      const soon = live.filter((j) => dayOf(j.due) && dayOf(j.due) > day).sort((a, b) => String(a.due).localeCompare(String(b.due))).slice(0, 6);
      tl.innerHTML = pick ? (pick.map(job).join('') || '<div class="cc-empty">None</div>')
        : `${late.length ? `<div class="cc-sec">Overdue <b>${late.length}</b></div>${late.sort((a, b) => String(a.due).localeCompare(String(b.due))).map(job).join('')}` : ''}
          <div class="cc-sec ok">Due today <b>${due.length}</b></div>${due.map(job).join('') || '<div class="cc-empty">Nothing due today</div>'}
          ${soon.length ? `<div class="cc-sec ok">Coming up</div>${soon.map(job).join('')}` : ''}
          <div class="cc-sec ok">Live</div>${events.map((e) => `<div class="cc-ev"><b style="color:${col(e.agent)}">${esc(who(e.agent))}</b> ${esc(e.text)}<small>${ago(e.at)}</small></div>`).join('') || '<div class="cc-empty">Quiet so far</div>'}`; }

    // who you can ask
    if (to.options.length < 2 && crew.length) for (const a of crew) { const o = document.createElement('option'); o.value = a.id; o.textContent = a.name; to.appendChild(o); }
    if (pending) showReply();
  }

  // a link in from Arc (#card=id): open Needs you and bring that card up
  function showCard(id) { setRail(needs, true); const tryIt = (n) => { const el = needs.querySelector(`.cc-card[data-id="${CSS.escape(id)}"]`); if (el) { openCard = id; el.classList.add('open'); }
    if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 4000); } else if (n) setTimeout(() => tryIt(n - 1), 700); }; tryIt(8); }
  return { update(d) { data = d; render(); }, toast, showCard };
}
