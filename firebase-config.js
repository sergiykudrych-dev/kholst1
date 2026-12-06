// Настройки Firebase для проекта kholst-1f465
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBCmWiGXM0DoryqSfLDYYW5Ou8rgTKUY3s",
  authDomain: "kholst-1f465.firebaseapp.com",
  databaseURL: "https://kholst-1f465-default-rtdb.firebaseio.com",
  projectId: "kholst-1f465",
  storageBucket: "kholst-1f465.firebasestorage.app",
  messagingSenderId: "804326345109",
  measurementId: "G-1FT0VMKQPK",   // для статистики: Firebase → Project settings → Integrations → Google Analytics, формат G-XXXXXXXXXX
  appId: "1:804326345109:web:89cbb90a38e2fae1c28e9c"
};

// Ключ для уведомлений: Firebase → Настройки проекта → Cloud Messaging → Web Push certificates → Generate key pair.
// Вставьте сюда «Key pair» (это публичный ключ, он не секретный). Пока пусто — блок уведомлений скрыт.
window.PUSH_VAPID_KEY = 'BOosaja1j7i455dy9BvThNUjdfDIS5ppt54zxxhg0jOu3wJT8KafxA08458hM5P8V-aYHiSB4qjXU49Ki5MJcIc';
// Адрес Cloudflare Worker для отправки уведомлений (этап 2). Пока пусто — уведомления друзьям не отправляются.
window.PUSH_URL = 'https://twosome-push.sergiykudrych2001.workers.dev/';
// Вход через Telegram (Worker бота). Нужны секреты FB_CLIENT_EMAIL и FB_PRIVATE_KEY в настройках Worker.
window.TG_AUTH_URL = 'https://twosome-bot.sergiykudrych2001.workers.dev/auth';
// Реклама бота-партнёра Sketch Heart (рисунок «Love is…» по фото). Пусто — реклама не показывается.
window.PARTNER_BOT = 'LoveIsPhoto_bot';

// App Check (защита базы от скриптов, которые массово создают анонимные аккаунты).
// Как включить: Firebase → App Check → зарегистрировать веб-приложение с reCAPTCHA v3, публичный «site key» вставить сюда.
// Пока пусто — ничего не подключается и сайт работает как раньше.
window.APPCHECK_SITE_KEY = '6LczM0AuAAAAAEB5S0mhSYFO_D5fXB6s6DKyviaM';   // публичный ключ reCAPTCHA Enterprise (не секретный)
(function () {
  try {
    var k = window.APPCHECK_SITE_KEY;
    if (!k || !window.firebase || !firebase.initializeApp) return;
    document.write('<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check-compat.js"><\/script>');
    var init = firebase.initializeApp;
    firebase.initializeApp = function () {
      var app = init.apply(this, arguments);
      try { if (firebase.appCheck) firebase.appCheck(app).activate(firebase.appCheck.ReCaptchaEnterpriseProvider ? new firebase.appCheck.ReCaptchaEnterpriseProvider(k) : k, true); } catch (e) {}
      return app;
    };
  } catch (e) {}
})();
