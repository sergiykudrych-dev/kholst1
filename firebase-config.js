window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBCmWiGXM0DoryqSfLDYYW5Ou8rgTKUY3s",
  authDomain: "kholst-1f465.firebaseapp.com",
  databaseURL: "https://kholst-1f465-default-rtdb.firebaseio.com",
  projectId: "kholst-1f465",
  storageBucket: "kholst-1f465.firebasestorage.app",
  messagingSenderId: "804326345109",
  measurementId: "G-1FT0VMKQPK",
  appId: "1:804326345109:web:89cbb90a38e2fae1c28e9c"
};
window.PUSH_VAPID_KEY = 'BOosaja1j7i455dy9BvThNUjdfDIS5ppt54zxxhg0jOu3wJT8KafxA08458hM5P8V-aYHiSB4qjXU49Ki5MJcIc';
window.PUSH_URL = 'https://twosome-push.sergiykudrych2001.workers.dev/';
window.TG_AUTH_URL = 'https://twosome-bot.sergiykudrych2001.workers.dev/auth';
window.PARTNER_BOT = 'LoveIsPhoto_bot';
window.APPCHECK_SITE_KEY = '6LczM0AuAAAAAEB5S0mhSYFO_D5fXB6s6DKyviaM';
(function () {
  try {
    var k = window.APPCHECK_SITE_KEY;
    if (window.APPCHECK_LAZY) return;   /* панель включает App Check сама, после входа */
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
