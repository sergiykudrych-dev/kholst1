/* Личные сообщения от владельца: «1 новое сообщение» вверху сайта, а полный текст — в «Уведомлениях».
   База: inbox/<uid>/<id> = { t, from, text }. Пишет только владелец (из панели), читает только сам игрок. */
(function () {
  'use strict';
  const KEY = 'kh_inbox_seen', T = s => (window.T ? window.T(s) : s);
  let items = [], banner = null, closed = 0;
  const seen = () => { try { return +localStorage.getItem(KEY) || 0; } catch (e) { return 0; } };
  const unread = () => items.filter(m => m.t > seen()).length;
  const isHome = () => !!document.getElementById('ndlg');
  const plural = n => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? ['новое сообщение'] : (a >= 2 && a <= 4 && (b < 12 || b > 14)) ? ['новых сообщения'] : ['новых сообщений']; };

  function css() {
    if (document.getElementById('inb-css')) return;
    const s = document.createElement('style'); s.id = 'inb-css';
    s.textContent = `.inb{position:fixed;left:50%;top:calc(max(10px,env(safe-area-inset-top)) + 4px);transform:translate(-50%,-140%);z-index:70;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 24px);padding:6px 6px 6px 16px;border:0;border-radius:26px;background:#fff;color:#4A1236;box-shadow:0 12px 30px -10px rgba(20,0,30,.6);font:800 15px Manrope,system-ui,sans-serif;cursor:pointer;transition:transform .35s cubic-bezier(.2,.9,.3,1.2)}
.inb.on{transform:translate(-50%,0)}.inb i{font-style:normal;font-size:18px}.inb span{white-space:nowrap}
.inb b{flex:none;display:grid;place-items:center;width:34px;height:34px;padding:0;border-radius:50%;background:#F7D3E0;color:#8E0F45}.inb b svg{display:block}
#inbox .nit{position:relative}#inbox .nit .fr{display:block;font-weight:800}#inbox .nit .inl{color:#1565C0;text-decoration:underline;text-underline-offset:2px;word-break:break-all}#inbox .nit p{overflow-wrap:anywhere}#inbox .nit .by{display:block;margin-bottom:2px;font:800 12px Manrope,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#C2185B}
#inbox h3{margin:4px 2px 8px;font:800 12px Manrope,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:inherit;opacity:.8}`;
    document.head.appendChild(s);
  }
  /* ссылка: только https:// или страница этого сайта */
  function safeLink(v) {
    v = String(v || '').trim(); if (!v) return null;
    if (/^[a-z0-9][a-z0-9_-]*(\.html)?(#[\w=&-]*)?$/i.test(v)) return { u: v, ext: false };
    if (/^https:\/\/[^\s]{3,190}$/i.test(v)) { let ext = true; try { ext = new URL(v).host !== location.host; } catch (e) {} return { u: v, ext }; }
    return null;
  }
  /* ссылки в сообщении: синие, подчёркнутые, нажимаются */
  function anchor(u, label, ext) { const a = document.createElement('a'); a.className = 'inl'; a.href = u; a.textContent = label; if (ext) { a.target = '_blank'; a.rel = 'noopener'; } return a; }
  function linkify(p, text) {
    const re = /https:\/\/[^\s<]{3,190}/g; let i = 0, m;
    while ((m = re.exec(text))) { if (m.index > i) p.append(text.slice(i, m.index)); let u = m[0].replace(/[.,;:!?)]+$/, ''); const ext = (() => { try { return new URL(u).host !== location.host; } catch (e) { return true; } })(); p.append(anchor(u, u.replace(/^https:\/\//, ''), ext)); i = m.index + u.length; re.lastIndex = i; }
    if (i < text.length) p.append(text.slice(i));
  }
  function paintBanner() {
    const u = unread(), ndlg = document.getElementById('ndlg');
    const show = u > 0 && !closed && !(ndlg && ndlg.open);
    if (!show) { if (banner) banner.classList.remove('on'); return; }
    css();
    if (!banner) {
      banner = document.createElement('button'); banner.type = 'button'; banner.className = 'inb';
      banner.innerHTML = '<i aria-hidden="true">✉️</i><span></span><b aria-label="Закрыть"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></b>';
      banner.onclick = e => {
        if (e.target.closest('b')) { closed = 1; paintBanner(); return; }
        if (isHome()) { const nb = document.getElementById('news'); if (nb) nb.click(); } else location.href = 'index.html#inbox';
        banner.classList.remove('on');
      };
      document.body.appendChild(banner);
    }
    banner.querySelector('span').textContent = u + ' ' + T(plural(u)[0]);
    requestAnimationFrame(() => banner.classList.add('on'));
  }
  function render() {
    const box = document.getElementById('inbox'); if (!box) return;
    box.textContent = '';
    if (!items.length) return;
    css();
    const was = seen(), h = document.createElement('h3'); h.textContent = T('Личные сообщения'); box.appendChild(h);
    items.slice().sort((a, b) => b.t - a.t).forEach(m => {
      const el = document.createElement('div'); el.className = 'nit' + (m.t > was ? ' unr' : '');
      const by = document.createElement('span'); by.className = 'by'; by.textContent = T('от') + ' Admin';
      const fr = document.createElement('b'); fr.className = 'fr'; fr.textContent = (m.title && m.title !== 'Twosome' ? m.title : '');
      const p = document.createElement('p');
      const tm = document.createElement('time'); try { tm.textContent = new Date(m.t).toLocaleString((window.LANG === 'en' ? 'en-GB' : window.LANG === 'uk' ? 'uk-UA' : 'ru-RU'), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) {}
      el.append(by); if (fr.textContent) el.append(fr); linkify(p, m.text); el.append(p);
      const href = safeLink(m.link);
      if (href && !m.text.includes(href.u)) { const w = document.createElement('p'); w.append(anchor(href.u, href.ext ? href.u.replace(/^https:\/\//, '') : 'twosome.games/' + href.u, href.ext)); el.append(w); }
      el.append(tm); if (m.t > was) { const d = document.createElement('span'); d.className = 'dot'; d.setAttribute('aria-hidden', 'true'); el.append(d); } box.appendChild(el);
    });
  }
  const changed = () => { paintBanner(); try { window.dispatchEvent(new Event('kh-inbox')); } catch (e) {} };
  window.Inbox = {
    unread,
    open() { render(); const top = items.reduce((m, x) => Math.max(m, x.t), 0); try { localStorage.setItem(KEY, String(Math.max(top, seen()))); } catch (e) {} paintBanner(); try { window.dispatchEvent(new Event('kh-inbox')); } catch (e) {} }
  };
  async function start() {
    try {
      const P = window.Profile; if (!(P && P.init && window.firebase && firebase.database)) return;
      const uid = await P.init(); if (!uid) return;
      if (!(P.has() || (P.isLinked && P.isLinked()))) { window.addEventListener('kh-name', start, { once: true }); return; }   /* без имени уведомлений быть не может */
      firebase.database().ref('inbox/' + uid).orderByChild('t').limitToLast(30).on('value', s => {
        const v = s.val() || {}; items = Object.keys(v).map(k => v[k]).filter(m => m && typeof m.t === 'number' && typeof m.text === 'string').map(m => ({ t: m.t, from: String(m.from || '').slice(0, 40), title: String(m.title || '').slice(0, 60), link: String(m.link || '').slice(0, 200), text: String(m.text).slice(0, 500) }));
        render(); changed();
      }, () => {});
      const nd = document.getElementById('ndlg'); if (nd) new MutationObserver(() => { if (nd.open) window.Inbox.open(); else paintBanner(); }).observe(nd, { attributes: true, attributeFilter: ['open'] });
      if (location.hash === '#inbox' && nd) { history.replaceState(null, '', location.pathname + location.search); setTimeout(() => { const nb = document.getElementById('news'); if (nb) nb.click(); }, 800); }
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 600)); else setTimeout(start, 600);
})();
