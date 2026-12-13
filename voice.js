/* Голос в комнате: кнопка 🎤 в шапке игры. Нажали — второй игрок вас слышит, нажали ещё раз — выключили.
   Звук идёт напрямую между телефонами (WebRTC), не записывается и на сервер не попадает.
   Через Firebase передаются только служебные сообщения для установки соединения: rooms/<комната>/voice/{j,sig}.
   Только в закрытых комнатах (в открытых, где могут быть незнакомые люди, голоса нет). Подключается после chat.js. */
(function () {
  'use strict';
  const SUP = !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const TX = {
    ru: { on: 'Микрофон включён', off: 'Включить микрофон', offBtn: 'Выключить микрофон', hear: '🔊 Нажмите, чтобы слышать', deny: 'Нет доступа к микрофону. Разрешите его в настройках браузера или телефона.', err: 'Не удалось включить микрофон', link: 'Партнёр на связи 🎧', fail: 'Не удалось соединиться. Попробуйте выключить и включить микрофон.', nosup: 'В этом окне микрофон недоступен. Откройте сайт в обычном браузере (Safari или Chrome).', lone: 'Микрофон включён. Партнёр услышит вас, когда зайдёт в эту комнату.' },
    uk: { on: 'Мікрофон увімкнено', off: 'Увімкнути мікрофон', offBtn: 'Вимкнути мікрофон', hear: '🔊 Натисніть, щоб чути', deny: 'Немає доступу до мікрофона. Дозвольте його в налаштуваннях браузера або телефона.', err: 'Не вдалося увімкнути мікрофон', link: 'Партнер на зв’язку 🎧', fail: 'Не вдалося з’єднатися. Спробуйте вимкнути й увімкнути мікрофон.', nosup: 'У цьому вікні мікрофон недоступний. Відкрийте сайт у звичайному браузері (Safari або Chrome).', lone: 'Мікрофон увімкнено. Партнер почує вас, коли зайде в цю кімнату.' },
    en: { on: 'Microphone is on', off: 'Turn microphone on', offBtn: 'Turn microphone off', hear: '🔊 Tap to hear', deny: 'No microphone access. Allow it in your browser or phone settings.', err: 'Could not turn the microphone on', link: 'Partner is connected 🎧', fail: 'Could not connect. Try turning the microphone off and on.', nosup: 'The microphone is not available in this window. Open the site in a regular browser (Safari or Chrome).', lone: 'Microphone is on. Your partner will hear you when they join this room.' }
  };
  const T = TX[(document.documentElement.lang || 'ru').slice(0, 2)] || TX.ru;
  const ICE = (window.VOICE_ICE && window.VOICE_ICE.length) ? window.VOICE_ICE : [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  const rnd = () => Math.random().toString(36).slice(2, 10);

  let me = 0, root = null, jv = {}, joined = false, sid = '', key = '', pc = null, sender = null, track = null, micOn = false;
  let btn = null, audio = null, toastEl = null, toastT = 0, failT = 0, pend = [], inbox = [], done = {}, hasRemote = false, listening = false, asking = false;

  const css = document.createElement('style');
  css.textContent = 'header.vc-hdr #inv{position:static!important;transform:none!important;left:auto!important;max-width:none!important;flex:0 1 auto;min-width:0;margin-right:auto}header.vc-hdr .ch-b{margin-left:0!important}header .chip{background:#fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;filter:none!important;opacity:1!important;box-shadow:0 1px 3px rgba(142,15,69,.28)!important}header #me{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vc-b{position:relative;flex:none;width:40px!important;height:40px;padding:0!important;display:grid;place-items:center;font-size:18px;line-height:1;transition:background .2s,box-shadow .2s}' +
    '.vc-b.on{background:linear-gradient(135deg,#E8548C,#C2185B)!important;border-color:#C2185B!important;box-shadow:0 0 0 3px #F6C4D8!important}' +
    '.vc-b::after{content:"";position:absolute;top:2px;right:2px;width:10px;height:10px;border-radius:50%;background:#F2B544;border:2px solid #fff;box-sizing:content-box;display:none;opacity:1;filter:none}' +
    '.vc-b.wait::after{display:block}.vc-b.link::after{display:block;background:#12A05C}' +
    '.vc-t{position:fixed;z-index:90;left:50%;bottom:max(18px,calc(env(safe-area-inset-bottom) + 10px));transform:translate(-50%,10px);opacity:0;width:max-content;max-width:min(90vw,420px);padding:10px 16px;border-radius:20px;background:#4A1236;color:#fff;font:700 14px/1.3 Manrope,system-ui,sans-serif;text-align:center;box-shadow:0 14px 30px -12px rgba(74,18,54,.6);transition:opacity .25s,transform .25s;pointer-events:none}' +
    '.vc-t.on{opacity:1;transform:translate(-50%,0)}.vc-t.tap{pointer-events:auto;cursor:pointer;background:#C2185B}';
  document.head.appendChild(css);

  function toast(t, ms, tap) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'vc-t'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); toastEl.onclick = () => { if (toastEl.classList.contains('tap')) playRemote(); }; }
    toastEl.textContent = t; toastEl.classList.toggle('tap', !!tap); toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), ms || 3500);
  }
  function ui() {
    if (!btn) return;
    const connected = !!pc && pc.connectionState === 'connected';
    const partner = !!jv['p' + (3 - me)];
    btn.classList.toggle('on', micOn);
    btn.classList.toggle('link', connected);
    btn.classList.toggle('wait', !connected && partner && joined);
    btn.textContent = micOn ? '🎙️' : '🎤';
    btn.setAttribute('aria-label', micOn ? T.offBtn : T.off);
    btn.title = micOn ? T.offBtn : T.off;
    btn.setAttribute('aria-pressed', micOn ? 'true' : 'false');
  }

  /* ---------- звук партнёра ---------- */
  function playRemote() {
    if (!audio || !audio.srcObject) return;
    const p = audio.play(); if (p && p.then) p.then(() => { if (toastEl) toastEl.classList.remove('on'); }, () => toast(T.hear, 12000, true));
  }
  function attach(stream) {
    if (!audio) { audio = document.createElement('audio'); audio.autoplay = true; audio.setAttribute('playsinline', ''); audio.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none'; audio.muted = false; audio.volume = 1; document.body.appendChild(audio); }
    audio.srcObject = stream; playRemote();
  }
  /* первое касание страницы снимает запрет автозвука (iOS) */
  document.addEventListener('pointerdown', () => { if (audio && audio.srcObject && audio.paused) playRemote(); }, true);

  /* ---------- служебные сообщения ---------- */
  function send(y, d) { if (!root || !key) return; root.child('sig').push({ f: me, k: key, y: y, d: JSON.stringify(d), t: firebase.database.ServerValue.TIMESTAMP }).catch(() => {}); }
  function drain() {
    inbox.forEach(m => {
      if (done[m.id] || m.k !== key || m.f === me) return;
      if (m.y === 'o' && me !== 2) return;
      if (m.y === 'a' && me !== 1) return;
      if (!pc) return;
      done[m.id] = 1; let d; try { d = JSON.parse(m.d); } catch (e) { return; }
      if (m.y === 'c') { if (hasRemote) pc.addIceCandidate(d).catch(() => {}); else pend.push(d); return; }
      const mine = pc;
      if (m.y === 'o') {
        mine.setRemoteDescription(d).then(() => {
          hasRemote = true; flush();
          const tr = mine.getTransceivers()[0];
          if (tr) { tr.direction = 'sendrecv'; if (mine === pc) { sender = tr.sender; if (track) sender.replaceTrack(track).catch(() => {}); } }
          return mine.createAnswer();
        })
          .then(a => mine.setLocalDescription(a).then(() => { if (mine === pc) send('a', { type: a.type, sdp: a.sdp }); })).catch(() => {});
      } else if (m.y === 'a') {
        mine.setRemoteDescription(d).then(() => { hasRemote = true; flush(); }).catch(() => {});
      }
    });
  }
  function flush() { const l = pend; pend = []; l.forEach(c => pc && pc.addIceCandidate(c).catch(() => {})); }

  /* ---------- соединение ---------- */
  function stop() {
    clearTimeout(failT); pend = []; hasRemote = false;
    if (pc) { try { pc.ontrack = pc.onicecandidate = pc.onconnectionstatechange = null; pc.close(); } catch (e) {} }
    pc = null; sender = null;
    if (audio) { try { audio.pause(); } catch (e) {} audio.srcObject = null; }
    ui();
  }
  function start() {
    stop();
    const mine = pc = new RTCPeerConnection({ iceServers: ICE });
    /* звонящий (слот 1) создаёт аудио-линию сам; второй берёт ту, что пришла в предложении (см. drain) */
    if (me === 1) { const tr = mine.addTransceiver('audio', { direction: 'sendrecv' }); sender = tr.sender; if (track) sender.replaceTrack(track).catch(() => {}); }
    mine.ontrack = e => { if (mine === pc) attach((e.streams && e.streams[0]) || new MediaStream([e.track])); };
    mine.onicecandidate = e => { if (e.candidate && mine === pc) send('c', e.candidate.toJSON ? e.candidate.toJSON() : e.candidate); };
    let was = false;
    mine.onconnectionstatechange = () => {
      if (mine !== pc) return;
      const s = mine.connectionState;
      if (s === 'connected') { clearTimeout(failT); if (!was) { was = true; toast(T.link, 2500); } }
      else if (s === 'failed') toast(T.fail, 6000);
      ui();
    };
    clearTimeout(failT); failT = setTimeout(() => { if (mine === pc && mine.connectionState !== 'connected') toast(T.fail, 6000); }, 20000);
    if (me === 1) {
      /* старые служебные сообщения этой пары стираем и предлагаем соединение */
      root.child('sig').remove().catch(() => {}).then(() => {
        if (mine !== pc) return;
        return mine.createOffer().then(o => mine.setLocalDescription(o).then(() => { if (mine === pc) send('o', { type: o.type, sdp: o.sdp }); }));
      }).catch(() => {});
    }
    drain(); ui();
  }
  function join() {
    if (joined || !root) return; joined = true; sid = rnd();
    const r = root.child('j/p' + me);
    r.onDisconnect().remove().catch(() => {});
    r.set({ s: sid, t: firebase.database.ServerValue.TIMESTAMP }).catch(() => {});
  }
  function leave() {
    if (!joined) return; joined = false; key = ''; stop();
    try { root.child('j/p' + me).remove(); } catch (e) {} ui();
  }
  function sync() {
    const other = jv['p' + (3 - me)];
    if (!joined && other && listening) join();           /* партнёр включил голос: слушаем без микрофона */
    if (joined && !micOn && !asking && !other) { leave(); return; } /* никого и микрофон выключен: уходим */
    const a = jv.p1, b = jv.p2;
    if (joined && a && b) { const k = a.s + '_' + b.s; if (k !== key) { key = k; start(); } }
    else if (key) { key = ''; stop(); }
    ui();
  }

  /* ---------- кнопка ---------- */
  function setMic(on) {
    if (!SUP) { toast(T.nosup, 6000); return; }
    if (on === micOn) return;
    if (!on) {
      micOn = false;
      if (track) { try { track.stop(); } catch (e) {} track = null; }
      if (sender) sender.replaceTrack(null).catch(() => {});
      sync(); return;
    }
    join(); asking = true;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(st => {
      asking = false; track = st.getAudioTracks()[0]; micOn = true;
      track.onended = () => { if (micOn) { track = null; micOn = false; if (sender) sender.replaceTrack(null).catch(() => {}); sync(); } };
      if (sender) sender.replaceTrack(track).catch(() => {});
      ui(); toast(jv['p' + (3 - me)] ? T.on : T.lone, jv['p' + (3 - me)] ? 2200 : 5000);
      /* то же касание заодно разрешает воспроизведение звука партнёра */
      if (audio && audio.srcObject) playRemote();
    }).catch(e => { asking = false; micOn = false; toast(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? T.deny : T.err, 6000); sync(); });
  }
  /* долгое нажатие на 🎤: короткая сводка, почему не слышно */
  function diag() {
    if (!pc) { toast('нет соединения · j: ' + Object.keys(jv).join(',') + ' · я: ' + me + ' · mic: ' + (micOn ? 'on' : 'off'), 9000); return; }
    pc.getStats().then(st => {
      let inb = 0, outb = 0, pair = null; const c = {};
      st.forEach(x => { c[x.id] = x; if (x.type === 'inbound-rtp' && x.kind === 'audio') inb += x.bytesReceived || 0; if (x.type === 'outbound-rtp' && x.kind === 'audio') outb += x.bytesSent || 0; if (x.type === 'candidate-pair' && x.nominated && x.state === 'succeeded') pair = x; });
      const lc = pair && c[pair.localCandidateId], rc = pair && c[pair.remoteCandidateId];
      const tr = track ? track.readyState + (track.muted ? '/muted' : '') : 'нет';
      toast('соед: ' + pc.connectionState + ' · путь: ' + (lc ? lc.candidateType : '?') + '/' + (rc ? rc.candidateType : '?') + ' · принято: ' + inb + ' Б · отправлено: ' + outb + ' Б · мик: ' + tr + ' · звук: ' + (audio ? (audio.paused ? 'пауза' : 'идёт') + ' vol' + audio.volume + (audio.muted ? ' muted' : '') : 'нет'), 12000);
    }).catch(() => toast('диагностика недоступна', 4000));
  }
  function mount() {
    const hd = document.querySelector('header'); if (!hd || document.getElementById('vc-btn')) return;
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'vc-btn'; btn.className = 'chip vc-b'; btn.textContent = '🎤';
    const chb = document.getElementById('ch-btn'), fxb = document.getElementById('fx-btn');
    if (chb && chb.nextSibling) hd.insertBefore(btn, chb.nextSibling); else if (fxb) hd.insertBefore(btn, fxb); else hd.appendChild(btn);
    let lpT = 0, lp = false;
    const down = () => { lp = false; clearTimeout(lpT); lpT = setTimeout(() => { lp = true; diag(); }, 900); };
    const up = () => clearTimeout(lpT);
    btn.addEventListener('pointerdown', down); btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('pointerleave', up);
    btn.addEventListener('contextmenu', e => e.preventDefault());
    hd.classList.add('vc-hdr');
    btn.onclick = () => { if (lp) { lp = false; return; } setMic(!micOn); };
    ui();
  }

  function init() {
    if (!window.Profile || !Profile.ready || !window.firebase) return;
    Profile.ready.then(() => Profile.pubReady || null).then(() => {
      if (!Profile.room || Profile.pub || (Profile.me !== 1 && Profile.me !== 2)) return;
      me = Profile.me;
      root = firebase.database().ref('rooms/' + Profile.room + '/voice');
      let n = 0; const t = setInterval(() => { if (document.getElementById('ch-btn') || ++n > 25) { clearInterval(t); mount(); } }, 300);
      if (!SUP) return;
      const seen = {};
      root.child('sig').limitToLast(60).on('child_added', s => {
        const v = s.val() || {}; if (typeof v.d !== 'string' || typeof v.k !== 'string' || seen[s.key]) return; seen[s.key] = 1;
        inbox.push({ id: s.key, f: v.f, k: v.k, y: v.y, d: v.d }); if (inbox.length > 120) inbox.shift(); drain();
      });
      root.child('j').on('value', s => { jv = s.val() || {}; listening = true; sync(); drain(); }, () => {});
      window.addEventListener('pagehide', () => { try { if (pc) pc.close(); if (joined) root.child('j/p' + me).remove(); } catch (e) {} });
    }).catch(() => {});
  }
  /* как у chat.js: игра вызывает Profile.start уже после подключения скриптов, поэтому ждём конца разбора страницы */
  const go = () => setTimeout(init, 0);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
