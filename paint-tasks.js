/* Холст: режим «С заданиями». Бот загадывает фигуру и по шагам говорит, что рисовать.
   У каждого свой лист (слева — у создателя комнаты, справа — у гостя), рисуете скрыто: второй не видит.
   Когда оба нажали «Готово», бот выдаёт следующий шаг. После 5-го шага листы открываются.
   Состояние: rooms/<комната>/task = { mode: 'free'|'tasks', fig, step, round, d: { 1: шаг, 2: шаг } } */
(function () {
  'use strict';
  var test = !!window.__tkRef;
  var room = (location.hash.match(/room=([\w-]+)/) || [])[1];
  if (!room || (!test && !(window.firebase && window.Profile && firebase.apps && firebase.apps.length))) return;

  var L = window.LANG === 'uk' || window.LANG === 'en' ? window.LANG : 'ru', LI = L === 'ru' ? 0 : L === 'uk' ? 1 : 2;
  var P = function (a) { return a[LI]; };
  var TX = {
    step: ['Шаг {n} из 5', 'Крок {n} з 5', 'Step {n} of 5'],
    bot: ['Задание от бота', 'Завдання від бота', 'Task from the bot'],
    ok: ['Готово, дальше', 'Готово, далі', 'Done, next'],
    wait: ['Ждём партнёра…', 'Чекаємо партнера…', 'Waiting for partner…'],
    saved: ['Ваш лист сохранён. Ждём партнёра.', 'Ваш аркуш збережено. Чекаємо партнера.', 'Your sheet is saved. Waiting for your partner.'],
    pDone: ['Партнёр уже закончил этот шаг.', 'Партнер уже закінчив цей крок.', 'Your partner has finished this step.'],
    yours: ['Ваш лист (партнёр его не видит)', 'Ваш аркуш (партнер його не бачить)', 'Your sheet (your partner can’t see it)'],
    theirs: ['Лист партнёра', 'Аркуш партнера', 'Partner’s sheet'],
    yoursF: ['Ваш рисунок', 'Ваш малюнок', 'Your drawing'],
    theirsF: ['Рисунок партнёра', 'Малюнок партнера', 'Partner’s drawing'],
    botSaid: ['Бот загадывал', 'Бот загадував', 'The bot had in mind'],
    final: ['Вы шли по одним шагам. Сравните, что получилось.', 'Ви йшли за однаковими кроками. Порівняйте, що вийшло.', 'You followed the same steps. Compare what you got.'],
    again: ['Сыграть ещё раз', 'Зіграти ще раз', 'Play again'],
    save: ['Скачать PNG', 'Завантажити PNG', 'Download PNG'],
    modeT: ['Как будем рисовать?', 'Як будемо малювати?', 'How shall we draw?'],
    free: ['Обычный', 'Звичайний', 'Normal'],
    freeD: ['Рисуйте вместе на одном листе. Всё, что рисует один, сразу видно второму.', 'Малюйте разом на одному аркуші. Усе, що малює один, одразу видно другому.', 'Draw together on one sheet. What one draws, the other sees right away.'],
    tasks: ['С заданиями', 'Із завданнями', 'With tasks'],
    tasksD: ['Бот загадывает фигуру и по шагам говорит, что рисовать. Вы не видите рисунок друг друга, пока не закончите.', 'Бот загадує фігуру і по кроках каже, що малювати. Ви не бачите малюнок одне одного, поки не закінчите.', 'The bot picks a figure and tells you step by step what to draw. You can’t see each other’s drawing until the end.'],
    waitMode: ['Партнёр выбирает режим…', 'Партнер обирає режим…', 'Your partner is choosing a mode…']
  };
  var t_ = function (k) { return P(TX[k]); };

  /* Фигуры: название и 5 шагов [заголовок, подробный текст] на ru / uk / en */
  var FIGS = [
    { n: ['Кот', 'Кіт', 'Cat'], s: [
      [['Голова', 'Голова', 'The head'], ['В середине листа нарисуйте большой круг шириной примерно в половину листа. Это голова. Ведите линию одним движением, пусть выйдет неровно. Больше пока ничего не добавляйте.', 'Посеред аркуша намалюйте велике коло завширшки приблизно в пів аркуша. Це голова. Ведіть лінію одним рухом, нехай вийде нерівно. Більше поки нічого не додавайте.', 'In the middle of the sheet draw a big circle about half as wide as the sheet. This is the head. Draw the line in one move, wobbly is fine. Don’t add anything else yet.']],
      [['Уши', 'Вуха', 'The ears'], ['На верхней части круга нарисуйте два треугольника, как два маленьких домика: один слева, другой справа. Нижние стороны треугольников должны уходить внутрь круга.', 'На верхній частині кола намалюйте два трикутники, як два маленькі будиночки: один ліворуч, другий праворуч. Нижні сторони трикутників мають заходити всередину кола.', 'On the top of the circle draw two triangles like two tiny houses: one on the left, one on the right. The bottom sides of the triangles should reach inside the circle.']],
      [['Глаза', 'Очі', 'The eyes'], ['Внутри круга, чуть выше его середины, поставьте два закрашенных овала или кружка. Расстояние между ними примерно равно ширине трёх глаз.', 'Всередині кола, трохи вище його середини, поставте два зафарбовані овали або кружечки. Відстань між ними приблизно дорівнює ширині трьох очей.', 'Inside the circle, a bit above its middle, put two filled ovals or dots. The gap between them should be about three eyes wide.']],
      [['Нос и рот', 'Ніс і рот', 'Nose and mouth'], ['Между глазами, чуть ниже них, нарисуйте маленький перевёрнутый треугольник: это нос. От его нижнего угла проведите короткую линию вниз, а от её конца в обе стороны по небольшой дуге, как улыбку.', 'Між очима, трохи нижче, намалюйте маленький перевернутий трикутник: це ніс. Від його нижнього кута проведіть коротку лінію вниз, а від її кінця в обидва боки по невеликій дузі, як усмішку.', 'Between the eyes, a little lower, draw a small upside-down triangle: the nose. From its bottom corner draw a short line down, and from its end a small curve to each side, like a smile.']],
      [['Усы и тельце', 'Вуса і тільце', 'Whiskers and body'], ['С каждой стороны от носа проведите по три тонкие линии: это усы. Под головой нарисуйте овал поменьше, это тельце, а справа от него длинный изогнутый хвост с закруглённым концом.', 'З кожного боку від носа проведіть по три тонкі лінії: це вуса. Під головою намалюйте менший овал, це тільце, а праворуч від нього довгий вигнутий хвіст із округлим кінцем.', 'On each side of the nose draw three thin lines: the whiskers. Under the head draw a smaller oval for the body, and to its right a long curved tail with a rounded end.']]
    ] },
    { n: ['Домик', 'Будиночок', 'House'], s: [
      [['Стены', 'Стіни', 'The walls'], ['В нижней половине листа нарисуйте прямоугольник шириной примерно в две трети листа и высотой в половину своей ширины. Это стены дома.', 'У нижній половині аркуша намалюйте прямокутник завширшки приблизно дві третини аркуша й заввишки пів своєї ширини. Це стіни будинку.', 'In the lower half of the sheet draw a rectangle about two thirds as wide as the sheet and half as tall as it is wide. These are the walls.']],
      [['Крыша', 'Дах', 'The roof'], ['Поставьте на стены большой треугольник. Его основание чуть шире стен, чтобы крыша выступала с обеих сторон, а вершина находилась ровно над серединой дома.', 'Поставте на стіни великий трикутник. Його основа трохи ширша за стіни, щоб дах виступав з обох боків, а вершина була рівно над серединою будинку.', 'Put a big triangle on top of the walls. Its base is a bit wider than the walls so the roof sticks out on both sides, and the tip is right above the middle of the house.']],
      [['Дверь', 'Двері', 'The door'], ['В самом низу, по центру стен, нарисуйте высокий узкий прямоугольник: это дверь. Он должен доходить до нижней линии дома. Справа на двери поставьте маленькую точку-ручку.', 'Унизу, по центру стін, намалюйте високий вузький прямокутник: це двері. Він має сягати нижньої лінії будинку. Праворуч на дверях поставте маленьку крапку-ручку.', 'At the very bottom, in the centre of the walls, draw a tall narrow rectangle: the door. It should reach the bottom line of the house. On its right side add a tiny dot for the handle.']],
      [['Окна', 'Вікна', 'The windows'], ['Слева и справа от двери нарисуйте по квадратному окну. В каждом окне проведите крест из двух линий, чтобы получились четыре стёклышка.', 'Ліворуч і праворуч від дверей намалюйте по квадратному вікну. У кожному вікні проведіть хрест із двох ліній, щоб вийшло чотири шибки.', 'To the left and right of the door draw a square window each. In each window draw a cross of two lines so there are four panes.']],
      [['Труба и солнце', 'Труба і сонце', 'Chimney and sun'], ['На правом скате крыши нарисуйте узкий прямоугольник: это труба. Над ней пустите волнистую линию дыма. В левом верхнем углу листа нарисуйте круг-солнце и вокруг него короткие лучи.', 'На правому схилі даху намалюйте вузький прямокутник: це димар. Над ним пустіть хвилясту лінію диму. У лівому верхньому куті аркуша намалюйте коло-сонце й навколо нього короткі промені.', 'On the right slope of the roof draw a narrow rectangle: the chimney. Above it draw a wavy line of smoke. In the top left corner of the sheet draw a circle for the sun with short rays around it.']]
    ] },
    { n: ['Рыбка', 'Рибка', 'Fish'], s: [
      [['Тело', 'Тіло', 'The body'], ['В середине листа нарисуйте большой горизонтальный овал, почти во всю ширину листа, но с отступом от краёв. Это тело рыбки.', 'Посеред аркуша намалюйте великий горизонтальний овал майже на всю ширину аркуша, але з відступом від країв. Це тіло рибки.', 'In the middle of the sheet draw a big horizontal oval, almost as wide as the sheet but with a margin from the edges. This is the fish’s body.']],
      [['Хвост', 'Хвіст', 'The tail'], ['К правому краю овала приставьте треугольник вершиной к телу, чтобы получился хвост, как раскрытый веер. Линии хвоста не должны заходить внутрь овала.', 'До правого краю овала приставте трикутник вершиною до тіла, щоб вийшов хвіст, як розкритий віяло. Лінії хвоста не повинні заходити всередину овала.', 'Attach a triangle to the right end of the oval with its tip towards the body, like an open fan. The tail lines shouldn’t go inside the oval.']],
      [['Глаз и жабры', 'Око і зябра', 'Eye and gills'], ['Ближе к левому краю тела нарисуйте круг-глаз и закрасьте в нём точку-зрачок. Правее глаза проведите изогнутую линию сверху вниз: это жабры.', 'Ближче до лівого краю тіла намалюйте коло-око й зафарбуйте в ньому крапку-зіницю. Праворуч від ока проведіть вигнуту лінію згори вниз: це зябра.', 'Near the left end of the body draw a circle for the eye and fill a dot in it for the pupil. To the right of the eye draw a curved line from top to bottom: the gills.']],
      [['Плавники', 'Плавці', 'The fins'], ['Сверху, на середине тела, нарисуйте большой треугольный плавник. Снизу, чуть правее середины, нарисуйте плавник поменьше. Они должны касаться овала.', 'Згори, посередині тіла, намалюйте великий трикутний плавець. Знизу, трохи правіше середини, намалюйте менший плавець. Вони мають торкатися овала.', 'On the top, in the middle of the body, draw a big triangular fin. On the bottom, a little right of the middle, draw a smaller fin. Both should touch the oval.']],
      [['Чешуя и пузыри', 'Луска і бульбашки', 'Scales and bubbles'], ['На теле нарисуйте три ряда маленьких дуг, как полумесяцы: это чешуя. Перед рыбкой, в левом верхнем углу листа, нарисуйте три пузыря: большой, средний и маленький.', 'На тілі намалюйте три ряди маленьких дуг, як півмісяці: це луска. Перед рибкою, у лівому верхньому куті аркуша, намалюйте три бульбашки: велику, середню й маленьку.', 'On the body draw three rows of small arcs like crescents: the scales. In front of the fish, in the top left corner of the sheet, draw three bubbles: big, medium and small.']]
    ] }
  ];

  var host = /host=1/.test(location.hash), me = host ? 1 : 2, other = 3 - me;
  var FW = 600, FH = 600, GAP = 80, fx = function (p) { return p === 1 ? 0 : FW + GAP; };
  var R = test ? window.__tkRef : firebase.database().ref('rooms/' + room + '/task');
  var active = false, revealed = false, lastRound = null, T = null, hasObjs = false;
  var body = document.body;

  /* ---- вид ---- */
  var css = document.createElement('style');
  css.textContent = 'body.tk,html:has(body.tk){background:#ECEEF6}body.tk #hide,body.tk #hbar,body.tk #empty,body.tk .zoom{display:none!important}body.tk.hiding::after{display:none}' +
    '.tkp{position:fixed;z-index:6;top:84px;left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 24px));padding:14px 16px 16px;background:#fff;border:1px solid var(--line);border-radius:18px;box-shadow:0 8px 28px -12px rgba(27,29,58,.3)}.tkp[hidden],.tkb[hidden],.tkm[hidden]{display:none}' +
    '.tkh{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px}.tkh b{font-weight:800;font-size:13px;color:var(--accent)}.tkd{display:flex;gap:5px}.tkd i{width:26px;height:6px;border-radius:3px;background:var(--line)}.tkd i.on{background:var(--accent)}.tkd i.cur{background:var(--coral)}' +
    '.tkl{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--coral)}.tkp h2{margin:2px 0 6px;font:600 20px/1.2 Unbounded,Manrope,sans-serif}.tkp p{font-size:15px;line-height:1.5}.tkn{margin-top:10px;padding:8px 12px;border-radius:12px;background:var(--soft);color:var(--accent);font-size:13px;font-weight:700}' +
    '.tkb{position:fixed;z-index:6;left:50%;bottom:24px;transform:translateX(-50%);display:flex;gap:10px;width:min(420px,calc(100vw - 24px))}.tkb button{flex:1;min-height:52px;padding:0 20px;border-radius:26px;background:var(--accent);color:#fff;font-weight:800;font-size:16px;box-shadow:0 10px 24px -10px rgba(59,63,216,.7)}.tkb button.alt{background:#fff;color:var(--accent);border:2px solid var(--accent);box-shadow:none}.tkb button:disabled{background:#B9BCE4;box-shadow:none;cursor:default}' +
    '.tkm{position:fixed;inset:0;z-index:9;display:grid;place-items:center;padding:16px;background:rgba(27,29,58,.5)}.tkm div.c{width:min(460px,100%);padding:22px;background:#fff;border-radius:24px;display:flex;flex-direction:column;gap:12px}.tkm h2{font:600 22px/1.2 Unbounded,Manrope,sans-serif}' +
    '.tkm button{display:block;width:100%;text-align:left;padding:16px;border:2px solid var(--line);border-radius:18px;background:#fff}.tkm button:hover{border-color:var(--accent)}.tkm button b{display:block;font-size:18px;margin-bottom:4px}.tkm button span{font-size:14px;color:var(--mute);line-height:1.4}.tkm p{font-weight:700;text-align:center;padding:12px 0}' +
    '@media(max-width:720px){.tkp{top:calc(58px + env(safe-area-inset-top,0px))}.tkp h2{font-size:18px}.tkp p{font-size:14px}.tkb{bottom:calc(76px + env(safe-area-inset-bottom,0px))}}';
  document.head.appendChild(css);
  var el = function (h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstChild; };
  var pnl = el('<div class="tkp" id="tkp" hidden><div class="tkh"><b id="tks"></b><span class="tkd" id="tkd"></span></div><div class="tkl" id="tkl"></div><h2 id="tkt"></h2><p id="tkx"></p><div class="tkn" id="tkn" hidden></div></div>');
  var bar = el('<div class="tkb" id="tkb" hidden></div>'), mod = el('<div class="tkm" id="tkm" hidden></div>');
  body.append(pnl, bar, mod);
  var q = function (id) { return document.getElementById(id); };

  /* ---- листы на холсте ---- */
  window.__tkDraw = function (c) {
    if (!active) return;
    var k = cam.k, fs = Math.max(24, 13 / k);
    for (var p = 1; p <= 2; p++) {
      var x = fx(p), mine = p === me, show = mine || revealed;
      if (!show) continue;
      c.save(); c.shadowColor = 'rgba(27,29,58,.18)'; c.shadowBlur = 24 / k; c.shadowOffsetY = 8 / k;
      c.fillStyle = show ? '#fff' : '#F7F8FD'; c.beginPath();
      c.roundRect ? c.roundRect(x, 0, FW, FH, 24) : c.rect(x, 0, FW, FH); c.fill(); c.restore();
      c.save(); c.lineWidth = 2 / k; c.strokeStyle = mine ? '#3B3FD8' : '#C9CDE6'; if (!show) c.setLineDash([10 / k, 8 / k]);
      c.beginPath(); c.roundRect ? c.roundRect(x, 0, FW, FH, 24) : c.rect(x, 0, FW, FH); c.stroke(); c.restore();
      c.save(); c.font = '700 ' + fs + 'px Manrope, system-ui, sans-serif'; c.textAlign = show ? 'left' : 'left'; c.textBaseline = 'bottom';
      c.fillStyle = mine ? '#3B3FD8' : '#6B7090';
      c.fillText(revealed ? t_(mine ? 'yoursF' : 'theirsF') : t_(mine ? 'yours' : 'theirs'), x + 4, -10 / k);
      c.restore();
    }
  };
  Object.defineProperty(window, '__tkLock', { get: function () { return active && !revealed; } });
  window.__tkBlock = function (p) { if (!active || revealed) return false; var x = fx(me); return p[0] < x || p[0] > x + FW || p[1] < 0 || p[1] > FH; };

  function fitView() {
    if (!active) return;
    var phone = innerWidth <= 720, top = (pnl.hidden ? 70 : pnl.getBoundingClientRect().bottom) + 12;
    var availH = innerHeight - top - (phone ? 150 : 100), availW = innerWidth - (phone ? 16 : 140), lp = phone ? 8 : 78;
    var w = revealed ? 2 * FW + GAP : FW, x0 = revealed ? 0 : fx(me);
    var k = Math.min(availW / (w + 40), availH / (FH + 70));
    cam.k = k; cam.x = lp + (availW - w * k) / 2 - x0 * k; cam.y = top + 28 + (availH - FH * k) / 2; render();
  }
  addEventListener('resize', function () { if (active) setTimeout(fitView, 60); });

  /* ---- шаги ---- */
  function dots(step) { var h = ''; for (var i = 1; i <= 5; i++) h += '<i class="' + (i < step ? 'on' : i === step ? 'cur' : '') + '"></i>'; q('tkd').innerHTML = h; }
  function setBar(html) { bar.innerHTML = html; bar.hidden = !html; }
  function showStep(t) {
    var s = FIGS[t.fig].s[t.step - 1], d = t.d || {}, done = d[me] >= t.step;
    pnl.hidden = false; q('tks').textContent = t_('step').replace('{n}', t.step); dots(t.step);
    q('tkl').textContent = t_('bot'); q('tkt').textContent = P(s[0]); q('tkx').textContent = P(s[1]);
    var n = q('tkn'); n.hidden = !(done || d[other] >= t.step); n.textContent = done ? t_('saved') : t_('pDone');
    setBar('<button id="tkok" type="button"' + (done ? ' disabled' : '') + '></button>');
    var b = q('tkok'); b.textContent = done ? t_('wait') : t_('ok');
    b.onclick = function () { b.disabled = true; b.textContent = t_('wait'); R.child('d/' + me).set(t.step); };
    setTimeout(fitView, 30);
  }
  function maybeAdvance(t) {
    var d = t.d || {}; if (!(d[1] >= t.step && d[2] >= t.step)) return;
    R.transaction(function (v) { if (!v || v.mode !== 'tasks' || v.step > 5) return; var e = v.d || {}; if (e[1] >= v.step && e[2] >= v.step) { v.step++; return v; } });
  }
  function newRound() { objs.length = 0; sel = null; cur = null; hist = [[]]; hi = 0; push(); render(); }
  function reveal(t) {
    revealed = true; hiding = false; document.body.classList.remove('hiding');
    var tm = Date.now(), n = 0; objs.forEach(function (o, i) { if (o.priv) { delete o.priv; o.ts = tm + i; n++; } });
    if (n) push();
    pnl.hidden = false; q('tks').textContent = ''; q('tkd').innerHTML = '';
    q('tkl').textContent = t_('botSaid'); q('tkt').textContent = P(FIGS[t.fig].n); q('tkx').textContent = t_('final'); q('tkn').hidden = true;
    setBar('<button id="tkag" type="button"></button><button id="tksv" class="alt" type="button"></button>');
    q('tkag').textContent = t_('again'); q('tksv').textContent = t_('save');
    q('tksv').onclick = function () { document.getElementById('save').click(); };
    q('tkag').onclick = function () {
      q('tkag').disabled = true;
      R.transaction(function (v) { if (!v || v.step <= 5) return; var f; do { f = Math.floor(Math.random() * FIGS.length); } while (FIGS.length > 1 && f === v.fig); return { mode: 'tasks', fig: f, step: 1, round: (v.round || 1) + 1 }; });
    };
    setTimeout(fitView, 30); render();
  }
  function apply(t) {
    T = t; mod.hidden = true;
    if (t.mode !== 'tasks') { active = false; body.classList.remove('tk'); pnl.hidden = true; setBar(''); return; }
    if (!active) { active = true; body.classList.add('tk'); }
    if (lastRound !== null && t.round !== lastRound) { revealed = false; newRound(); }
    lastRound = t.round;
    if (t.step <= 5) { revealed = false; hiding = true; showStep(t); maybeAdvance(t); }
    else reveal(t);
    render();
  }

  /* ---- выбор режима ---- */
  function chooser() {
    mod.hidden = false;
    mod.innerHTML = '<div class="c"><h2></h2><button type="button" id="tkf"><b></b><span></span></button><button type="button" id="tkw"><b></b><span></span></button></div>';
    mod.querySelector('h2').textContent = t_('modeT');
    var f = q('tkf'), w = q('tkw');
    f.firstChild.textContent = t_('free'); f.lastChild.textContent = t_('freeD');
    w.firstChild.textContent = t_('tasks'); w.lastChild.textContent = t_('tasksD');
    f.onclick = function () { R.set({ mode: 'free', round: 1 }); };
    w.onclick = function () { R.set({ mode: 'tasks', fig: Math.floor(Math.random() * FIGS.length), step: 1, round: 1 }); };
  }
  function waitMode() { mod.hidden = false; mod.innerHTML = '<div class="c"><p></p></div>'; mod.querySelector('p').textContent = t_('waitMode'); }

  var go = function () {
    var once = test ? Promise.resolve({ numChildren: function () { return 0; } }) : firebase.database().ref('rooms/' + room + '/objs').once('value');
    once.then(function (s) {
      hasObjs = s.numChildren() > 0;
      R.on('value', function (v) {
        var t = v.val();
        if (!t) { if (hasObjs) mod.hidden = true; else if (host) chooser(); else waitMode(); return; }
        apply(t);
      });
    }).catch(function () {});
  };
  (test ? Promise.resolve() : Profile.ready).then(go);
  window.__tk = { apply: apply };
})();
