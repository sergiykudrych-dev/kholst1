/* Логика главной страницы. Раньше лежала прямо в index.html; подключается через boot.js после Firebase и остальных скриптов. */
document.addEventListener('gesturestart', e => e.preventDefault());
/* пока открыто любое окно, страница под ним не прокручивается (иначе на iPhone окно и тень съезжают) */
new MutationObserver(() => document.documentElement.classList.toggle('dlg-lock', !!document.querySelector('dialog[open]')))
  .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'], childList: true });
const $ = s => document.querySelector(s), dlg = $('#dlg'), link = $('#link');
/* модули (новости, друзья, push…) подгружаются boot.js по нажатию; onMod запускает код, когда модуль появился */
/* всплывающая подсказка: через друзей, если они загружены, иначе своя */
const toast = m => {
  if (window.Friends && Friends.toast) return Friends.toast(m);
  const t = document.createElement('div'); t.textContent = window.T ? T(m) : m; t.setAttribute('role', 'status');
  t.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);max-width:86vw;padding:12px 18px;border-radius:16px;background:#4A1236;color:#fff;font:700 14px Manrope,sans-serif;text-align:center;z-index:2147483000;box-shadow:0 8px 24px rgba(0,0,0,.35)';
  document.body.append(t); setTimeout(() => t.remove(), 3200);
};
const onMod = (n, fn) => { if (window.__khHas && __khHas(n)) fn(); else addEventListener('kh-mod-' + n, fn, { once: true }); };
let roomPage = '', roomCode = '';
const paintFriends = () => {
  const box = $('#rfr'); if (!box) return;
  const fr = (window.Friends && Friends.friends) ? Friends.friends() : [], bot = !!BOTS[roomPage];
  box.hidden = !fr.length && !bot;
  if (!fr.length && !bot) { box.innerHTML = ''; return; }
  const robot = bot ? '<button class="f bot" type="button" data-bot="1" aria-label="Играть с роботом"><i>🤖</i><span>Робот</span></button>' + (fr.length ? '<span class="vs"></span>' : '') : '';
  box.innerHTML = '<h3>Позвать друга</h3><div class="fl' + (fr.length + (bot ? 1 : 0) <= 4 ? ' c' : '') + '">' + robot + fr.map(f => `<button class="f" type="button" data-u="${Kit0(f.uid)}" aria-label="Позвать"><i>${Kit0(f.av)}<u></u></i><span data-noi18n>${Kit0(f.nm)}</span></button>`).join('') + '</div><p class="or">или отправьте ссылку</p>';
};
const Kit0 = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* игры, в которые можно сыграть с ботом, пока партнёра нет */
const BOTS = { 'seabattle.html': 'seabattle-bot.html', 'tictactoe.html': 'tictactoe-bot.html', 'number.html': 'number-bot.html', 'memory.html': 'memory-bot.html' };
const showRoom = (page, code) => {
  roomPage = page; roomCode = code; paintFriends();
  setVis(window.__wantPub && __wantPub() ? 'pub' : 'pri');
  link.value = new URL(page + '#room=' + code, location.href).href;
  $('#hint').hidden = location.protocol !== 'file:';
  dlg.showModal(); try { document.activeElement.blur(); } catch (e) {}
};
/* Загрузка: показываем крутилку, пока отправляем приглашение и открываем игру (диалог, чтобы лежал поверх остальных окон) */
const Busy = (() => { let d = null; return {
  show(t) { if (!d) { d = document.createElement('dialog'); d.className = 'ldg'; d.setAttribute('role', 'status'); d.addEventListener('cancel', e => e.preventDefault()); d.innerHTML = '<i aria-hidden="true"></i><span></span>'; document.body.appendChild(d); }
    d.lastChild.textContent = (window.T ? T(t) : t); if (!d.open) { try { d.showModal(); } catch (e) {} } },
  hide() { if (d && d.open) d.close(); } }; })();
/* «Комната создана» пишем, когда человек действительно заходит в игру, а не при нажатии на карточку */
const created = page => { try { if (window.Track) Track.event('room_created', { game: String(page).replace(/\.html$/, ''), det: 'private' }); } catch (e) {} };
const open = page => {
  const code = [...crypto.getRandomValues(new Uint8Array(10))].map(n => 'abcdefghijkmnpqrstuvwxyz23456789'[n % 32]).join('');
  if (window.Friends && Friends.target()) {
    Busy.show('Отправляем приглашение…');
    Friends.sendInvite(page, code).then(
      () => { Friends.clearTarget(); created(page); location.href = new URL(page + '#room=' + code + '&host=1', location.href).href; setTimeout(Busy.hide, 8000); },
      () => { Busy.hide(); Friends.clearTarget(); toast('Не удалось отправить приглашение, отправьте ссылку вручную'); showRoom(page, code); });
    return;
  }
  showRoom(page, code);
};
$('#paint').onclick = () => open('paint.html');
$('#word').onclick = () => open('word.html');
$('#num').onclick = () => open('number.html');
$('#slide').onclick = () => open('slide.html');
$('#escapeh').onclick = () => open('escapeh.html');
$('#firewater').onclick = () => open('firewater.html');
$('#egg').onclick = () => open('egg.html');
$('#chips').onclick = () => open('chips.html');
$('#ttt').onclick = () => open('tictactoe.html');
$('#memo').onclick = () => open('memory.html');
$('#qs').onclick = () => open('questions.html');
$('#sb').onclick = () => open('seabattle.html');
$('#wpl').onclick = () => $('#sb').click();
/* меню языка живёт в index.html (работает до загрузки остальных скриптов) */
$('#td').onclick = () => open('truth.html');
/* клавиатура: прячем нижнюю панель, пока фокус в поле ввода */
(function () {
  const r = document.documentElement, isIn = el => el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && !['checkbox', 'radio', 'button', 'submit'].includes(el.type);
  const upd = () => r.classList.toggle('kbd', isIn(document.activeElement));
  document.addEventListener('focusin', upd); document.addEventListener('focusout', () => setTimeout(upd, 50));
})();
/* Вкладки «Комнаты», «Друзья», «Новости» открываются как экраны: нижняя панель и счётчик остаются на месте */
(function () {
  const MAP = { odlg: 'openr', fdlg: 'fr', ndlg: 'news' }, root = document.documentElement;
  const setNav = id => { document.querySelectorAll('#bnav button').forEach(b => b.classList.toggle('on', b.id === id)); };
  const openScr = () => document.querySelector('dialog.scr[open]');
  const sm = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    if (!MAP[this.id]) return sm.call(this);
    document.querySelectorAll('dialog.scr[open]').forEach(d => { if (d !== this) d.close(); });
    this.classList.add('scr');
    if (!this.open) this.show();
    window.scrollTo(0, 0); root.classList.add('scr-open'); setNav(MAP[this.id]);
    if (!this._scr) { this._scr = 1; this.addEventListener('close', () => { try { const f = document.activeElement; if (f && f.closest && f.closest('#bnav')) f.blur(); } catch (e) {} const o = openScr(); if (o) setNav(MAP[o.id]); else { root.classList.remove('scr-open'); const m = $('#menu'); setNav(m && !m.hidden ? 'burger' : 'nv-games'); } }); }
  };
  $('#bnav').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (e.detail) setTimeout(() => b.blur(), 0);   /* после касания рамка фокуса не остаётся */
    const menu = $('#menu'), o = openScr();
    if (menu && !menu.hidden && b.id !== 'burger') $('#mback').click();
    if (o && MAP[o.id] === b.id) { o.close(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (b.id === 'nv-games' || b.id === 'burger') document.querySelectorAll('dialog.scr[open]').forEach(d => d.close());
  }, true);
})();

/* Меню ☰ (имя, уведомления, статистика, язык) и колокольчик «Что нового» */
(function () {
  const burger = $('#burger'), menu = $('#menu'), back = $('#mback'), root = document.documentElement;
  const Tr = s => (window.T ? T(s) : s);
  const isOpen = () => !menu.hidden;
  const items = () => [...menu.querySelectorAll('button')].filter(b => !b.hidden && !b.disabled);
  function openMenu() {
    if (isOpen()) return;
    menu.hidden = false; back.hidden = false; burger.setAttribute('aria-expanded', 'true'); burger.classList.add('on'); $('#nv-games').classList.remove('on'); root.classList.add('menu-lock');
    try { window.Track && Track.event('menu_open'); } catch (e) {}
    menu.focus({ preventScroll: true });
  }
  function closeMenu(refocus) {
    if (!isOpen()) return;
    menu.hidden = true; back.hidden = true; burger.setAttribute('aria-expanded', 'false'); burger.classList.remove('on'); $('#nv-games').classList.add('on'); root.classList.remove('menu-lock');
    if (refocus) burger.focus({ preventScroll: true });
  }
  burger.onclick = () => (isOpen() ? closeMenu(true) : openMenu());
  $('#nv-games').onclick = () => { closeMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  back.onclick = () => closeMenu(false);
  document.addEventListener('keydown', e => {
    if (!isOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); return; }
    if (e.key === 'Tab') {   /* фокус не уходит из открытого меню */
      const list = [burger, ...items()], i = list.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); list[list.length - 1].focus(); }
      else if (!e.shiftKey && i === list.length - 1) { e.preventDefault(); list[0].focus(); }
    }
  });
  /* пункты меню: сначала закрываем меню, потом открываем окно */
  menu.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.l) return;   /* язык обрабатывается ниже */
    closeMenu(false);
  }, true);
  /* Язык */
  const cur = window.LANG || 'ru', lm = $('#langm');
  lm.querySelectorAll('button').forEach(b => {
    const on = b.dataset.l === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.onclick = () => { if (b.dataset.l !== cur && window.setLang) setLang(b.dataset.l); else closeMenu(true); };
  });
  /* Что нового: файл news.js грузится, когда нажали на «Уведомления» */
  onMod('news', () => {
  const nbtn = $('#news'), nb = $('#newsn'), ndlg = $('#ndlg'), nlist = $('#nlist');
  const LSK = 'kh_news_seen', lang = ['ru', 'uk', 'en'].includes(cur) ? cur : 'ru';
  const base = (Array.isArray(window.NEWS) ? window.NEWS : []).filter(n => n && n.id && (n[lang] || n.ru));
  let list = base.slice();
  const seen = () => { try { return +localStorage.getItem(LSK) || 0; } catch (e) { return 0; } };
  const unread = () => list.filter(n => n.id > seen()).length + (window.Inbox ? Inbox.unread() : 0);
  const paintBadge = () => {
    const u = unread(); nb.hidden = !u; nb.textContent = u > 9 ? '9+' : String(u);
    nbtn.setAttribute('aria-label', Tr('Что нового') + (u ? ' (' + u + ')' : ''));
  };
  const fmt = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString(lang === 'uk' ? 'uk-UA' : lang === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; } };
  function paintNews() {
    const was = seen(); nlist.textContent = '';
    if (!list.length) { const p = document.createElement('p'); p.className = 'nempty'; p.textContent = Tr('Пока новостей нет'); nlist.append(p); return; }
    list.forEach(n => {
      const t = n[lang] || n.ru, el = document.createElement('div'); el.className = 'nit' + (n.id > was ? ' unr' : '');
      const h = document.createElement('b'); h.textContent = t.t; const p = document.createElement('p'); p.textContent = t.b;
      const tm = document.createElement('time'); tm.dateTime = n.d; tm.textContent = fmt(n.d);
      el.append(h, p, tm); if (n.id > was) { const d = document.createElement('span'); d.className = 'dot'; d.setAttribute('aria-hidden', 'true'); el.append(d); }
      nlist.append(el);
    });
  }
  nbtn.onclick = () => {
    closeMenu(false); paintNews();
    try { window.Track && Track.event('news_open'); } catch (e) {}
    ndlg.showModal(); try { document.activeElement.blur(); } catch (e) {}
    const top = list.reduce((m, n) => Math.max(m, n.id), 0);
    try { localStorage.setItem(LSK, String(top)); } catch (e) {}
    paintBadge(); nbtn.classList.remove('ring');
  };
  $('#nx').onclick = () => ndlg.close();
  ndlg.addEventListener('click', e => { const r = ndlg.getBoundingClientRect(); if (e.target === ndlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) ndlg.close(); });
  ndlg.addEventListener('close', () => nbtn.focus({ preventScroll: true }));
  addEventListener('kh-inbox', () => { paintBadge(); if (unread()) nbtn.classList.add('ring'); });
  paintBadge(); if (unread()) nbtn.classList.add('ring');
  /* Новости из панели владельца (база news/<время>): добавляются к списку из news.js */
  const applyNews = v => {
    const extra = Object.keys(v || {}).filter(k => v[k] && v[k].t && v[k].b).map(k => {
      const cl = x => ({ t: String(x.t).slice(0, 60), b: String(x.b).slice(0, 400) }), o = cl(v[k]);
      return { id: Math.floor(+k / 1000), d: v[k].d || new Date(+k).toISOString().slice(0, 10), ru: o, uk: v[k].uk && v[k].uk.t && v[k].uk.b ? cl(v[k].uk) : o, en: v[k].en && v[k].en.t && v[k].en.b ? cl(v[k].en) : o };
    });
    if (!extra.length) return;
    list = extra.concat(base).sort((a, b) => b.id - a.id); paintBadge(); if (unread()) nbtn.classList.add('ring');
  };
  /* Свежие новости из панели: без Firebase (новичок) берём у воркера, с Firebase — из базы. Не получилось — остаётся список из news.js. */
  if (!window.firebase) {
    fetch((window.__khWorker || 'https://twosome-bot.sergiykudrych2001.workers.dev') + '/news').then(r => r.ok ? r.json() : null).then(j => { if (j && j.news) applyNews(j.news); }).catch(() => {});
  } else {
    let tries = 0;
    (function pull() {
      if (!(firebase.apps.length)) { if (++tries < 8) setTimeout(pull, 1500); return; }
      firebase.database().ref('news').limitToLast(20).once('value').then(sn => applyNews(sn.val() || {})).catch(() => {});
    })();
  }
  });
})();
/* Бот-партнёр Sketch Heart: ссылка с меткой, внутри Telegram открываем через Telegram */
(function () {
  const a = $('#sketch'), bot = String(window.PARTNER_BOT || '').replace(/^@/, '');
  if (!a || !/^[A-Za-z0-9_]{5,32}$/.test(bot)) return;
  a.href = 'https://t.me/' + bot + '?start=twosome_home'; a.hidden = false;
  const tgOpen = (e, url) => {   /* t.me → Telegram: в мини-приложении через Telegram, на экране «Домой» через tg:// */
    try { if (window.Telegram && Telegram.WebApp && Telegram.WebApp.openTelegramLink && Telegram.WebApp.initData) { e.preventDefault(); Telegram.WebApp.openTelegramLink(url); return; } } catch (x) {}
    const standalone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (!standalone) return;
    const m = url.match(/t\.me\/([A-Za-z0-9_]+)(?:\?start=([\w-]+))?/); if (!m) return;
    e.preventDefault();
    let gone = false; const off = () => { gone = true; }; document.addEventListener('visibilitychange', off, { once: true });
    location.href = 'tg://resolve?domain=' + m[1] + (m[2] ? '&start=' + m[2] : '');
    setTimeout(() => { if (!gone && !document.hidden) location.href = url; }, 1500);
  };
  a.onclick = e => { try { window.Track && Track.event('promo_click', { where: 'home' }); } catch (x) {} tgOpen(e, a.href); };
})();
$('#mons').onclick = () => open('monster.html');
const paintWho = () => {
  const w = $('#who'), has = Profile.has(), guest = !Profile.isLinked() && !Profile.inTg(), Tr = x => (window.T ? T(x) : x);
  w.textContent = ''; w.className = 'pcard' + (guest ? ' gst' : '');
  const r = document.createElement('div'); r.className = 'r';
  const av = document.createElement('span'); av.className = 'av'; av.setAttribute('aria-hidden', 'true'); av.textContent = guest ? '👤' : (has ? (Profile.avatar() || '🙂') : '🙂');
  const t = document.createElement('span'); t.className = 't';
  const nm = document.createElement('b'); nm.textContent = guest ? Tr('Гость') : (has ? Profile.name() : Tr('Без имени'));
  const sm = document.createElement('small'); let code = ''; try { code = localStorage.getItem('kh_fcode') || ''; } catch (e) {}
  sm.textContent = guest ? Tr('Очки и друзья хранятся только на этом устройстве') : (code ? Tr('Код друга') + ': ' + code : '');
  t.append(nm, sm); r.append(av, t);
  if (!guest || has) { const ed = document.createElement('button'); ed.type = 'button'; ed.className = 'ed'; ed.textContent = Tr('Изменить'); ed.onclick = () => Profile.ask().then(paintWho); r.append(ed); }
  w.append(r);
  const mc = $('#macc');
  if (mc) {
    mc.textContent = ''; mc.hidden = guest;
    if (!guest) {
      const tg = Profile.isTg() || Profile.inTg(), em = Profile.email();
      const ic = document.createElement('i'); ic.setAttribute('aria-hidden', 'true'); ic.textContent = tg ? '✈️' : '✅';
      const tx = document.createElement('span'); tx.className = 't';
      const b1 = document.createElement('b'); b1.textContent = tg ? Tr('Telegram подключён') : Tr('Вход через Google');
      tx.append(b1);
      if (!tg && em) { const s2 = document.createElement('small'); s2.textContent = em; s2.setAttribute('data-noi18n', ''); tx.append(s2); }
      mc.append(ic, tx);
      if (!Profile.inTg()) {
        const so = document.createElement('button'); so.type = 'button'; so.className = 'so'; so.textContent = Tr('Выйти'); let ask = false;
        so.onclick = async e => { e.stopPropagation(); so.disabled = true; try { await Profile.signOut(); } catch (err) {} location.reload(); };
        mc.append(so);
      }
    }
  }
  if (guest) {
    const lg = document.createElement('div'); lg.className = 'lg';
    [['tg', 'Войти через Telegram', 'tg'], ['gg', 'Войти через Google', 'google']].forEach(([c, tx, m]) => { const b = document.createElement('button'); b.type = 'button'; b.className = c; b.textContent = Tr(tx); b.onclick = () => Friends.signin(m); lg.append(b); });
    w.append(lg);
  }
};
paintWho();
Profile.init().then(() => { paintWho(); guestBanner(); }).catch(() => {});
addEventListener('kh-fb', () => { Profile.init().then(() => { paintWho(); guestBanner(); }).catch(() => {}); });   /* Firebase подключили позже */
/* Полоса для гостя: нет ни Telegram, ни Google. Крестик скрывает её на сутки */
function guestBanner() {
  const g = $('#gban'); if (!g) return;
  let t = 0; try { t = +localStorage.getItem('kh_gban') || 0; } catch (e) {}
  g.hidden = Profile.isLinked() || Profile.inTg() || Date.now() - t < 864e5;
}
$('#gx').onclick = () => { try { localStorage.setItem('kh_gban', String(Date.now())); } catch (e) {} $('#gban').hidden = true; };
$('#gban').onclick = e => { const b = e.target.closest('button[data-m]'); if (b) Friends.signin(b.dataset.m); };
/* имя спрашиваем при первом действии (игра, друзья, чип профиля), а не при заходе на главную */
$('#fr').onclick = () => Friends.open();
$('#st').onclick = () => Stats.open();   /* stats.js подгружается при открытии меню «Ещё» */
onMod('friends', () => { Friends.init(); Friends.onList = () => { if (dlg.open) paintFriends(); }; });
$('#rfr').onclick = e => {
  const bb = e.target.closest('button[data-bot]');
  if (bb) { if (window.Track) Track.event('bot_game', { game: roomPage.replace(/\.html$/, '') }); location.href = BOTS[roomPage]; return; }
  const b = e.target.closest('button[data-u]'); if (!b) return;
  b.disabled = true; Busy.show('Отправляем приглашение…');
  Friends.inviteTo(b.dataset.u, roomPage, roomCode).then(
    () => markPub().then(() => { created(roomPage); location.href = new URL(roomPage + '#room=' + roomCode + '&host=1', location.href).href; setTimeout(Busy.hide, 8000); }),
    () => { Busy.hide(); b.disabled = false; toast('Не удалось отправить, попробуйте ссылкой'); });
};
onMod('push', () => {
  Push.installButton($('#inst'));
  Push.bellButton($('#bell'));
  setTimeout(() => { if (window.firebase && firebase.apps.length) Push.refresh(); }, 3000);
});

$('#sharesite').onclick = e => Fx.shareSite(e.currentTarget);
try { if (localStorage.getItem('kh_owner') === '1') Ver.mount($('#ver')); } catch (e) {}
$('#x').onclick = () => dlg.close();
dlg.onclick = e => { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); };
link.onclick = () => link.select();
async function copy() {
  try { await navigator.clipboard.writeText(link.value); } catch (_) { link.select(); document.execCommand('copy'); }
  $('#copy').textContent = 'Скопировано'; setTimeout(() => $('#copy').textContent = 'Копировать', 1800);
}
$('#copy').onclick = copy;
$('#share').onclick = async () => {
  if (!navigator.share) return copy();
  try { await navigator.share({ title: 'Холст', text: 'Рисуем вместе', url: link.value }); } catch (_) {}
};
$('#play').onclick = () => { markPub().then(() => { created(roomPage); location.href = link.value + '&host=1'; }); };

/* Приватная / открытая комната */
let vis = 'pri', wantPub = false;
const setVis = v => {
  vis = v;
  $('#vis').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === v)));
  $('#vpri').hidden = v !== 'pri'; $('#vpub').hidden = v !== 'pub';
  $('#play').textContent = v === 'pub' ? 'Открыть комнату и ждать' : 'Играть';
};
$('#vis').onclick = e => { const b = e.target.closest('button[data-v]'); if (b) setVis(b.dataset.v); };
setVis('pri');
/* метку «открытая» ставим перед переходом в игру; дальше комнату показывает в списке сама игра (profile.js) */
function markPub() {
  if (vis !== 'pub' || !roomCode) return Promise.resolve();
  try { window.Track && Track.event('open_created', { game: roomPage.replace(/\.html$/, ''), det: 'open' }); } catch (e) {}
  /* открытая комната пишется в базу: подключаем Firebase, если он ещё не подключён (режим lite) */
  const job = (window.__khUpgrade ? __khUpgrade() : Promise.resolve()).then(() => Profile.init()).then(uid => uid && firebase.database().ref('rooms/' + roomCode + '/pub').set({ t: Date.now(), h: uid })).catch(() => {});
  return Promise.race([job, new Promise(r => setTimeout(r, 6000))]);
}

/* Список открытых комнат */
(function () {
  const NM = { paint: ['🎨', 'Холст'], word: ['🔤', 'Угадай слово'], number: ['🔢', 'Угадай число'], slide: ['🌊', 'Горка'], escape: ['🔑', 'Побег вдвоём'], firewater: ['🔥', 'Огонь и Вода'], escapeh: ['🔥', 'Побег: Хард'], egg: ['🥚', 'Не урони яйцо'], chips: ['🎁', 'Фишки'], tictactoe: ['❌', 'Крестики-нолики'], memory: ['🧩', 'Найди пару'], questions: ['❓', 'Вопросы друг другу'], monster: ['👾', 'Создай монстра'], seabattle: ['🚢', 'Морской бой'], truth: ['🤔', 'Правда или действие'] };
  const TTL = 15 * 60e3, odlg = $('#odlg'), btn = $('#openr'), cnt = $('#openn');
  let rooms = [], me = null, live = false;
  const plural = n => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'человек ждёт игру' : (a >= 2 && a <= 4 && (b < 12 || b > 14)) ? 'человека ждут игру' : 'человек ждут игру'; };
  function paint() {
    const now = Date.now();
    const list = rooms.filter(r => NM[r.g] && !r.j && r.h !== me && now - (r.t || 0) < TTL).sort((a, b) => b.t - a.t);
    cnt.classList.toggle('on', !!list.length); const rb = $('#rbadge'); rb.hidden = !list.length; rb.textContent = list.length;
    cnt.textContent = list.length ? list.length + ' ' + plural(list.length) : 'Пока никто не ждёт — откройте свою';
    if (!odlg.open) return;
    const box = $('#olist');
    if (!list.length) { box.innerHTML = '<div class="onone">Сейчас открытых комнат нет 🌙<br>Создайте свою — её увидят все, кто зайдёт на сайт.</div>'; $('#oq').hidden = true; return; }
    $('#oq').hidden = false;
    box.innerHTML = list.map(r => { const m = Math.max(1, Math.round((now - r.t) / 60000)); return `<div class="or2"><i>${Kit0(r.a || '🙂')}</i><span class="t"><b data-noi18n>${Kit0(r.n || 'Без имени')}</b><small><em>${NM[r.g][0]}</em><span>${NM[r.g][1]}</span></small><small class="w">ждёт ${m} мин</small></span><button type="button" data-r="${Kit0(r.k)}">Играть</button></div>`; }).join('');
  }
  /* Без Firebase (новичок): список берём у воркера. Если воркер недоступен — подключаем Firebase и читаем из базы, как раньше. */
  let liteT = 0, ticking = false;
  function liteFetch() {
    if (window.firebase) return;
    fetch((window.__khWorker || 'https://twosome-bot.sergiykudrych2001.workers.dev') + '/rooms').then(r => { if (!r.ok) throw 0; return r.json(); })
      .then(j => { rooms = (j.rooms || []).map(x => Object.assign({}, x)); paint(); })
      .catch(() => { clearInterval(liteT); liteT = 0; if (window.__khUpgrade) __khUpgrade().then(() => { live = false; listen(); }); });
  }
  function listen() {
    if (live) return; live = true;
    if (!ticking) { ticking = true; setInterval(paint, 30000); }
    if (!window.firebase) {
      if (window.__khRoomsLite) { rooms = window.__khRoomsLite.map(x => Object.assign({}, x)); paint(); } else liteFetch();
      if (!liteT) liteT = setInterval(() => { if (odlg.open) liteFetch(); }, 15000);
      return;
    }
    if (liteT) { clearInterval(liteT); liteT = 0; }
    Profile.init().then(uid => {
      if (!uid) return; me = uid;
      firebase.database().ref('rooms/_open').on('value', s => {
        const v = s.val() || {}; rooms = Object.keys(v).filter(k => /^[a-z0-9]{6,20}$/.test(k)).map(k => Object.assign({ k }, v[k])); paint();
      }, () => { cnt.textContent = 'Список пока недоступен'; });
    }).catch(() => {});
  }
  listen();
  addEventListener('kh-fb', () => { live = false; listen(); });   /* Firebase подключили (друзья, меню и т. п.): дальше список идёт из базы */
  btn.onclick = () => { odlg.showModal(); if (!window.firebase) liteFetch(); paint(); try { document.activeElement.blur(); } catch (e) {} };
  $('#ox').onclick = () => odlg.close();
  odlg.onclick = e => {
    const r = odlg.getBoundingClientRect(); if (e.target === odlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) return odlg.close();
    const b = e.target.closest('button[data-r]'); if (!b) return;
    const k = b.dataset.r, room = rooms.find(x => x.k === k); if (!room) return;
    b.disabled = true; b.textContent = '…';
    /* занимаем комнату: кто первый нажал, тот и заходит */
    (window.__khUpgrade ? __khUpgrade() : Promise.resolve()).then(() => Profile.init()).then(uid => { if (!uid) throw new Error('noauth'); me = uid; return firebase.database().ref('rooms/_open/' + k).transaction(x => { if (!x) return x; if (x.j) return; x.j = me; return x; }); }).then(res => {
      const v = res.snapshot.val();
      if (res.committed && v && v.j === me) {
        try { window.Track && Track.event('open_joined', { game: room.g, who: room.n || '' }); } catch (e) {}
        location.href = new URL(room.g + '.html#room=' + k, location.href).href;
      } else { b.textContent = 'Занято'; toast('Эту комнату уже заняли — выберите другую'); }
    }).catch(() => { b.disabled = false; b.textContent = 'Играть'; toast('Не получилось, проверьте интернет'); });
  };
  $('#omake').onclick = () => { odlg.close(); wantPub = true; toast('Выберите игру — комната будет открытой 🌍'); };
  window.__wantPub = () => { const w = wantPub; wantPub = false; return w; };
})();
