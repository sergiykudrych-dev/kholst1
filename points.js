/* Очки и подарки. Очки считает сервер (Worker бота) по истории партий; здесь только показ и заказ. */
(function () {
  'use strict';
  const BASE = String(window.TG_AUTH_URL || '').replace(/\/auth$/, '');
  const SUPPORT = 'https://t.me/twosome_support';
  const GIFTS = [['s', 'Малый', 150, 50], ['m', 'Средний', 300, 100], ['l', 'Большой', 750, 250], ['xl', 'Крупный', 1500, 500]];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = window.Points = { data: null };

  async function call(path, body) {
    if (!BASE) throw new Error('off');
    await Profile.init();
    const u = firebase.auth().currentUser; if (!u) throw new Error('auth');
    const idToken = await u.getIdToken();
    let meta = {};
    if (path === '/points') { try { meta = { src: window.KhSrc ? window.KhSrc() : '', ch: Profile.inTg && Profile.inTg() ? 'tg' : 'web' }; } catch (e) {} }
    const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ idToken }, meta, body || {})) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok && !j.error) j.error = 'http';
    return j;
  }
  P.load = async function () {
    try { const j = await call('/points'); if (j.ok) { P.data = j; paintChip(); } return j; } catch (e) { return { ok: false }; }
  };
  let paintChip = function () { const c = document.getElementById('ptsn'); if (c && P.data) c.textContent = P.data.balance; };

  let cssDone = false;
  function css() {
    if (cssDone) return; cssDone = true;
    const s = document.createElement('style');
    s.textContent = `.pt-ov{position:fixed;inset:0;z-index:60;box-sizing:border-box;display:flex;align-items:flex-end;justify-content:center;padding:0;background:rgba(20,4,36,.6);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);font-family:Manrope,system-ui,sans-serif}
.pt-card{position:relative;box-sizing:border-box;width:100%;max-width:560px;max-height:88vh;max-height:88dvh;overflow:auto;padding:22px 18px calc(22px + env(safe-area-inset-bottom));border-radius:30px 30px 0 0;background:#FFF8FA;color:#4A1236;box-shadow:0 -12px 40px rgba(20,4,36,.5)}
.pt-card{scrollbar-width:none;-ms-overflow-style:none}.pt-card::-webkit-scrollbar{display:none}
.pt-card::before{content:'';display:block;width:44px;height:5px;margin:-12px auto 12px;border-radius:3px;background:#E0C3D0}
.pt-x{position:absolute;right:14px;top:18px}
.pt-card h2{margin:0 52px 14px 0;font:800 22px/1.2 Manrope,system-ui,sans-serif;color:#4A1236}
.pt-bal{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:20px;background:linear-gradient(135deg,#4A1457,#8E2A74);color:#fff}
.pt-coin{flex:none;display:block;width:48px;height:48px}.pt-bt{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.pt-n{font-size:14px;font-weight:700;color:#FFE6F0}.pt-n b{font-size:34px;line-height:1;color:#fff;margin-right:4px}
.pt-bar{display:block;height:6px;border-radius:3px;background:rgba(255,255,255,.28);overflow:hidden}.pt-bar i{display:block;height:6px;border-radius:3px;background:#FFD36B}
.pt-bt small{font-size:13px;font-weight:700;color:#FFE6F0}
.pt-lab{margin:18px 2px 4px;font:800 12px Manrope,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#7A4260}
.pt-g{display:block;margin:0 0 8px}
.pt-i{display:flex;align-items:center;gap:10px;padding:12px 0;border-top:1px solid #F3D5E1}.pt-i:first-child{border-top:0}
.pt-i .t{flex:1;min-width:0;display:flex;flex-direction:column}.pt-i b{font-size:16px}.pt-i small{font-size:13px;color:#7A4260}
.pt-i button{flex:none;width:auto;min-height:44px;padding:0 16px;margin:0;border:0;border-radius:22px;background:#C2185B;color:#fff;font:800 13.5px Manrope,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.pt-i button:disabled{background:#EAD7E0;color:#7A4260;cursor:default}
.pt-gst{display:flex;flex-direction:column;gap:6px;margin:10px 0 0;padding:12px;border-radius:16px;background:#FFF1D6;border:1.5px solid #F2A81D;font-size:13px;line-height:1.4;color:#6B4400}.pt-gst b{font-size:15px}.pt-gst .r{display:flex;gap:8px;margin-top:4px}.pt-gst button{flex:1;min-height:42px;border-radius:21px;border:1.5px solid transparent;font:800 14px Manrope,system-ui,sans-serif;cursor:pointer}.pt-gst .tg{background:#229ED9;color:#fff}.pt-gst .gg{background:#fff;border-color:#C2185B;color:#C2185B}
.pt-note{margin:6px 2px;font-size:13px;line-height:1.45;color:#6B3A55}.pt-warn{color:#B5295C;font-weight:700}
.pt-cf{margin:12px 0;padding:14px;border-radius:18px;background:#fff;text-align:center;font-weight:700}.pt-cf .r{display:flex;gap:8px;margin-top:10px}
.pt-cf button,.pt-ok{flex:1;min-height:46px;border:0;border-radius:14px;font:800 15px Manrope,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.pt-cf .y,.pt-ok{background:#B5295C;color:#fff}.pt-cf .n{background:#FFE4EF;color:#B5295C}
.pt-dbl{display:block;width:100%;margin-top:8px;min-height:44px;border:0;border-radius:14px;background:#F5B82E;color:#4A2A00;font:800 15px Manrope,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}.pt-dbl:disabled{opacity:.6}.pt-dbl.wait:disabled{background:#D9CBD2;color:#8A7580;opacity:1}\n.pt-ok{display:flex;align-items:center;justify-content:center;width:100%;margin-top:10px;text-decoration:none}`;
    document.head.appendChild(s);
  }

  P.open = function () {
    css();
    const ov = document.createElement('div'); ov.className = 'pt-ov';
    ov.innerHTML = '<div class="pt-card" role="dialog" aria-modal="true"><button class="pt-x" type="button" aria-label="Закрыть">✕</button><h2>Очки и подарки</h2><div id="ptb"></div></div>';
    document.body.appendChild(ov);
    const box = ov.querySelector('#ptb'), close = () => ov.remove();
    ov.querySelector('.pt-x').onclick = close; ov.onclick = e => { if (e.target === ov) close(); };
    const note = '<p class="pt-note">Победа +1, ничья 0, поражение −1. Очки только за партии с живым партнёром, не больше 10 в сутки.</p><p class="pt-note pt-warn">Накручивать очки нельзя: за нечестную игру очки сгорают.</p>';
    function view(d, msg) {
      const bal = d ? d.balance : 0;
      const unit = n => { const l = n % 10, l2 = n % 100; return l2 >= 11 && l2 <= 14 ? 'очков' : l === 1 ? 'очко' : l >= 2 && l <= 4 ? 'очка' : 'очков'; };
      const tod = d ? d.today : 0, pct = Math.min(100, Math.round(bal / 150 * 100));
      const coin = '<svg class="pt-coin" viewBox="0 0 44 44" aria-hidden="true"><defs><linearGradient id="cgq" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9A3"/><stop offset="1" stop-color="#F2A81D"/></linearGradient></defs><circle cx="22" cy="22" r="21" fill="url(#cgq)"/><circle cx="22" cy="22" r="16" fill="none" stroke="#C9820C" stroke-opacity=".55" stroke-width="2"/><path d="M22 11.5l3 6.2 6.8.9-5 4.7 1.3 6.8L22 26.8l-6.1 3.3 1.3-6.8-5-4.7 6.8-.9z" fill="#FFF6D6" stroke="#C9820C" stroke-opacity=".6" stroke-width="1.2" stroke-linejoin="round"/></svg>';
      box.innerHTML = `<div class="pt-bal">${coin}<span class="pt-bt"><span class="pt-n"><b>${bal}</b>${unit(bal)} · сегодня +${tod} из 10</span><span class="pt-bar"><i style="width:${pct}%"></i></span><small>${bal >= 150 ? 'Можно заказать подарок' : 'До первого подарка: ' + (150 - bal) + ' очков'}</small></span></div>
${d && d.guest ? '<div class="pt-gst"><b>Очки не начисляются</b><span>Пока не подключён Telegram или Google, партии не дают очков. Войдите, и очки начнут копиться.</span><div class="r"><button type="button" class="tg" data-m="tg">Через Telegram</button><button type="button" class="gg" data-m="google">Через Google</button></div></div>' : ''}
<div class="pt-sub pt-lab">Подарки в Telegram</div>
${msg ? `<p class="pt-note pt-warn">${esc(msg)}</p>` : ''}
<div class="pt-g">${GIFTS.map(g => `<div class="pt-i"><span class="t"><b>${g[1]} подарок</b><small>${g[2]} очков</small></span><button type="button" data-g="${g[0]}"${bal < g[2] || (d && d.guest) ? ' disabled' : ''}>${d && d.guest ? 'Нужен вход' : bal < g[2] ? 'Не хватает ' + (g[2] - bal) : 'Заказать'}</button></div>`).join('')}</div>
<p class="pt-note">1 звезда Telegram = 3 очка. Подарок отправим вручную в Telegram в течение нескольких дней.</p>${note}`;
    }
    function confirm(g) {
      const it = GIFTS.find(x => x[0] === g);
      const cf = document.createElement('div'); cf.className = 'pt-cf';
      cf.innerHTML = `<div>Заказать подарок</div><div><b>${it[1]}</b> · ${it[2]} очков?</div><div class="r"><button class="n" type="button">Отмена</button><button class="y" type="button">Заказать</button></div>`;
      box.querySelector('.pt-g').before(cf);
      const rest = [...box.querySelectorAll('.pt-g, .pt-note, .pt-sub')], show = f => rest.forEach(x => { x.hidden = !f; x.style.display = f ? '' : 'none'; });
      show(false);
      cf.querySelector('.n').onclick = () => { cf.remove(); show(true); };
      cf.querySelector('.y').onclick = async e => {
        e.target.disabled = true;
        let j = {}; try { j = await call('/order', { gift: g }); } catch (er) {}
        if (j.ok) { P.data = j; paintChip(); done(j, it); }
        else if (j.error === 'low') { P.data = j; paintChip(); view(j, 'Не хватает очков'); bind(); }
        else { cf.remove(); view(P.data, 'Не получилось оформить заказ. Попробуйте позже.'); bind(); }
      };
    }
    function done(j, it) {
      const text = `Привет! Заказ подарка №${j.order}: ${it[1]} (${it[2]} очков)`;
      box.innerHTML = `<div class="pt-bal"><span>🎁</span><span>Заказ принят</span><b>№${esc(j.order)}</b></div>
<p class="pt-note">Напишите нам в Telegram, чтобы получить подарок.</p>
<a class="pt-ok" href="${SUPPORT}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Написать в Telegram</a>
<p class="pt-note">Осталось очков: ${j.balance}</p>`;
    }
    function bind() { box.querySelectorAll('button[data-m]').forEach(b => b.onclick = () => { close(); if (window.Friends && Friends.signin) Friends.signin(b.dataset.m); }); box.querySelectorAll('button[data-g]').forEach(b => b.onclick = () => { box.querySelectorAll('.pt-cf').forEach(x => x.remove()); confirm(b.dataset.g); }); }
    view(P.data); bind();
    P.load().then(j => { if (!ov.isConnected) return; if (j && j.ok) view(j); else view(P.data, 'Не получилось загрузить очки. Попробуйте позже.'); bind(); });
  };

  /* Строка в меню и монетка на главной */
  function addRow() {
    const st = document.getElementById('st'); if (!st) return;
    let b = document.getElementById('pts');   /* строка уже есть в index.html (чтобы меню не ждало загрузки этого файла) */
    if (!b) {
      b = document.createElement('button'); b.className = 'mrow'; b.id = 'pts'; b.type = 'button';
      b.innerHTML = '<i aria-hidden="true">🪙</i><span>Очки и подарки</span><span class="st" id="ptsn" style="flex:none;color:#8A5570;font-size:14px"></span>';
      st.before(b);
    }
    b.onclick = () => P.open();
    const top = document.getElementById('ptop');
    if (top && !document.getElementById('ptsb')) {
      const c = document.createElement('button'); c.className = 'pchip'; c.id = 'ptsb'; c.type = 'button'; c.setAttribute('aria-label', 'Очки и подарки');
      c.innerHTML = '<span class="coin"><svg width="32" height="32" viewBox="0 0 44 44" aria-hidden="true"><defs><linearGradient id="cgp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9A3"/><stop offset="1" stop-color="#F2A81D"/></linearGradient></defs><circle cx="22" cy="22" r="21" fill="url(#cgp)"/><circle cx="22" cy="22" r="16" fill="none" stroke="#C9820C" stroke-opacity=".55" stroke-width="2"/><path d="M22 11.5l3 6.2 6.8.9-5 4.7 1.3 6.8L22 26.8l-6.1 3.3 1.3-6.8-5-4.7 6.8-.9z" fill="#FFF6D6" stroke="#C9820C" stroke-opacity=".6" stroke-width="1.2" stroke-linejoin="round"/></svg><span class="gb" id="ptsg" hidden>!</span></span><span class="pm"><span class="pn"><b id="ptsc">0</b><span id="ptsu">очков</span></span><span class="pb"><i id="ptsp"></i></span></span><span class="pg"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12v8H4v-8"/><path d="M2 7h20v5H2z"/><path d="M12 22V7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg></span>';
      c.onclick = () => P.open(); top.append(c);
    }
    { const ex = document.getElementById('ptsb'); if (ex && !ex.onclick) ex.onclick = () => P.open(); }   /* кнопка уже есть в index.html */
    P.load();
  }
  const _paint = paintChip;
  paintChip = function () {
    _paint(); const c = document.getElementById('ptsc'); if (!c || !P.data) return;
    const p = Math.max(0, +P.data.balance || 0), l = p % 10, l2 = p % 100;
    c.textContent = p; document.getElementById('ptsu').textContent = l2 >= 11 && l2 <= 14 ? 'очков' : l === 1 ? 'очко' : l >= 2 && l <= 4 ? 'очка' : 'очков';
    document.getElementById('ptsp').style.width = Math.min(100, Math.round(p / 150 * 100)) + '%';
    document.getElementById('ptsg').hidden = !P.data.guest;
    const b = document.getElementById('ptsb'); if (b) b.setAttribute('aria-label', 'Очки: ' + p + (P.data.guest ? '. Аккаунт не подключён' : ''));
  };

  /* Реклама Adsgram (только в Telegram): удвоение очка за победу */
  const BLOCK = '63168';
  const inTg = () => { try { return !!(window.Profile && Profile.inTg && Profile.inTg()); } catch (e) { return false; } };
  let adCtl = null;
  const adLoad = () => new Promise(res => { if (window.Adsgram) return res(true); const sc = document.createElement('script'); sc.src = 'https://sad.adsgram.ai/js/sad.min.js'; sc.onload = () => res(!!window.Adsgram); sc.onerror = () => res(false); document.head.appendChild(sc); });
  async function watch() {
    if (!(await adLoad())) throw new Error('load');
    adCtl = adCtl || window.Adsgram.init({ blockId: BLOCK });
    let r;
    try { r = await adCtl.show(); }   /* Reward: успех только если реклама досмотрена; пропуск — отказ-объект {error,done,state,description} */
    catch (x) { const e = new Error(x && x.error ? 'noad' : 'skip'); e.info = x && (x.description || x.state) || ''; throw e; }
    if (r && r.done === false) throw new Error('skip');
  }
  const SKIP = { pair: 'С этим партнёром сегодня очки уже не начисляются (до 5 партий в сутки).', day: 'Дневной лимит очков достигнут: 10 в сутки.' };

  /* Строка с очками в окне конца партии (только игры с победой/поражением) */
  let lastLoad = 0;
  function resultLine() {
    const mo = new MutationObserver(() => {
      const card = document.querySelector('.over .card, .over #ovc');
      if (!card || card.querySelector('.pt-res')) return;
      css();
      const el = document.createElement('div'); el.className = 'pt-res'; el.style.cssText = 'margin:10px 0 0;font:700 14px Manrope,system-ui,sans-serif;color:#8A5570';
      let busy = false, msg = ''; const t0 = Date.now();
      const fill = () => {
        if (!P.data) return; el.textContent = '';
        if (P.data.guest) { const g = document.createElement('div'); g.style.cssText = 'font-weight:700;font-size:13px;color:#B5295C'; g.textContent = '🪙 Очки не начисляются: войдите на главной через Telegram или Google'; el.append(g); return; }
        const l = document.createElement('div'); const T = window.T || (x => x); l.innerHTML = '🪙 ' + T('Очки') + ': <b style="color:#B5295C">' + P.data.balance + '</b> · ' + T('сегодня') + ' ' + P.data.today + ' / 10'; el.append(l);
        const note = msg || (P.data.skip && SKIP[P.data.skip]);
        if (note) { const n = document.createElement('div'); n.style.cssText = 'margin-top:4px;font-weight:600;font-size:13px;color:#B5295C'; n.textContent = note; el.append(n); }
        const fresh = Date.now() - lastResAt < 20000, winNow = fresh && lastRes === 'win', notWin = fresh && lastRes && lastRes !== 'win', waiting = winNow && !(P.data.dbl > 0) && !P.data.skip && Date.now() - t0 < 8000;
        if (inTg() && !msg && waiting) {
          const w = document.createElement('button'); w.type = 'button'; w.className = 'pt-dbl wait'; w.disabled = true; w.textContent = '🎬 Удвоить очки за рекламу'; el.append(w);
        } else if (P.data.dbl > 0 && inTg() && !msg && !notWin) {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'pt-dbl'; b.disabled = busy; b.textContent = busy ? 'Подождите…' : '🎬 Удвоить очки за рекламу';
          b.onclick = async () => {
            busy = true; fill();
            try { await watch(); const j = await call('/double'); if (j.ok) { P.data = j; paintChip(); msg = 'Очки удвоены ✓'; } else msg = j.error === 'cap' ? 'Дневной лимит очков достигнут.' : 'Не получилось начислить.'; }
            catch (e) { msg = e && e.message === 'skip' ? 'Реклама не досмотрена, очки не удвоены.' : 'Реклама сейчас недоступна.' + (e && e.info ? ' (' + String(e.info).slice(0, 60) + ')' : ''); }
            busy = false; fill();
          };
          el.append(b);
        }
      };
      fill();
      const h = card.querySelector('h2'); h ? h.after(el) : card.prepend(el);
      refill = fill;
      if (Date.now() - lastLoad > 4000) { lastLoad = Date.now();
        let k = 0; const poll = () => { if (!el.isConnected || ++k > 12) { fill(); return; } P.load().then(() => { fill(); if (!(P.data && (P.data.dbl > 0 || P.data.skip)) && Date.now() - t0 < 8500) setTimeout(poll, 700); else fill(); }); };
        setTimeout(poll, 700); setTimeout(fill, 8100); }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  /* Результат партии (win/draw/loss) узнаём в момент записи в историю: по нему решаем, нужна ли кнопка ×2 */
  let lastRes = null, lastResAt = 0, refill = null;
  (function hook(n) { const Pf = window.Profile; if (Pf && Pf.record && !Pf.record._pt) { const o = Pf.record; Pf.record = function (g, st, r) { lastRes = r; lastResAt = Date.now(); try { refill && refill(); } catch (e) {} return o.apply(this, arguments); }; Pf.record._pt = 1; } else if (!Pf && n < 40) setTimeout(() => hook(n + 1), 250); })(0);
  const mode = document.currentScript && document.currentScript.dataset.mode;
  const start = () => { if (mode === 'game') { resultLine(); P.load(); } else addRow(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
