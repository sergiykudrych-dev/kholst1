/* App Check для главной: подключается из boot.js после Firebase (на остальных страницах то же делает firebase-config.js). */
(function () {
  try {
    var k = window.APPCHECK_SITE_KEY;
    if (!k || !window.firebase || !firebase.initializeApp || firebase.__khAC) return;
    firebase.__khAC = 1;
    var init = firebase.initializeApp;
    firebase.initializeApp = function () {
      var app = init.apply(this, arguments);
      try { if (firebase.appCheck) firebase.appCheck(app).activate(firebase.appCheck.ReCaptchaEnterpriseProvider ? new firebase.appCheck.ReCaptchaEnterpriseProvider(k) : k, true); } catch (e) {}
      return app;
    };
  } catch (e) {}
})();
