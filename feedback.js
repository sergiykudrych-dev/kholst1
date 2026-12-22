/* Окно отзыва после партии. Подключается из profile.js один раз за загрузку страницы.
   Показываем не навязчиво: не чаще раза в сутки, после отправки не показываем неделю.
   Отзыв уходит в базу: feedback/{id} = {u, n, g, r, m, l, t}. Читает только владелец (панель, вкладка «Отзывы»). */
(function () {
  'use strict';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const DAY = 864e5, KEY = 'kh_fb';
  const st = () => { try { return JSON.parse(ls.get(KEY)) || {}; } catch (e) { return {}; } };
  const GN = { paint: 'Рисование', word: 'Слово', number: 'Число', slide: 'Горка', escape: 'Побег вдвоём', escapeh: 'Побег: Хард', firewater: 'Огонь и Вода', egg: 'Яйцо', chips: 'Фишки', tictactoe: 'Крестики-нолики', memory: 'Память', monster: 'Монстр', questions: 'Вопросы', truth: 'Правда или действие', seabattle: 'Морской бой' };
  let shown = false;

  function css() {
    if (document.getElementById('fbcss')) return;
    const s = document.createElement('style'); s.id = 'fbcss';
    s.textContent = `.fb-ov{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));background:rgba(40,8,32,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:fbin .25s ease-out}
@keyframes fbin{from{opacity:0}to{opacity:1}}
.fb{width:100%;max-width:400px;max-height:100%;overflow:auto;background:#FFF7FA;color:#4A1236;border-radius:26px;padding:22px 20px 18px;box-shadow:0 30px 60px -20px rgba(20,0,30,.7);font:600 15px/1.45 Manrope,system-ui,-apple-system,sans-serif}
.fb h2{margin:0 0 6px;font:700 24px/1.15 Fredoka,Manrope,system-ui,sans-serif;color:#C2185B}
.fb p{margin:0 0 12px;color:#6b3a57}
.fb .st{display:flex;gap:4px;justify-content:center;margin:2px 0 12px}
.fb .st button{border:0;background:none;font-size:34px;line-height:1;padding:2px 4px;cursor:pointer;color:#E7CFDB;transition:transform .12s,color .12s}
.fb .st button.on{color:#F5A623;transform:scale(1.08)}
.fb textarea{width:100%;box-sizing:border-box;min-height:96px;resize:vertical;border:2px solid #F0C9DA;border-radius:16px;padding:11px 13px;font:600 15px/1.4 inherit;font-family:inherit;color:#4A1236;background:#fff}
.fb textarea:focus{outline:none;border-color:#E8548C}
.fb .row{display:flex;gap:8px;margin-top:12px}
.fb .go,.fb .no{flex:1;border-radius:16px;padding:13px 10px;font:800 15px Manrope,system-ui,sans-serif;cursor:pointer;border:0}
.fb .go{background:#C2185B;color:#fff}.fb .go:disabled{opacity:.5}
.fb .no{background:#F6E3EB;color:#7a4562;flex:.7}
.fb .msg{min-height:18px;margin-top:8px;font-size:13px;text-align:center;color:#9B1C1C}
.fb .ok{padding:22px 4px;text-align:center;font:700 20px/1.3 Fredoka,Manrope,system-ui,sans-serif;color:#1E6B45}
.fb button:focus-visible,.fb textarea:focus-visible{outline:3px solid #E8548C;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.fb-ov{animation:none}}`;
    document.head.appendChild(s);
  }

  function open(game, force) {
    if (shown) return; shown = true; css();
    const P = window.Profile || {}, name = (P.name && P.name()) || '', prev = document.activeElement;
    const ov = document.createElement('div'); ov.className = 'fb-ov';
    const box = document.createElement('div'); box.className = 'fb'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'fbt');
    ov.appendChild(box);
    const h = document.createElement('h2'); h.id = 'fbt';
    const a = document.createElement('span'); a.textContent = 'Привет,'; h.appendChild(a);
    if (name) { h.appendChild(document.createTextNode(' ')); const b = document.createElement('span'); b.textContent = name; h.appendChild(b); }
    h.appendChild(document.createTextNode('!'));
    const p1 = document.createElement('p'); p1.textContent = 'Извини, что отвлекаю. Напиши, как тебе игра? Может, ты заметил(а) какие-то недоработки?';
    const stars = document.createElement('div'); stars.className = 'st'; stars.setAttribute('role', 'group'); stars.setAttribute('aria-label', 'Оценка игры');
    let rate = 0;
    const sb = [1, 2, 3, 4, 5].map(n => { const b = document.createElement('button'); b.type = 'button'; b.textContent = '★'; b.setAttribute('aria-label', 'Оценка ' + n + ' из 5'); b.onclick = () => { rate = rate === n ? 0 : n; sb.forEach((x, i) => x.classList.toggle('on', i < rate)); upd(); }; stars.appendChild(b); return b; });
    const ta = document.createElement('textarea'); ta.maxLength = 600; ta.setAttribute('placeholder', 'Что понравилось, что сломалось, чего не хватает…'); ta.setAttribute('aria-label', 'Ваш отзыв');
    const msg = document.createElement('div'); msg.className = 'msg'; msg.setAttribute('role', 'status');
    const row = document.createElement('div'); row.className = 'row';
    const go = document.createElement('button'); go.type = 'button'; go.className = 'go'; go.textContent = 'Отправить'; go.disabled = true;
    const no = document.createElement('button'); no.type = 'button'; no.className = 'no'; no.textContent = 'Не сейчас';
    row.append(go, no); box.append(h, p1, stars, ta, row, msg);
    const upd = () => { go.disabled = !(rate || ta.value.trim().length >= 2); };
    ta.addEventListener('input', upd);
    const close = (skip) => {
      document.removeEventListener('keydown', key, true); ov.remove(); document.body.style.overflow = ov._ov || '';
      if (skip) { const s = st(); s.skip = Date.now(); ls.set(KEY, JSON.stringify(s)); }
      try { prev && prev.focus && prev.focus(); } catch (e) {}
    };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(true); } };
    no.onclick = () => close(true);
    go.onclick = async () => {
      go.disabled = true; msg.textContent = '';
      try {
        const uid = await P.init();
        if (!uid) throw new Error('no uid');
        const rec = { u: uid, n: (name || '').slice(0, 20), g: String(game || '').slice(0, 24), m: ta.value.trim().slice(0, 600), l: String(document.documentElement.lang || '').slice(0, 5), t: firebase.database.ServerValue.TIMESTAMP };
        if (rate) rec.r = rate;
        try { const c = localStorage.getItem('kh_fcode'); if (c) rec.c = String(c).replace(/[^A-Za-z0-9]/g, '').slice(0, 12); } catch (e) {}
        await firebase.database().ref('feedback').push(rec);
        const s = st(); s.sent = Date.now(); ls.set(KEY, JSON.stringify(s));
        try { window.Track && Track.event('feedback_sent', { game: game, rating: rate || 0 }); } catch (e) {}
        box.textContent = ''; const ok = document.createElement('div'); ok.className = 'ok'; ok.textContent = 'Спасибо! Это очень помогает 💗'; box.appendChild(ok);
        setTimeout(() => close(false), 1800);
      } catch (e) { msg.textContent = 'Не получилось отправить. Попробуйте ещё раз чуть позже.'; upd(); }
    };
    ov._ov = document.body.style.overflow; document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', key, true);
    document.body.appendChild(ov); setTimeout(() => ta.focus({ preventScroll: true }), 50);
  }

  /* вызывается, когда партия закончилась */
  function maybe(game) {
    let force = false; try { force = /[?&]fb=1\b/.test(location.search); } catch (e) {}
    if (!force) {
      try { if (ls.get('kh_me') === '1' || ls.get('kh_owner') === '1') return; } catch (e) {}
      const s = st(), now = Date.now();
      if (s.sent && now - s.sent < 7 * DAY) return;
      if (s.skip && now - s.skip < DAY) return;
    }
    setTimeout(() => open(game), 2500);
  }
  window.Feedback = { maybe: maybe, open: open };
})();
