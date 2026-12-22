/* Бот @twosomegames_bot: отвечает на личные сообщения приветствием и кнопкой «Играть».
   Секреты (BOT_TOKEN, SECRET) хранятся в настройках Worker, в коде их нет. */
const GAME_URL = 'https://twosome.games/?from=telegram';
const ORIGINS = ['https://twosome.games', 'https://www.twosome.games'];
const FB_KEY = 'AIzaSyBCmWiGXM0DoryqSfLDYYW5Ou8rgTKUY3s';   // публичный ключ сайта (он же в firebase-config.js)
const DB = 'https://kholst-1f465-default-rtdb.firebaseio.com';
const GAMES = { tictactoe: 'Крестики-нолики', seabattle: 'Морской бой', truth: 'Правда или действие', number: 'Угадай число', questions: 'Вопросы друг другу', memory: 'Найди пару', monster: 'Создай монстра', chips: 'Чипсы-сюрприз', slide: 'Горка', escape: 'Побег вдвоём', escapeh: 'Побег: Хард', firewater: 'Огонь и Вода', egg: 'Не урони яйцо', paint: 'Холст', word: 'Угадай слово' };
const enc = new TextEncoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uStr = s => b64u(enc.encode(s));
const hmac = async (key, data) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(data));
const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''); };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

/* Проверка подписи Telegram (initData мини-приложения). Возвращает пользователя или null. */
async function checkInitData(initData, botToken) {
  const p = new URLSearchParams(initData), h = p.get('hash'); p.delete('hash');
  if (!h) return null;
  const str = [...p.entries()].map(([k, v]) => k + '=' + v).sort().join('\n');
  const secret = await hmac(enc.encode('WebAppData'), botToken);
  const sig = hex(await hmac(secret, str));
  if (sig.length !== h.length || sig !== h) return null;
  if (Date.now() / 1000 - Number(p.get('auth_date') || 0) > 86400) return null;
  try { const u = JSON.parse(p.get('user')); return u && u.id ? u : null; } catch (e) { return null; }
}

/* Подпись JWT ключом сервисного аккаунта (RS256). */
async function signJwt(payload, env) {
  const raw = String(env.FB_PRIVATE_KEY || ''), m = raw.match(/-----BEGIN[^-]*-----([\s\S]*?)-----END/);
  const pem = (m ? m[1] : raw).replace(/\\n/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const head = b64uStr(JSON.stringify({ alg: 'RS256', typ: 'JWT' })), body = b64uStr(JSON.stringify(payload));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(head + '.' + body));
  return head + '.' + body + '.' + b64u(sig);
}

/* Custom token для Firebase: вход на сайт под uid tg_<id>. */
async function firebaseToken(uid, env) {
  const now = Math.floor(Date.now() / 1000);
  return signJwt({
    iss: env.FB_CLIENT_EMAIL, sub: env.FB_CLIENT_EMAIL, aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: now, exp: now + 3600, uid, claims: { tg: true }
  }, env);
}

/* Служебный доступ к базе (от имени сервисного аккаунта): чтобы проверить дружбу со стороны получателя
   и вести счётчик сообщений — пользователи эти данные подделать не могут. */
let adminCache = null;
async function adminToken(env) {
  if (adminCache && adminCache.exp > Date.now() + 60e3) return adminCache.token;
  const now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt({
    iss: env.FB_CLIENT_EMAIL, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
    scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email'
  }, env);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + assertion });
  const j = r.ok ? await r.json() : null;
  if (!j || !j.access_token) throw new Error('admin token ' + r.status);
  adminCache = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return adminCache.token;
}
const seenCC = new Map();   /* страна игрока уже записана этим экземпляром Worker: не пишем в базу при каждом заходе */
const adminDb = async (env, path, method = 'GET', body, qs = '') => {
  const t = await adminToken(env);
  const r = await fetch(DB + '/' + path + '.json?access_token=' + encodeURIComponent(t) + (qs ? '&' + qs : ''), method === 'GET' ? {} : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('db ' + r.status);
  return r.json();
};


/* ===== Очки и подарки =====
   Очки считает Worker по истории партий (history/<uid>), телефон их не присылает.
   Правила: победа +1, ничья 0, поражение −1; не больше +10 очков в сутки; не больше 5 засчитанных партий в сутки с одним и тем же партнёром.
   Баланс не уходит ниже нуля. points/<uid>/from — «сгорание»: партии до этого времени не считаются. */
const GIFTS = { s: { c: 150, n: 'Малый подарок (50 звёзд)' }, m: { c: 300, n: 'Средний подарок (100 звёзд)' }, l: { c: 750, n: 'Большой подарок (250 звёзд)' }, xl: { c: 1500, n: 'Крупный подарок (500 звёзд)' } };
const DAY_CAP = 10, PAIR_CAP = 5;
async function fbUser(idToken) {
  try {
    const lk = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FB_KEY, { method: 'POST', headers: { 'content-type': 'application/json', 'referer': 'https://twosome.games/' }, body: JSON.stringify({ idToken: String(idToken || '') }) });
    return lk.ok ? ((await lk.json()).users || [])[0] || null : null;
  } catch (e) { return null; }
}
/* Баланс хранится в базе: points/<uid> = { balance, cursor, day, dayGot, pair, from }.
   Worker дозачисляет в него новые партии из history/<uid> (t > cursor). Владелец может править balance в консоли Firebase. */
const dayOf = t => new Date(t + 7200e3).toISOString().slice(0, 10);   /* сутки по Молдове (UTC+2) */
const pub = ({ _day, _got, _raw, ...r }) => r;
/* Гость = анонимный вход и нет ни Google, ни почты (Telegram входит по своему токену, он не anonymous). Токен уже проверил fbUser */
const isGuestToken = (t, u) => { try { const p = JSON.parse(atob(String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return !!(p && p.firebase && p.firebase.sign_in_provider === 'anonymous') && !(u && ((u.providerUserInfo || []).length || u.email)); } catch (e) { return false; } };
/* Код друга: игрок получает его сам при первом заходе, а не только когда откроет окно «Друзья» */
const CODE_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
async function ensureFriendCode(env, uid) {
  const cur = await adminDb(env, 'users/' + uid + '/code');
  if (cur) return cur;
  for (let i = 0; i < 6; i++) {
    const a = new Uint8Array(6); crypto.getRandomValues(a);
    const c = [...a].map(x => CODE_ALPHA[x % CODE_ALPHA.length]).join('');
    if (await adminDb(env, 'codes/' + c)) continue;
    await adminDb(env, 'codes/' + c, 'PUT', uid);
    await adminDb(env, 'users/' + uid, 'PATCH', { code: c });
    return c;
  }
  return null;
}
let firstCache = null;
const visitRL = new Map();
const listRL = new Map(), actRL = new Map();   /* лимиты по адресу для /rooms и /act (в памяти воркера) */
let roomsCache = { t: 0, v: [] }, newsCache = { t: 0, v: {} };
const ACT_OK = new Set(['page_view', 'game_open', 'room_created', 'partner_joined', 'invite_sent', 'lobby_invite', 'open_created', 'open_joined', 'code_shared', 'report_sent', 'friend_request', 'friend_added', 'profile_saved', 'auth_pick', 'tg_login', 'feedback_sent', 'name_set', 'chat_sent', 'game_complete', 'promo_click', 'bot_game', 'game_return', 'game_again']);
const rateOk = (m, ip, max) => { const t = Date.now(), r = m.get(ip); if (r && t - r.t < 60e3) return ++r.n <= max; if (m.size > 2000) m.clear(); m.set(ip, { t, n: 1 }); return true; };
async function calcPoints(env, uid, guest) {
  const [hist, meta] = await Promise.all([adminDb(env, 'history/' + uid), adminDb(env, 'points/' + uid)]);
  const m = meta || {}, from = Number(m.from) || 0;
  let cursor = Number(m.cursor) || 0, balance = Math.max(0, Number(m.balance) || 0), day = m.day || '', dayGot = Number(m.dayGot) || 0, pair = m.pair && typeof m.pair === 'object' ? m.pair : {}, dbl = Math.max(0, Number(m.dbl) || 0), skip = m.skip || null, lastWin = Number(m.lastWin) || 0;
  /* время записи задаёт сам игрок, поэтому ему не верим: записи «из будущего» не берём, а сутки для дневного лимита считаем по серверным часам */
  const nowMs = Date.now();
  const fresh = Object.values(hist || {}).filter(h => h && h.opp && typeof h.opp === 'string' && Number.isFinite(h.t) && h.opp !== uid && h.t > cursor && h.t >= from && h.t <= nowMs + 60e3).sort((x, y) => x.t - y.t);
  fresh.forEach(h => {
    const d = dayOf(nowMs);
    if (d !== day) { day = d; dayGot = 0; pair = {}; }
    cursor = h.t;
    if (guest) return;   /* гость без Telegram и почты: партии сыграны, но очки не начисляются */
    const v = h.res === 'win' ? 1 : h.res === 'loss' ? -1 : 0, key = String(h.opp).replace(/[.#$\[\]\/]/g, '_').slice(0, 40);
    pair[key] = (pair[key] || 0) + 1;
    if (pair[key] > PAIR_CAP) { skip = { r: 'pair', t: Date.now() }; return; }
    if (v > 0 && dayGot >= DAY_CAP) { skip = { r: 'day', t: Date.now() }; return; }
    dayGot += v; balance = Math.max(0, balance + v); skip = null;
    if (v > 0) { dbl = Math.min(3, dbl + 1); lastWin = Date.now(); }   /* победа даёт право один раз удвоить очко за рекламу (4 минуты) */
  });
  if (fresh.length) await adminDb(env, 'points/' + uid, 'PATCH', { balance, cursor, day, dayGot, pair, dbl, skip, lastWin });
  const today = day === dayOf(Date.now()) ? Math.max(0, dayGot) : 0;
  return { guest: !!guest, balance, today, cap: DAY_CAP, dbl: dbl > 0 && Date.now() - lastWin < 240e3 ? dbl : 0, _raw: dbl, skip: skip && Date.now() - skip.t < 180e3 ? skip.r : null, _day: day, _got: dayGot };
}

/* Токен для отправки push через Firebase Cloud Messaging (тот же сервисный аккаунт, другая область доступа). */
let fcmCache = null;
async function fcmToken(env) {
  if (fcmCache && fcmCache.exp > Date.now() + 60e3) return fcmCache.token;
  const now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt({ iss: env.FB_CLIENT_EMAIL, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600, scope: 'https://www.googleapis.com/auth/firebase.messaging' }, env);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + assertion });
  const j = r.ok ? await r.json() : null;
  if (!j || !j.access_token) throw new Error('fcm token ' + r.status);
  fcmCache = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return fcmCache.token;
}
const FB_PROJECT = 'kholst-1f465';
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* Сколько ждать между сообщениями одной паре и сколько всего можно отправить за час */
const GAP = { invite: 20e3, friend: 864e5, accepted: 864e5 }, PER_HOUR = 20;

const WELCOME = 'Привет! Здесь игры для двоих онлайн 💗\nПравда или действие, Морской бой, Холст, Тест на совпадение и другие.\nНажмите «Играть» и отправьте код партнёру.';


/* ===== Уборка по расписанию (Cron Trigger) =====
   Удаляет «пустых» игроков: запись users/<uid> только с кодом друга (без имени), нет друзей и очков, не заходили 14 дней, вместе с их кодом.
   Для тех, о ком ничего не известно, сначала ставит метку cleanup/seen/<uid>, удаляет только при следующем проходе спустя 14 дней.
   Также убирает просроченные коды входа через Telegram (tglogin). Пока переменная CLEANUP не равна «on», ничего не удаляет (только считает): итог в cleanup/last. */
async function cleanupUsers(env, dry) {
  const t = await adminToken(env), now = Date.now(), MAXAGE = 14 * 864e5, CAP = 300;
  const get = async (p, qs = '') => { const r = await fetch(`${DB}/${p}.json?access_token=${encodeURIComponent(t)}${qs}`); if (!r.ok) throw new Error('db ' + r.status + ' ' + p); return r.json(); };
  const [users, friends, points, players, codes, cs, tgl] = await Promise.all([get('users'), get('friends', '&shallow=true'), get('points', '&shallow=true'), get('players'), get('codes'), get('cleanup/seen'), get('tglogin')]);
  const U = users || {}, F = friends || {}, Pn = points || {}, PL = players || {}, C = codes || {}, S = cs || {};
  const upd = {}; let del = 0, stamp = 0, keep = 0;
  for (const u of Object.keys(U)) {
    const r = U[u];
    if (!r || typeof r !== 'object' || Object.keys(r).some(k => k !== 'code') || typeof r.code !== 'string') { if (S[u]) upd['cleanup/seen/' + u] = null; continue; }
    if (F[u] || Pn[u] || u.startsWith('tg_')) { keep++; continue; }
    const seen = PL[u] && Number(PL[u].seen) || 0;
    if (seen && now - seen < MAXAGE) { keep++; continue; }
    if (!seen) {
      const st = Number(S[u]) || 0;
      if (!st) { if (stamp < CAP) { upd['cleanup/seen/' + u] = now; stamp++; } continue; }
      if (now - st < MAXAGE) { keep++; continue; }
    }
    if (del >= CAP) continue;
    upd['users/' + u] = null; if (C[r.code] === u) upd['codes/' + r.code] = null; upd['cleanup/seen/' + u] = null; del++;
  }
  let tg = 0;
  for (const k of Object.keys(tgl || {})) { const v = tgl[k]; if (!v || !Number(v.t) || now - Number(v.t) > 3600e3) { upd['tglogin/' + k] = null; tg++; } }
  if (!dry && Object.keys(upd).length) {
    const r = await fetch(`${DB}/.json?access_token=${encodeURIComponent(t)}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(upd) });
    if (!r.ok) throw new Error('cleanup patch ' + r.status);
  }
  const sum = { t: now, dry: !!dry, users: Object.keys(U).length, delete: del, stamp: stamp, keep: keep, tglogin: tg };
  await adminDb(env, 'cleanup/last', 'PUT', sum);
  return sum;
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cleanupUsers(env, env.CLEANUP !== 'on').catch(e => console.log('cleanup failed', String(e && e.message || e))));
  },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const api = (method, body) => fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
    });

    /* Запросы из браузера принимаем только с нашего сайта (чужие сайты получают 403). Вебхук Telegram приходит без Origin и проверяется секретом. */
    const reqOrigin = req.headers.get('origin');
    if (reqOrigin && url.pathname !== '/hook' && !ORIGINS.includes(reqOrigin)) return new Response('{"error":"origin"}', { status: 403, headers: { 'content-type': 'application/json' } });

    /* Разовая привязка Telegram к этому Worker: открыть /setup?key=<SECRET> */
    if (url.pathname === '/setup' && env.SECRET && url.searchParams.get('key') === env.SECRET) {
      const r = await api('setWebhook', { url: url.origin + '/hook', secret_token: env.SECRET, allowed_updates: ['message'] });
      return new Response(await r.text());
    }

    /* Лёгкий счётчик заходов без Firebase и без входа: одна короткая отправка на сессию, чтобы видеть и тех, кто только посмотрел.
       Пишет в те же счётчики дня, что и обычный подсчёт (stats/daily/<день>: v_all, v_<источник>, p_all). Ни адреса, ни аккаунта, ни cookie. */
    if (url.pathname === '/visit') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (req.method !== 'POST') return new Response('{"error":"off"}', { status: 404, headers: cors });
      const ua = req.headers.get('user-agent') || '';
      if (/bot|crawl|spider|slurp|adsbot|mediapartners|apis-google|google-inspectiontool|google-read-aloud|storebot|lighthouse|pagespeed|headlesschrome|phantomjs|python-requests|curl\//i.test(ua)) return new Response('{"ok":true}', { status: 200, headers: cors });
      /* не больше 20 отправок в минуту с одного адреса (в памяти воркера) */
      const ip = req.headers.get('cf-connecting-ip') || '', nowT = Date.now(), rl = visitRL.get(ip);
      if (rl && nowT - rl.t < 60e3) { if (++rl.n > 20) return new Response('{"error":"rate"}', { status: 429, headers: cors }); } else { if (visitRL.size > 2000) visitRL.clear(); visitRL.set(ip, { t: nowT, n: 1 }); }
      let b = {}; try { b = await req.json(); } catch (e) {}
      const s = String((b && b.s) || 'direct').toLowerCase();
      if (!/^[a-z0-9_-]{1,38}$/.test(s)) return new Response('{"error":"src"}', { status: 400, headers: cors });
      const inc = { '.sv': { increment: 1 } }, patch = { v_all: inc }; patch['v_' + s] = inc; if (b && b.p) patch.p_all = inc;
      try { await adminDb(env, 'stats/daily/' + new Date().toISOString().slice(0, 10), 'PATCH', patch); } catch (e) { return new Response('{"error":"db"}', { status: 503, headers: cors }); }
      return new Response('{"ok":true}', { status: 200, headers: cors });
    }

    /* Список открытых комнат без Firebase: главная у новичка показывает его без входа и без капчи.
       Отдаём только безопасные поля (без uid хозяина), без уже занятых и старше 15 минут; ответ кэшируется на 8 секунд. */
    if (url.pathname === '/rooms') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (req.method !== 'GET') return new Response('{"error":"off"}', { status: 404, headers: cors });
      if (!rateOk(listRL, req.headers.get('cf-connecting-ip') || '', 30)) return new Response('{"error":"rate"}', { status: 429, headers: cors });
      const nowT = Date.now();
      if (nowT - roomsCache.t > 8000) {
        try {
          const raw = (await adminDb(env, 'rooms/_open')) || {};
          roomsCache = { t: nowT, v: Object.keys(raw).filter(k => /^[a-z0-9]{6,20}$/.test(k)).map(k => { const v = raw[k] || {}; return { k, g: String(v.g || '').slice(0, 20), t: +v.t || 0, n: String(v.n || '').slice(0, 40), a: String(v.a || '').slice(0, 8), j: v.j ? 1 : 0 }; }).filter(r => !r.j && nowT - r.t < 15 * 60e3).sort((x, y) => y.t - x.t).slice(0, 60) };
        } catch (e) { return new Response('{"error":"db"}', { status: 503, headers: cors }); }
      }
      return new Response(JSON.stringify({ rooms: roomsCache.v.map(({ j, ...r }) => r) }), { status: 200, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'public, max-age=5' } });
    }

    /* Свежие новости из панели без Firebase: последние 20, только нужные поля, кэш 30 секунд */
    if (url.pathname === '/news') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (req.method !== 'GET') return new Response('{"error":"off"}', { status: 404, headers: cors });
      if (!rateOk(listRL, req.headers.get('cf-connecting-ip') || '', 30)) return new Response('{"error":"rate"}', { status: 429, headers: cors });
      const nowT = Date.now();
      if (nowT - newsCache.t > 30000) {
        try {
          const raw = (await adminDb(env, 'news', 'GET', undefined, 'orderBy=%22%24key%22&limitToLast=20')) || {}, out = {};
          const cl = (x, n) => String(x == null ? '' : x).slice(0, n);
          Object.keys(raw).filter(k => /^\d{10,14}$/.test(k) && raw[k] && raw[k].t && raw[k].b).forEach(k => {
            const v = raw[k], o = { t: cl(v.t, 60), b: cl(v.b, 400) }; if (v.d) o.d = cl(v.d, 10);
            ['uk', 'en'].forEach(l => { if (v[l] && v[l].t && v[l].b) o[l] = { t: cl(v[l].t, 60), b: cl(v[l].b, 400) }; });
            out[k] = o;
          });
          newsCache = { t: nowT, v: out };
        } catch (e) { return new Response('{"error":"db"}', { status: 503, headers: cors }); }
      }
      return new Response(JSON.stringify({ news: newsCache.v }), { status: 200, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'public, max-age=20' } });
    }

    /* Запись в журнал действий и счётчики без Firebase (для тех, кто ещё не назвался и не входил). Те же поля, что пишет сайт сам;
       вместо uid — «d_» + код устройства. Не больше 40 отправок в минуту с одного адреса. */
    if (url.pathname === '/act') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (req.method !== 'POST') return new Response('{"error":"off"}', { status: 404, headers: cors });
      const ua = req.headers.get('user-agent') || '';
      if (/bot|crawl|spider|slurp|adsbot|mediapartners|apis-google|google-inspectiontool|google-read-aloud|storebot|lighthouse|pagespeed|headlesschrome|phantomjs|python-requests|curl\//i.test(ua)) return new Response('{"ok":true}', { status: 200, headers: cors });
      if (!rateOk(actRL, req.headers.get('cf-connecting-ip') || '', 40)) return new Response('{"error":"rate"}', { status: 429, headers: cors });
      let b = {}; try { b = await req.json(); } catch (e) {}
      b = b || {};
      const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
      const d = String(b.d || '');
      if (!/^[a-z0-9]{1,12}$/.test(d)) return new Response('{"error":"dev"}', { status: 400, headers: cors });
      const day = new Date().toISOString().slice(0, 10), inc = { '.sv': { increment: 1 } }, jobs = [];
      if (b.a) {
        if (!ACT_OK.has(String(b.a))) return new Response('{"error":"act"}', { status: 400, headers: cors });
        const rec = { u: 'd_' + d, n: str(b.n, 40) || 'без имени', a: String(b.a), t: { '.sv': 'timestamp' }, s: b.s === 'tg' ? 'tg' : 'web', d };
        const g = String(b.g || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20); if (g) rec.g = g;
        const c = String(b.c || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12); if (c) rec.c = c;
        const x = str(b.x, 200); if (x) rec.x = x;
        jobs.push(adminDb(env, 'activity/' + day, 'POST', rec));
      }
      const keys = (Array.isArray(b.k) ? b.k : []).map(String).filter(k => /^[a-z0-9_]{1,30}$/.test(k)).slice(0, 6);
      if (keys.length) { const patch = {}; keys.forEach(k => { patch[k] = inc; }); jobs.push(adminDb(env, 'stats/daily/' + day, 'PATCH', patch)); }
      try { await Promise.all(jobs); } catch (e) { return new Response('{"error":"db"}', { status: 503, headers: cors }); }
      return new Response('{"ok":true}', { status: 200, headers: cors });
    }

    /* Вход через Telegram: сайт присылает initData, получает токен Firebase (uid = tg_<id>). */
    if (url.pathname === '/auth') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (req.method !== 'POST' || !env.FB_CLIENT_EMAIL || !env.FB_PRIVATE_KEY) return new Response('{"error":"off"}', { status: 404, headers: cors });
      let user = null;
      try { user = await checkInitData(String((await req.json()).initData || ''), env.BOT_TOKEN); } catch (e) {}
      if (!user) return new Response('{"error":"bad"}', { status: 403, headers: cors });
      try {
        let uid = 'tg_' + user.id;
        try { const m = await adminDb(env, 'tgmap/' + user.id); if (typeof m === 'string' && /^[\w-]{6,40}$/.test(m)) uid = m; } catch (e) {}   /* привязан к профилю с сайта: входим под ним */
        const token = await firebaseToken(uid, env);
        return new Response(JSON.stringify({ token, name: String(user.first_name || '').slice(0, 20) }), { headers: { ...cors, 'content-type': 'application/json' } });
      } catch (e) { return new Response(JSON.stringify({ error: 'key', why: String((e && e.message) || e).slice(0, 80) }), { status: 500, headers: cors }); }
    }

    /* Привязка Telegram к профилю с сайта. Шаг 1: сайт (вход через Google) просит одноразовый код. */
    if (url.pathname === '/link/start') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const out = (code, extra) => new Response(JSON.stringify({ ok: code === 200, ...extra }), { status: code, headers: { ...cors, 'content-type': 'application/json' } });
      if (req.method !== 'POST' || !env.FB_CLIENT_EMAIL || !env.FB_PRIVATE_KEY) return out(404, { error: 'off' });
      let idToken = ''; try { idToken = String((await req.json()).idToken || ''); } catch (e) {}
      let u = null;
      try {
        const lk = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FB_KEY, { method: 'POST', headers: { 'content-type': 'application/json', 'referer': 'https://twosome.games/' }, body: JSON.stringify({ idToken }) });
        u = lk.ok ? ((await lk.json()).users || [])[0] : null;
      } catch (e) {}
      if (!u) return out(403, { error: 'auth' });
      if (!(u.providerUserInfo || []).length) return out(403, { error: 'anon' });   /* только сохранённый профиль (Google), не временный */
      try {
        const code = rnd(10);
        await adminDb(env, 'tglink/' + code, 'PUT', { u: u.localId, t: Date.now() });
        return out(200, { code });
      } catch (e) { return out(503, { error: 'db' }); }
    }

    /* Вход через Telegram прямо на сайте (без Google). Шаг 1: сайт просит код; шаг 2: человек жмёт «Старт» в боте;
       шаг 3: сайт опрашивает /login/poll и получает токен. */
    if (url.pathname === '/login/start' || url.pathname === '/login/poll') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const out = (code, extra) => new Response(JSON.stringify({ ok: code === 200, ...extra }), { status: code, headers: { ...cors, 'content-type': 'application/json' } });
      if (req.method !== 'POST' || !env.FB_CLIENT_EMAIL || !env.FB_PRIVATE_KEY) return out(404, { error: 'off' });
      let b = {}; try { b = await req.json(); } catch (e) {}
      try {
        if (url.pathname === '/login/start') {
          const lk = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FB_KEY, { method: 'POST', headers: { 'content-type': 'application/json', 'referer': 'https://twosome.games/' }, body: JSON.stringify({ idToken: String(b.idToken || '') }) });
          if (!lk.ok) return out(403, { error: 'auth' });
          const code = rnd(10);
          await adminDb(env, 'tglogin/' + code, 'PUT', { t: Date.now() });
          return out(200, { code });
        }
        const code = String(b.code || '');
        if (!/^[a-z0-9]{10}$/.test(code)) return out(400, { error: 'args' });
        const rec = await adminDb(env, 'tglogin/' + code);
        if (!rec || Date.now() - rec.t > 10 * 60e3) { if (rec) await adminDb(env, 'tglogin/' + code, 'DELETE'); return out(410, { error: 'expired' }); }
        if (!rec.tg) return out(200, { pending: true });
        await adminDb(env, 'tglogin/' + code, 'DELETE');
        let uid = 'tg_' + rec.tg;
        try { const m = await adminDb(env, 'tgmap/' + rec.tg); if (typeof m === 'string' && /^[\w-]{6,40}$/.test(m)) uid = m; } catch (e) {}
        return out(200, { token: await firebaseToken(uid, env), name: String(rec.name || '').slice(0, 20) });
      } catch (e) { return out(503, { error: 'db' }); }
    }

    /* Сообщение другу от бота. Вызывает сайт: idToken отправителя проверяется в Firebase,
       отправлять можно только своим друзьям (проверка по базе от имени отправителя). */
    if (url.pathname === '/notify') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const out = (code, msg) => new Response(JSON.stringify({ ok: code === 200, error: msg || null }), { status: code, headers: cors });
      if (req.method !== 'POST') return out(404, 'off');
      let b = null; try { b = await req.json(); } catch (e) { return out(400, 'json'); }
      const { idToken, type, to, page, room } = b || {};
      if (!idToken || !/^[\w-]{3,40}$/.test(String(to || '')) || !['invite', 'friend', 'accepted'].includes(type)) return out(400, 'args');
      let uid = null;
      try {
        const lk = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FB_KEY, { method: 'POST', headers: { 'content-type': 'application/json', 'referer': 'https://twosome.games/' }, body: JSON.stringify({ idToken }) });
        uid = lk.ok ? ((await lk.json()).users || [])[0].localId : null;
      } catch (e) {}
      if (!uid) return out(403, 'auth');
      if (uid === to) return out(400, 'self');
      let me = {};
      try {
        /* дружбу проверяем по списку ПОЛУЧАТЕЛЯ: его может менять только он сам (или запрос «хочу дружить») */
        const st = await adminDb(env, 'friends/' + to + '/' + uid + '/status');
        if (type === 'friend' ? st !== 'in' : st !== 'ok') return out(403, 'not friends');
        /* не чаще одного сообщения паре за GAP и не больше PER_HOUR сообщений от одного человека в час */
        const log = (await adminDb(env, 'tgnotify/' + uid)) || {}, now = Date.now(), hour = Math.floor(now / 3600e3);
        const last = (log.pairs || {})[to + '_' + type] || 0;
        if (now - last < GAP[type]) return out(429, 'too often');
        const n = log.h === hour ? (log.n || 0) : 0;
        if (n >= PER_HOUR) return out(429, 'too many');
        await adminDb(env, 'tgnotify/' + uid, 'PATCH', { h: hour, n: n + 1, ['pairs/' + to + '_' + type]: now });
        me = (await adminDb(env, 'users/' + uid)) || {};
      } catch (e) { return out(503, 'check'); }
      let chat = /^tg_\d{1,15}$/.test(to) ? to.slice(3) : null;
      if (!chat) { try { const c = await adminDb(env, 'tgchat/' + to); chat = c && /^\d{1,15}$/.test(String(c)) ? String(c) : null; } catch (e) {} }
      if (!chat) return out(404, 'no telegram');
      const name = String(me.name || 'Друг').replace(/[\u0000-\u001f<>]/g, '').slice(0, 20);
      const av0 = String(me.avatar || '').replace(/[\u0000-\u001f<>\s]/g, '');
      const av = av0.length <= 16 && !/[\p{L}\p{N}]/u.test(av0) ? av0 : '';   /* аватарка — это эмодзи; буквы и длинный текст не пропускаем */
      const who = ((av ? av + ' ' : '') + name).trim();
      let text, btn, link = 'https://twosome.games/';
      if (type === 'invite') {
        if (!/^[a-z0-9-]{2,30}$/.test(String(page || '')) || !/^[\w-]{4,64}$/.test(String(room || ''))) return out(400, 'args');
        text = who + ' зовёт вас сыграть: ' + (GAMES[page] || 'игра для двоих') + ' 💗\nНажмите «Играть», чтобы присоединиться.';
        link += page + '.html?tgroom=' + room + '&from=tginvite'; btn = 'Играть';
      } else if (type === 'friend') { text = who + ' хочет добавить вас в друзья 💗'; link += '?from=tginvite'; btn = 'Открыть'; }
      else { text = who + ' принял(а) вашу заявку: теперь вы друзья ✓'; link += '?from=tginvite'; btn = 'Играть'; }
      const r = await api('sendMessage', { chat_id: Number(chat), text, reply_markup: { inline_keyboard: [[{ text: btn, web_app: { url: link } }]] } });
      return out(r.ok ? 200 : 502, r.ok ? null : 'telegram ' + r.status);
    }


    /* Сообщения людям из панели владельца: /admin/reach (кому можно написать) и /admin/send (отправить).
       Telegram — тем, кто вошёл через Telegram; push — тем, кто включил уведомления в браузере. Владельца проверяем по доступу к stats (его читает только владелец). */


    /* Владелец: начислить или списать очки выбранным игрокам (из панели). */
    if (url.pathname === '/admin/points') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const reply = (code, body) => new Response(JSON.stringify(Object.assign({ ok: code === 200 }, body)), { status: code, headers: Object.assign({ 'content-type': 'application/json' }, cors) });
      if (req.method !== 'POST') return reply(404, { error: 'off' });
      let b = null; try { b = await req.json(); } catch (e) { return reply(400, { error: 'json' }); }
      const { idToken } = b || {}, uids = Array.isArray(b && b.uids) ? b.uids : [], delta = Math.trunc(Number(b && b.delta));
      if (!idToken || !uids.length || uids.length > 8 || !uids.every(u => /^[\w-]{3,60}$/.test(String(u))) || !Number.isFinite(delta) || !delta || Math.abs(delta) > 5000) return reply(400, { error: 'args' });
      try { const own = await fetch(DB + '/stats/total.json?auth=' + encodeURIComponent(idToken)); if (!own.ok) return reply(403, { error: 'owner only' }); } catch (e) { return reply(503, { error: 'check' }); }
      try {
        const res = [];
        for (const u of uids) { const pt = await calcPoints(env, u), nb = Math.max(0, pt.balance + delta); await adminDb(env, 'points/' + u + '/balance', 'PUT', nb); res.push({ uid: u, balance: nb }); }
        return reply(200, { results: res });
      } catch (e) { return reply(503, { error: 'db' }); }
    }

    /* Очки игрока и заказ подарка. Подлинность — по токену входа Firebase. */
    if (url.pathname === '/points' || url.pathname === '/order' || url.pathname === '/double') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const out = (code, extra) => new Response(JSON.stringify({ ok: code === 200, ...extra }), { status: code, headers: { ...cors, 'content-type': 'application/json' } });
      if (req.method !== 'POST' || !env.FB_CLIENT_EMAIL || !env.FB_PRIVATE_KEY) return out(404, { error: 'off' });
      let b = {}; try { b = await req.json(); } catch (e) {}
      const u = await fbUser(b.idToken);
      if (!u) return out(403, { error: 'auth' });
      const uid = u.localId, guest = isGuestToken(b.idToken, u);
      if (guest && (url.pathname === '/order' || url.pathname === '/double')) return out(403, { error: 'guest' });
      /* Страна игрока по IP (только код страны, сам адрес не храним): players/<uid>/country — для раздела «Игроки» в панели */
      try {
        const cc = String((req.cf && req.cf.country) || '').toUpperCase();
        if (url.pathname === '/points' && /^[A-Z]{2}$/.test(cc) && ctx && seenCC.get(uid) !== cc) { seenCC.set(uid, cc); ctx.waitUntil(adminDb(env, 'players/' + uid, 'PATCH', { country: cc, seen: Date.now() }).catch(() => {})); }
      } catch (e) {}
      /* Откуда пришёл игрок (src — первый заход, короткая метка вроде vk / tg / c_название) и где играет (tg — в Telegram, web — на сайте): тоже для раздела «Игроки» */
      try {
        if (url.pathname === '/points' && ctx) {
          const src = /^[a-z0-9][a-z0-9_.:\-]{0,39}$/.test(String(b.src || '')) ? String(b.src) : '', ch = b.ch === 'tg' ? 'tg' : b.ch === 'web' ? 'web' : '';
          const key = uid + '|' + src + '|' + ch;
          if ((src || ch) && seenCC.get('s:' + uid) !== key) {
            seenCC.set('s:' + uid, key);
            const patch = {}; if (src) patch.src = src; if (ch) patch[ch] = Date.now();
            ctx.waitUntil(adminDb(env, 'players/' + uid, 'PATCH', patch).catch(() => {}));
          }
        }
      } catch (e) {}
      try {
        if (url.pathname === '/points') {
          if (ctx && !seenCC.get('k:' + uid)) { seenCC.set('k:' + uid, 1); ctx.waitUntil(adminDb(env, 'users/' + uid + '/name').then(n => n ? ensureFriendCode(env, uid) : seenCC.delete('k:' + uid)).catch(() => seenCC.delete('k:' + uid))); }   /* код — только тем, кто назвал себя; остальным он создаётся при открытии «Друзья» */
          return out(200, pub(await calcPoints(env, uid, guest)));
        }
        if (url.pathname === '/double') {   /* ×2 за рекламу: +1 очко за каждую победу, один раз */
          const pt = await calcPoints(env, uid);
          if (pt.dbl < 1) return out(409, { error: 'none', ...pub(pt) });
          if (pt.today >= DAY_CAP) return out(409, { error: 'cap', ...pub(pt) });
          const today = dayOf(Date.now()), same = pt._day === today;
          await adminDb(env, 'points/' + uid, 'PATCH', { balance: pt.balance + 1, dbl: pt._raw - 1, day: today, dayGot: (same ? pt._got : 0) + 1, ...(same ? {} : { pair: {} }) });
          return out(200, pub(await calcPoints(env, uid)));
        }
        const g = GIFTS[String(b.gift || '')];
        if (!g) return out(400, { error: 'gift' });
        const pt = await calcPoints(env, uid);
        if (pt.balance < g.c) return out(409, { error: 'low', ...pub(pt) });
        await adminDb(env, 'points/' + uid + '/balance', 'PUT', pt.balance - g.c);
        const id = String(Date.now());
        const nm = String((await adminDb(env, 'users/' + uid + '/name')) || u.displayName || '').slice(0, 40);
        await adminDb(env, 'orders/' + id, 'PUT', { uid, name: nm, gift: String(b.gift), cost: g.c, t: Date.now(), status: 'new' });
        if (env.OWNER_CHAT) {
          const tg = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ chat_id: env.OWNER_CHAT, text: `🎁 Заказ подарка №${id.slice(-6)}\n${g.n} · ${g.c} очков\nИгрок: ${nm || '—'}\nuid: ${uid}` }) }).catch(() => {});
        }
        const after = pub(await calcPoints(env, uid));
        return out(200, { order: id.slice(-6), ...after });
      } catch (e) { return out(503, { error: 'db' }); }
    }

    /* Список игроков для панели владельца: имя, код, страна, первый визит, очки */
    if (url.pathname === '/admin/players') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const reply = (code, body) => new Response(JSON.stringify(Object.assign({ ok: code === 200 }, body)), { status: code, headers: Object.assign({ 'content-type': 'application/json' }, cors) });
      if (req.method !== 'POST') return reply(404, { error: 'off' });
      let b = null; try { b = await req.json(); } catch (e) { return reply(400, { error: 'json' }); }
      if (!b || !b.idToken) return reply(400, { error: 'args' });
      try { const own = await fetch(DB + '/stats/total.json?auth=' + encodeURIComponent(b.idToken)); if (!own.ok) return reply(403, { error: 'owner only' }); } catch (e) { return reply(503, { error: 'check' }); }
      try {
        /* «первый визит» считается по всей истории stats/users (она растёт каждый день), поэтому держим результат в памяти воркера 10 минут */
        const needFirst = !firstCache || Date.now() - firstCache.t > 600e3;
        const [users, players, points, seen, days] = await Promise.all(['users', 'players', 'points', 'stats/seen'].concat(needFirst ? ['stats/users'] : []).map(k => adminDb(env, k).then(v => v || {}, () => ({}))));
        if (needFirst) {
          const f = {};
          Object.keys(days).sort().forEach(d => Object.keys(days[d] || {}).forEach(u => { if (!f[u]) f[u] = d; }));
          firstCache = { t: Date.now(), first: f };
        }
        const first = firstCache.first;
        const ids = new Set([...Object.keys(users), ...Object.keys(players), ...Object.keys(points), ...Object.keys(seen)]);
        const rows = [...ids].filter(u => /^[\w-]{3,60}$/.test(u)).map(u => ({
          u, n: (users[u] && users[u].name) || null, c: (users[u] && users[u].code) || null,
          cc: (players[u] && players[u].country) || null, f: first[u] || null,
          s: (players[u] && players[u].src) || null, tg: !!((players[u] && players[u].tg) || /^tg_\d/.test(u)), web: !!(players[u] && players[u].web),
          b: (points[u] && Number(points[u].balance)) || 0 }));
        rows.sort((a, c) => (c.f || '').localeCompare(a.f || '') || c.b - a.b);
        /* у кого кода ещё нет (никогда не открывал «Друзья»): выдаём по 10 за раз, начиная с самых свежих; остальным придёт при следующем заходе */
        /* коды выдаём уже после ответа (waitUntil), чтобы список не ждал десятки запросов к базе; игроку они появятся при следующем обновлении списка */
        const need = rows.filter(r => !r.c && (players[r.u] || points[r.u])).slice(0, 10);
        if (need.length && ctx && ctx.waitUntil) ctx.waitUntil((async () => { for (const r of need) { try { await ensureFriendCode(env, r.u); } catch (e) {} } })());
        return reply(200, { total: rows.length, players: rows.slice(0, 500) });
      } catch (e) { return reply(503, { error: 'db' }); }
    }

    /* Журнал отправок для панели владельца: последние отправки и кому что дошло */
    if (url.pathname === '/admin/sends') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const reply = (code, body) => new Response(JSON.stringify(Object.assign({ ok: code === 200 }, body)), { status: code, headers: Object.assign({ 'content-type': 'application/json' }, cors) });
      if (req.method !== 'POST') return reply(404, { error: 'off' });
      let b = null; try { b = await req.json(); } catch (e) { return reply(400, { error: 'json' }); }
      if (!b || !b.idToken) return reply(400, { error: 'args' });
      try { const own = await fetch(DB + '/stats/total.json?auth=' + encodeURIComponent(b.idToken)); if (!own.ok) return reply(403, { error: 'owner only' }); } catch (e) { return reply(503, { error: 'check' }); }
      try {
        const all = (await adminDb(env, 'sends')) || {}, keys = Object.keys(all).sort();
        keys.slice(0, Math.max(0, keys.length - 30)).forEach(k => { adminDb(env, 'sends/' + k, 'PUT', null).catch(() => {}); });   /* храним последние 30 */
        const sends = keys.slice(-15).reverse().map(k => ({ sid: k, t: all[k].t || Number(k), title: all[k].title || '', text: all[k].text || '', r: all[k].r || {} }));
        return reply(200, { sends });
      } catch (e) { return reply(503, { error: 'db' }); }
    }

    if (url.pathname === '/admin/reach' || url.pathname === '/admin/send') {
      const origin = req.headers.get('origin') || '';
      const cors = { 'access-control-allow-origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], 'access-control-allow-headers': 'content-type', 'vary': 'origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const reply = (code, body) => new Response(JSON.stringify(Object.assign({ ok: code === 200 }, body)), { status: code, headers: Object.assign({ 'content-type': 'application/json' }, cors) });
      if (req.method !== 'POST') return reply(404, { error: 'off' });
      let b = null; try { b = await req.json(); } catch (e) { return reply(400, { error: 'json' }); }
      const { idToken } = b || {}, uids = Array.isArray(b && b.uids) ? b.uids : [];
      if (!idToken || !uids.length || uids.length > 8 || !uids.every(u => /^[\w-]{3,60}$/.test(String(u)))) return reply(400, { error: 'args' });
      try { const own = await fetch(DB + '/stats/total.json?auth=' + encodeURIComponent(idToken)); if (!own.ok) return reply(403, { error: 'owner only' }); } catch (e) { return reply(503, { error: 'check' }); }
      const route = async uid => {
        let chat = /^tg_\d{1,15}$/.test(uid) ? uid.slice(3) : null;
        if (!chat) { try { const c = await adminDb(env, 'tgchat/' + uid); chat = c && /^\d{1,15}$/.test(String(c)) ? String(c) : null; } catch (e) {} }
        if (chat) return { via: 'telegram', chat };
        let toks = [];
        try { const pr = (await adminDb(env, 'push/' + uid)) || {}; toks = Object.entries(pr).filter(([, v]) => v && v.t).sort((a, c) => (c[1].at || 0) - (a[1].at || 0)).slice(0, 3).map(([k, v]) => ({ k, t: v.t })); } catch (e) {}
        return toks.length ? { via: 'push', toks } : { via: null };
      };
      if (url.pathname === '/admin/reach') {
        const res = []; for (let i = 0; i < uids.length; i += 12) { const part = await Promise.all(uids.slice(i, i + 12).map(async uid => { const r = await route(String(uid)).catch(() => ({ via: null })); return { uid, via: r.via }; })); res.push(...part); }   /* пачками по 12 параллельно, а не по одному */
        return reply(200, { results: res });
      }
      const title = String(b.title || 'Twosome').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60) || 'Twosome';
      const text = String(b.text || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, 400);
      if (!text) return reply(400, { error: 'empty' });
      let link = 'https://twosome.games/', custom = '';
      { const rl = String(b.link || '').trim(); if (/^https:\/\/[^\s<]{3,190}$/i.test(rl)) custom = rl; else if (/^[a-z0-9][a-z0-9_-]*(\.html)?(#[\w=&-]*)?$/i.test(rl)) custom = 'https://twosome.games/' + rl; if (custom && /^https:\/\/(www\.)?twosome\.games(\/[\w\-./?=&%#]*)?$/.test(custom)) link = custom; }
      const res = [];
      for (const uid of uids) {
        const r = await route(String(uid)); let ok = false, err = null;
        try {
          if (r.via === 'telegram') {
            const sep = link.includes('?') ? '&' : '?';
            const tr = await api('sendMessage', { chat_id: Number(r.chat), parse_mode: 'HTML', text: '<b>' + esc(title) + '</b>\n' + esc(text) + (custom && !text.includes(custom) ? '\n' + esc(custom) : '') });
            ok = tr.ok; if (!ok) err = tr.status === 403 ? 'blocked' : 'telegram ' + tr.status;
          } else if (r.via === 'push') {
            const at = await fcmToken(env);
            for (const t of r.toks) {
              const fr = await fetch('https://fcm.googleapis.com/v1/projects/' + FB_PROJECT + '/messages:send', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + at },
                body: JSON.stringify({ message: { token: t.t, data: { title, body: text, url: link, tag: 'admin' }, webpush: { headers: { Urgency: 'high', TTL: '86400' } } } }) });
              if (fr.ok) ok = true;
              else if (fr.status === 404 || fr.status === 400) { try { await adminDb(env, 'push/' + uid + '/' + t.k, 'PUT', null); } catch (e) {} }   /* токен устарел — убираем */
              else err = 'fcm ' + fr.status;
            }
            if (!ok && !err) err = 'expired';
          } else err = 'no channel';
        } catch (e) { err = 'error'; }
        res.push({ uid, via: r.via, ok, err });
      }
      /* журнал отправки: sends/<sid> — кому и чем ушло (для панели «Журнал отправок») */
      const sid = /^\d{10,15}$/.test(String(b.sid || '')) ? String(b.sid) : String(Date.now());
      try {
        await adminDb(env, 'sends/' + sid, 'PATCH', { t: Number(sid), title, text });
        const rr = {}; res.forEach(x => { rr[x.uid] = { v: x.via || 'none', ok: !!x.ok, e: x.err || null, at: Date.now() }; });
        await adminDb(env, 'sends/' + sid + '/r', 'PATCH', rr);
      } catch (e) {}
      return reply(200, { results: res });
    }

    if (url.pathname === '/hook' && req.method === 'POST') {
      if (!env.SECRET || req.headers.get('x-telegram-bot-api-secret-token') !== env.SECRET) return new Response('forbidden', { status: 403 });
      let m = null;
      try { m = (await req.json()).message; } catch (e) {}
      const sm = m && m.chat && m.chat.type === 'private' && m.from && /^\/start(?:@\w+)?\s+S([a-z0-9]{10})$/.exec(String(m.text || '').trim());
      if (sm) {
        let ok = false;
        try {
          const rec = await adminDb(env, 'tglogin/' + sm[1]);
          if (rec && !rec.tg && Date.now() - rec.t < 10 * 60e3) { await adminDb(env, 'tglogin/' + sm[1], 'PUT', { t: rec.t, tg: m.from.id, name: String(m.from.first_name || '') }); ok = true; }
        } catch (e) {}
        await api('sendMessage', { chat_id: m.chat.id, text: ok ? 'Вход подтверждён ✓ Вернитесь на сайт: он войдёт сам.' : 'Код не подошёл или устарел. Нажмите «Войти через Telegram» на сайте ещё раз.', reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url: GAME_URL } }]] } });
        return new Response('ok');
      }
      const lm = m && m.chat && m.chat.type === 'private' && m.from && /^\/start(?:@\w+)?\s+L([a-z0-9]{10})$/.exec(String(m.text || '').trim());
      if (lm) {
        let ok = false;
        try {
          const rec = await adminDb(env, 'tglink/' + lm[1]);
          if (rec && rec.u && Date.now() - rec.t < 15 * 60e3) {
            await adminDb(env, 'tgmap/' + m.from.id, 'PUT', rec.u);
            await adminDb(env, 'tgchat/' + rec.u, 'PUT', m.from.id);
            ok = true;
          }
          if (rec) await adminDb(env, 'tglink/' + lm[1], 'DELETE');
        } catch (e) {}
        await api('sendMessage', {
          chat_id: m.chat.id, text: ok ? 'Готово: Telegram привязан к вашему профилю ✓\nТеперь друзья и имя одни и те же на сайте и здесь.' : 'Код не подошёл или устарел. Получите новый на сайте: Друзья → Привязать Telegram.',
          reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url: GAME_URL } }]] }
        });
        return new Response('ok');
      }
      if (m && m.chat && m.chat.type === 'private') {
        await api('sendMessage', {
          chat_id: m.chat.id, text: WELCOME,
          reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url: GAME_URL } }]] }
        });
      }
      return new Response('ok');
    }
    return new Response('twosome bot');
  }
};
