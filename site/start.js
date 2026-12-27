// Запускает приложение. Новый браузер берёт обычные файлы из js/, старый (чаще всего телевизор) собранную для него версию из old/.
// Этот файл должен понимать любой браузер, поэтому здесь только старый JavaScript: var, function и никаких стрелок.
(function () {
  var canvas = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype, css = window.CSS && CSS.supports;
  var modules = "noModule" in document.createElement("script");
  var fresh = modules && canvas && canvas.roundRect && window.structuredClone && [].findLast && Object.hasOwn && css && CSS.supports("translate", "0");
  var able = modules && css && CSS.supports("display", "grid") && CSS.supports("color", "var(--a)") && window.Promise && window.WebSocket && window.fetch && window.crypto && window.URLSearchParams && window.Map;
  var started = false;

  // Понятные слова вместо пустого экрана
  function sorry() {
    if (started) return;
    started = true;
    var russian = /ru/i.test(navigator.language || ""), box = document.createElement("div"), lines = russian
      ? ["Браузер здесь слишком старый для Movemo", "Обнови браузер или сам телевизор в его настройках. Ещё можно открыть сайт на ноутбуке и подключить его к телевизору кабелем HDMI. Заниматься можно и с одним телефоном, без большого экрана."]
      : ["This browser is too old for Movemo", "Update the browser, or the TV itself in its settings. You can also open the site on a laptop and connect it to the TV with an HDMI cable. Or train with just a phone, without a big screen."];
    box.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99;padding:12% 10%;background:#141a44;color:#fff;font:28px/1.4 'Golos Text',sans-serif";
    for (var i = 0; i < lines.length; i += 1) { var line = document.createElement(i ? "p" : "h1"); line.appendChild(document.createTextNode(lines[i])); line.style.margin = "0 0 .6em"; box.appendChild(line); }
    document.body.appendChild(box);
  }
  window.movemoStarted = function () { started = true; };                 // это вызывает main.js или tv.js, когда первый экран уже нарисован

  function add(tag, about) { var node = document.createElement(tag); for (var key in about) node[key] = about[key]; document.body.appendChild(node); return node; }
  if (fresh) { add("script", { type: "module", src: "js/app.js" }); return; }
  if (!able) { sorry(); return; }
  var styles = document.querySelectorAll('link[href^="css/"]');             // шрифты и оформление у старой сборки в одном файле
  for (var j = styles.length - 1; j > 0; j -= 1) styles[j].parentNode.removeChild(styles[j]);
  if (styles.length) styles[0].href = "old/app.css";
  window.onerror = function () { sorry(); };                               // после запуска ошибка в одном кадре уже ничего не закрывает
  add("script", { type: "module", src: "old/app.js", onerror: sorry });
})();
