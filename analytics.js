/* Аналитика (Google Analytics 4) — только после согласия посетителя, без имён, почт и кодов комнат. */
(function () {
  'use strict';
  const ID = String((window.FIREBASE_CONFIG || {}).measurementId || '').trim();
  const K = 'kh_consent';
  const store = {
    get() { try { return localStorage.getItem(K); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(K, v); } catch (e) {} }
  };
  const GAMES = ['paint', 'word', 'number', 'slide', 'escape', 'escapeh', 'firewater', 'egg', 'chips', 'tictactoe', 'memory', 'monster', 'questions', 'seabattle', 'truth', 'tictactoe-bot', 'memory-bot', 'number-bot', 'seabattle-bot'];
  const pageName = () => (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
  const cleanUrl = () => location.origin + location.pathname + location.search;   /* без #room=… */
  const optedOut = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  const status = () => (optedOut() ? 'denied' : store.get());   /* granted | denied | null */
  const queue = []; let loaded = false;

  /* Собственные обезличенные счётчики для панели владельца: только числа по дням, без имён и кодов комнат. */
  const OWN = {
    page_view: () => 'views',
    game_open: p => p.game && 'open_' + p.game,
    game_complete: p => p.host && p.game && ['game_complete', 'done_' + p.game],   /* считает только хозяин комнаты, чтобы не удваивать */
    room_created: () => 'room_created', partner_joined: () => 'partner_joined', invite_sent: () => 'invite_sent', lobby_invite: () => 'lobby_invite', open_created: () => 'open_created', open_joined: () => 'open_joined', code_shared: () => 'code_shared', report_sent: () => 'report_sent', friend_request: () => 'friend_request',
    friend_added: () => 'friend_added', profile_saved: p => ['profile_saved', p.method === 'telegram' ? 'saved_tg' : p.method === 'google' ? 'saved_google' : null].filter(Boolean), tg_login: () => ['tg_app', 'saved_tg'], feedback_sent: () => 'feedback_sent', auth_pick: p => 'auth_pick_' + (p.method === 'telegram' ? 'tg' : 'google'), name_set: () => 'name_set',
    promo_view: () => 'promo_view', promo_click: p => ['promo_click', 'promo_click_' + (p.where === 'end' ? 'end' : 'home')]
  };
  /* Главная новичка работает без Firebase (режим lite из boot.js): журнал и счётчики уходят через воркер */
  const isLite = () => window.__khMode === 'lite' && !window.firebase;
  const devId = () => { try { let d = localStorage.getItem('kh_dev'); if (!d) { d = Math.random().toString(36).slice(2, 12); localStorage.setItem('kh_dev', d); } return d.replace(/[^a-z0-9]/g, '').slice(0, 12); } catch (e) { return ''; } };
  const WORKER = 'https://twosome-bot.sergiykudrych2001.workers.dev';
  const post = body => { const d = devId(); if (!d) return Promise.resolve(false); return fetch(WORKER + '/act', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ d }, body)), keepalive: true }).then(r => r.ok || r.status === 429, () => false).catch(() => false); };
  async function own(name, params) {
    try {
      const f = OWN[name], keys = f && f(params || {}); if (!keys) return;
      try { if (localStorage.getItem('kh_me') === '1' || localStorage.getItem('kh_owner') === '1') return; } catch (e) {}   /* свои заходы и игры владельца не считаем нигде */
      if (/^promo_/.test(name)) { try { if (localStorage.getItem('kh_me') === '1' || localStorage.getItem('kh_owner') === '1') return; } catch (e) {} }   /* свои нажатия на рекламу не считаем */
      if (isLite()) { const ok = await post({ k: [].concat(keys) }); if (!ok && window.__khUpgrade) { await window.__khUpgrade(); return own(name, params); } return; }   /* только счётчики событий; «уникальные люди» посчитаются, когда подключится Firebase */
      if (!window.Profile && window.__khBoot) await window.__khBoot;   /* главная грузит Firebase позже: ждём */
      if (!(window.Profile && window.firebase && firebase.database && Profile.init)) return;
      const uid = await Profile.init(); if (!uid) return;
      const db = firebase.database(), inc = firebase.database.ServerValue.increment(1), day = new Date().toISOString().slice(0, 10);
      const add = k => db.ref('stats/daily/' + day + '/' + k).set(inc).catch(() => {});
      let last = null; try { last = localStorage.getItem('kh_seen_day'); } catch (e) {}
      if (last !== day) {
        try { localStorage.setItem('kh_seen_day', day); } catch (e) {}
        db.ref('stats/users/' + day + '/' + uid).set(1).then(() => add('users')).catch(() => {});
        db.ref('stats/seen/' + uid).set(1).then(() => { add('newusers'); db.ref('stats/total/users').set(inc).catch(() => {}); }).catch(() => {});
      }
      [].concat(keys).forEach(add);
    } catch (e) {}
  }

  /* Журнал действий для владельца: ник, время, что сделал. Ведётся для всех посетителей, включая Telegram (раскрыто в политике конфиденциальности); свои действия владельца не пишутся. */
  const ACT = new Set(['page_view', 'game_open', 'room_created', 'partner_joined', 'invite_sent', 'lobby_invite', 'open_created', 'open_joined', 'code_shared', 'report_sent', 'friend_request', 'friend_added', 'profile_saved', 'auth_pick', 'tg_login', 'feedback_sent', 'name_set', 'chat_sent', 'game_complete', 'promo_click', 'bot_game', 'game_return', 'game_again']);
  let actN = 0, actLast = '', actAt = 0;
  async function act(name, params) {
    try {
      if (!ACT.has(name) || actN >= 150) return;
      try { if (localStorage.getItem('kh_me') === '1' || localStorage.getItem('kh_owner') === '1') return; } catch (e) {}   /* свои действия не пишем */
      const p = params || {}, g = String(p.game || p.method || (name === 'page_view' || GAMES.includes(pageName()) ? pageName() : '') || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20);
      const cl = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 60);
      let who = cl(p.who), det = cl(p.det), x = '';
      if (name === 'friend_request' || name === 'friend_added') { try { if (!who) who = cl(window.__khw); window.__khw = ''; } catch (e) {} }
      if (name === 'page_view' && pageName() === 'index') { try { if (sessionStorage.getItem('kh_ing')) { det = 'home'; sessionStorage.removeItem('kh_ing'); } } catch (e) {} }   /* вернулся из игры на главную */
      if (name === 'chat_sent') { try { x = who + '\n' + String(window.__khx || '').replace(/\s+/g, ' ').trim().slice(0, 140); window.__khx = ''; } catch (e) {} }
      else if (who || det) x = who + '\n' + det;   /* текст сообщения в чате, только в журнал владельца (не в Google Analytics) */
      const key = name + '|' + g + '|' + x, now = Date.now();
      if (key === actLast && now - actAt < 2000) return;   /* не дублируем одно и то же подряд */
      actLast = key; actAt = now;
      if (isLite()) {
        let n = ''; try { n = String((window.Profile && Profile.name && Profile.name()) || localStorage.getItem('kh_name') || ''); } catch (e) {}
        const rec = { a: name, n: n.slice(0, 40) };
        if (g) rec.g = g;
        if (x) rec.x = x;
        try { rec.s = window.Profile && Profile.inTg && Profile.inTg() ? 'tg' : 'web'; } catch (e) {}
        try { const c = String(localStorage.getItem('kh_fcode') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12); if (c) rec.c = c; } catch (e) {}
        actN++;
        const ok = await post(rec);
        if (!ok && window.__khUpgrade) { actLast = ''; actN--; await window.__khUpgrade(); return act(name, params); }   /* воркер недоступен: пишем через Firebase, как раньше */
        return;
      }
      if (!window.Profile && window.__khBoot) await window.__khBoot;   /* главная грузит Firebase позже: ждём */
      if (!(window.Profile && window.firebase && firebase.database && Profile.init)) return;
      const uid = await Profile.init(); if (!uid) return;
      let n = ''; try { n = String((Profile.name && Profile.name()) || ''); } catch (e) {}
      const rec = { u: uid, n: (n || 'без имени').slice(0, 40), a: name, t: firebase.database.ServerValue.TIMESTAMP };
      if (g) rec.g = g;
      if (x) rec.x = x;
      try { rec.s = Profile.inTg && Profile.inTg() ? 'tg' : 'web'; } catch (e) {}   /* откуда зашёл: Telegram или браузер */
      try {   /* код друга и устройство: чтобы в журнале видеть код человека и когда он меняется */
        const c = String(localStorage.getItem('kh_fcode') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12); if (c) rec.c = c;
        let d = localStorage.getItem('kh_dev'); if (!d) { d = Math.random().toString(36).slice(2, 12); localStorage.setItem('kh_dev', d); } rec.d = d.replace(/[^a-z0-9]/g, '').slice(0, 12);
      } catch (e) {}
      actN++;
      firebase.database().ref('activity/' + new Date().toISOString().slice(0, 10)).push(rec).catch(() => {});
    } catch (e) {}
  }

  function load() {
    if (loaded || !ID || status() !== 'granted') return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', ID, { send_page_view: false, anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
    const s = document.createElement('script'); s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID);
    document.head.appendChild(s);
    gtag('event', 'page_view', { page_title: document.title, page_location: cleanUrl(), page_path: location.pathname });
    queue.splice(0).forEach(e => { gtag('event', e[0], e[1]); });
  }

  const T = window.Track = {
    enabled: !!ID,
    status,
    event(name, params) {
      act(name, Object.assign({ screen: pageName() }, params || {}));
      if (params && (params.who !== undefined || params.det !== undefined)) { params = Object.assign({}, params); delete params.who; delete params.det; }   /* имена и подробности только в журнал владельца, не в Google Analytics */   /* журнал владельца ведётся всегда, независимо от согласия на Google Analytics */
      const p = Object.assign({ screen: pageName() }, params || {});
      if (status() !== 'denied') own(name, p);   /* свои обезличенные счётчики для панели: не зависят от согласия на Google Analytics (только «Отказаться» их отключает) */
      if (!ID || status() === 'denied') return;
      if (loaded) gtag('event', name, p); else if (queue.length < 50) queue.push([name, p]);
    },
    set(v) {
      store.set(v);
      if (v === 'granted') load();
      else { queue.length = 0; if (loaded) { window['ga-disable-' + ID] = true; } }
      const b = document.getElementById('kh-consent'); if (b) b.remove();
      document.dispatchEvent(new Event('kh-consent'));
    }
  };

  function banner() {
    const css = document.createElement('style');
    css.textContent = `#kh-consent{position:fixed;left:0;right:0;bottom:0;z-index:80;padding:10px 10px max(10px,env(safe-area-inset-bottom));pointer-events:none}
#kh-consent .kc{pointer-events:auto;max-width:480px;margin:0 auto;padding:14px 16px;border-radius:20px;background:#fff;color:#4A1236;box-shadow:0 14px 40px -10px rgba(74,18,54,.6);font:500 13px/1.4 Manrope,system-ui,sans-serif}
#kh-consent p{margin:0 0 10px}#kh-consent a{color:#C2185B}
#kh-consent .kb{display:flex;gap:8px}
#kh-consent button{flex:1;padding:11px;border-radius:12px;border:1.5px solid #C2185B;background:#fff;color:#C2185B;font:700 14px Manrope,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
#kh-consent button.y{background:#C2185B;color:#fff}`;
    document.head.appendChild(css);
    const d = document.createElement('div'); d.id = 'kh-consent';
    d.innerHTML = `<div class="kc" role="dialog" aria-label="Согласие на статистику"><p>Мы используем Google Analytics для анонимной статистики. Подробнее — в <a href="${window.LANG === 'en' ? 'privacy-en.html' : 'privacy.html'}">политике конфиденциальности</a>.</p><div class="kb"><button type="button" data-v="denied">Отказаться</button><button type="button" class="y" data-v="granted">Принять</button></div></div>`;
    d.onclick = e => { const b = e.target.closest('button'); if (b) T.set(b.dataset.v); };
    document.body.appendChild(d);
  }

  function euZone() {
    try {
      const z = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      return /^Europe\/(Berlin|Busingen|Paris|Madrid|Rome|Vatican|San_Marino|Lisbon|Amsterdam|Brussels|Vienna|Warsaw|Prague|Budapest|Bucharest|Sofia|Athens|Helsinki|Mariehamn|Stockholm|Copenhagen|Dublin|London|Jersey|Guernsey|Isle_of_Man|Zurich|Vaduz|Vilnius|Riga|Tallinn|Zagreb|Ljubljana|Bratislava|Luxembourg|Malta|Monaco|Oslo|Andorra)$|^Atlantic\/(Madeira|Canary|Azores|Reykjavik)$/.test(z);
    } catch (e) { return false; }
  }

  const start = () => {
    setTimeout(() => { if (!GAMES.includes(pageName())) act('page_view'); }, 1500);
    if (status() !== 'denied') setTimeout(() => own('page_view'), 1600);   /* просмотр страницы и «новый человек» считаем и без согласия на GA */   /* заход на страницу — в журнал владельца всегда (ник к этому моменту уже известен) */
    if (!ID) return;
    if (status() === 'granted') load(); else if (status() === null && !/^privacy/.test(pageName()) && !euZone()) {   /* в ЕС/Великобритании/Швейцарии согласие спрашивает Google (окно AdSense), второе окно не показываем */
      const show = () => { if (document.querySelector('.pf-ov')) return setTimeout(show, 700); banner(); };   /* не поверх окна «Как вас зовут?» */
      setTimeout(show, 900);
    }
    if (GAMES.includes(pageName())) {
      document.addEventListener('click', e => {   /* «Играть ещё» после партии */
        const b = e.target.closest && e.target.closest('[data-act="again"]'); if (!b) return;
        let who = ''; try { const P = window.Profile; const o = P && P.names && P.names[3 - P.me]; who = (o && o.name) || ''; } catch (x) {}
        T.event('game_again', { game: pageName(), who });
      }, true);
      try { sessionStorage.setItem('kh_ing', '1'); } catch (e) {}
      (async () => {
        let who = '', det = 'self';
        try {
          const P = window.Profile; if (P && P.ready) await P.ready;
          if (P && P.me === 2) { det = 'invited'; for (let i = 0; i < 12 && !who; i++) { const o = P.names && P.names[1]; if (o && o.name) who = o.name; else await new Promise(r => setTimeout(r, 250)); } }
        } catch (e) {}
        T.event('game_open', { game: pageName(), who, det });
      })();
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* Обезличенный счётчик посещений и источников для панели владельца — работает без согласия:
   только числа по дням (сколько людей, откуда пришли), без имён, почт, кодов комнат и без передачи третьим лицам. */
(function () {
  'use strict';
  const MAP = [[/threads\./, 'th'], [/instagram\./, 'ig'], [/tiktok\./, 'tt'], [/google\.|googlequicksearch/, 'google'], [/facebook\.|fb\./, 'fb'], [/t\.me|telegram/, 'tg'], [/vk\.(com|ru)/, 'vk'], [/bing\.|yandex\.|duckduckgo/, 'search']];
  function inTg() { try { return !!(window.Telegram && Telegram.WebApp && Telegram.WebApp.initData) || /tgWebApp(Data|Platform|Version)=/.test(location.hash) || !!sessionStorage.getItem('kh_tg'); } catch (e) { return false; } }
  function src() {
    try {
      const f = new URLSearchParams(location.search).get('from');
      if (/^(ig|th|tt|tg)$/.test(f || '')) return f;
      if (/^[a-z0-9][a-z0-9_-]{1,23}$/.test(f || '')) return 'c_' + f;   /* рекламная ссылка из панели: ?from=название */
    } catch (e) {}
    if (inTg()) return 'tg';   /* открыто как мини-приложение Telegram: у него нет referrer, раньше это считалось «напрямую» */
    let r = ''; try { r = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
    if (!r || r === location.hostname) return 'direct';
    for (const [re, k] of MAP) if (re.test(r)) return k;
    return 'other';
  }
  /* Первый источник игрока: запоминаем один раз на устройстве (kh_src) и отправляем серверу вместе с очками — виден в панели в разделе «Игроки».
     Только короткая метка (vk, tg, google_ads, c_название…), без адресов и без переписки. */
  function first() {
    try {
      let s = localStorage.getItem('kh_src'); if (s && !(s === 'direct' && inTg())) return s;   /* «direct» у человека из Telegram — старая ошибка, исправляем на tg */
      const q = new URLSearchParams(location.search); let v = '';
      const u = q.get('utm_source'); if (u) v = 'u_' + u;
      if (!v && q.get('gclid')) v = 'google_ads';
      if (!v) { const sp = (window.Telegram && Telegram.WebApp && Telegram.WebApp.initDataUnsafe && Telegram.WebApp.initDataUnsafe.start_param) || q.get('tgWebAppStartParam') || (function () { try { return new URLSearchParams(location.hash.slice(1)).get('tgWebAppStartParam') || ''; } catch (e) { return ''; } })(); if (sp) v = 'tgapp_' + sp; }
      if (!v) { v = src(); if (v === 'other') { try { v = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) {} } }
      s = String(v || 'direct').toLowerCase().replace(/[^a-z0-9_.:\-]/g, '').replace(/^[^a-z0-9]+/, '').slice(0, 40) || 'direct';
      localStorage.setItem('kh_src', s); return s;
    } catch (e) { return ''; }
  }
  window.KhSrc = first; first();
  async function count() {
    if (/panel\.html$/.test(location.pathname)) return;
    /* свои заходы не считаем: ?me=1 включает исключение на этом устройстве, ?me=0 выключает; где открывалась панель — тоже не считаем */
    try {
      const m = new URLSearchParams(location.search).get('me');
      if (m === '1') localStorage.setItem('kh_me', '1'); else if (m === '0') localStorage.removeItem('kh_me');
      if (localStorage.getItem('kh_me') === '1' || localStorage.getItem('kh_owner') === '1') return;
    } catch (e) {}
    try { if (window.__khVisit) await window.__khVisit; } catch (e) {}   /* лёгкий счётчик (visit.js) уже мог посчитать заход */
    let ss = null; try { ss = sessionStorage.getItem('kh_vis'); } catch (e) {}
    if (ss) return;                                   /* одно посещение на сессию, не каждая страница */
    try { sessionStorage.setItem('kh_vis', '1'); } catch (e) {}
    if (isLite()) {   /* visit.js не отправил заход: считаем через воркер */
      const day = new Date().toISOString().slice(0, 10), k = ['v_all', 'v_' + src()];
      let d = null; try { d = localStorage.getItem('kh_vday'); } catch (e) {}
      if (d !== day) { try { localStorage.setItem('kh_vday', day); } catch (e) {} k.push('p_all'); }
      await post({ k }); return;
    }
    if (!window.Profile && window.__khBoot) await window.__khBoot;
    if (!(window.Profile && Profile.init && window.firebase)) return;
    const uid = await Profile.init(); if (!uid) return;
    const db = firebase.database(), inc = firebase.database.ServerValue.increment(1), day = new Date().toISOString().slice(0, 10);
    const add = k => db.ref('stats/daily/' + day + '/' + k).set(inc).catch(() => {});
    add('v_all'); add('v_' + src());
    let d = null; try { d = localStorage.getItem('kh_vday'); } catch (e) {}
    if (d !== day) { try { localStorage.setItem('kh_vday', day); } catch (e) {} add('p_all'); }
  }
  const go = () => setTimeout(() => { count().catch(() => {}); }, 1200);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
