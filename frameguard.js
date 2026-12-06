/* Защита от встраивания сайта в чужие страницы (кликджекинг). GitHub Pages не даёт ставить заголовки, поэтому проверяем в браузере.
   Разрешено: сам сайт (панель владельца встраивает свои страницы) и Telegram Web. Если браузер не сообщает, кто нас встроил (Firefox), ничего не трогаем. */
(function () {
  try {
    if (window.top === window.self) return;
    var ao = location.ancestorOrigins;
    if (!ao || !ao.length) return;
    var ok = /^https:\/\/(web\.telegram\.org|telegram\.org|t\.me|(www\.)?twosome\.games)$/;
    for (var i = 0; i < ao.length; i++) {
      if (!ok.test(ao[i])) {
        var s = document.createElement('style'); s.textContent = 'html{display:none!important}';
        document.documentElement.appendChild(s);
        try { window.stop(); } catch (e) {}
        return;
      }
    }
  } catch (e) {}
})();
