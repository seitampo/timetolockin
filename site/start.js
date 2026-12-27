// Запускает приложение. Новый браузер берёт обычные файлы из js/, старый (чаще всего телевизор) собранную для него версию из old/.
// Этот файл должен понимать любой браузер, поэтому здесь только старый JavaScript: var, function и никаких стрелок.
(function () {
  var canvas = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype, css = window.CSS && CSS.supports;
  var modules = "noModule" in document.createElement("script");
  var fresh = modules && canvas && canvas.roundRect && window.structuredClone && [].findLast && Object.hasOwn && css && CSS.supports("translate", "0");
  var able = css && CSS.supports("display", "grid") && CSS.supports("color", "var(--a)") && window.Promise && window.WebSocket && window.fetch && window.crypto && window.URLSearchParams && window.Map;
  var started = false;

  // Понятные слова вместо пустого экрана. Внизу мелко браузер, why: причина. Она мелко внизу, чтобы попала на фото, а рядом кнопка «Открыть ещё раз»
  function say(lines, why) {
    started = true;
    var box = document.createElement("div"), put = function (tag, text) { var line = document.createElement(tag); line.appendChild(document.createTextNode(text)); line.style.margin = "0 0 .6em"; box.appendChild(line); return line; };
    box.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99;padding:10%;background:#141a44;color:#fff;font:28px/1.4 'Golos Text',sans-serif";
    put("h1", lines[0]); put("p", lines[1]);
    if (lines[2]) {
      var again = put("button", lines[2]); again.style.cssText = "padding:.6em 1.2em;background:#c8f31d;color:#141a44;font:inherit;font-weight:700;border:0"; again.onclick = function () { again.disabled = true; refresh(); };
    }
    put("p", (why ? why + " · " : "") + navigator.userAgent).style.cssText = "margin:1.5em 0 0;font-size:.6em;opacity:.7;word-break:break-word";
    document.body.appendChild(box);
    if (again) again.focus();
  }
  var russian = /ru/i.test(navigator.language || "");
  function sorry() {
    say(russian
      ? ["Браузер здесь слишком старый для Movemo", "Обнови браузер или сам телевизор в его настройках. Ещё можно открыть сайт на ноутбуке и подключить его к телевизору кабелем HDMI. Заниматься можно и с одним телефоном, без большого экрана."]
      : ["This browser is too old for Movemo", "Update the browser, or the TV itself in its settings. You can also open the site on a laptop and connect it to the TV with an HDMI cable. Or train with just a phone, without a big screen."]);
  }

  // Браузер помнит файлы с прошлого раза. После обновления сайта старые могут смешаться с новыми, и тогда приложение не запустится.
  // Поэтому один раз сами скачиваем всё заново и открываем страницу ещё раз. Не помогло: говорим, что случилось.
  // Chrome 63 не знает cache: "reload", ему то же самое говорит заголовок
  function refresh() {
    var files = [location.href.split("#")[0], "start.js"].concat(fresh ? "js/app.js" : ["old/app.js", "old/app.css"]), list = performance.getEntriesByType("resource"), left, reload = function () { location.reload(); };
    for (var i = 0; i < list.length; i += 1) if (list[i].name.indexOf(location.origin) === 0 && /\.(js|css)(\?|$)/.test(list[i].name)) files.push(list[i].name);
    left = files.length; setTimeout(reload, 10000);
    files.forEach(function (name) { var done = function () { left -= 1; if (!left) reload(); }; fetch(name, { cache: "reload", headers: { "Cache-Control": "no-cache" } }).then(function (answer) { return answer.text(); }).then(done, done); });
  }
  var waiting = false;
  function failed(why) {
    if (started || waiting) return;
    waiting = true; why = String((why && why.message) || why);
    setTimeout(function () {                                                // ошибка могла быть неопасной: ждём, вдруг первый экран всё-таки появится
      if (started) return;
      var first = false; try { first = !sessionStorage.getItem("movemo-again"); sessionStorage.setItem("movemo-again", "1"); } catch (error) { /* память браузера закрыта: сразу говорим словами */ }
      if (first) return refresh();
      say(russian
        ? ["Movemo не открылся", "Проверь интернет и попробуй ещё раз. Если не поможет, выключи телевизор из розетки на минуту.", "Открыть ещё раз"]
        : ["Movemo did not open", "Check the internet and try again. If it does not help, unplug the TV for a minute.", "Open again"], why);
    }, 2000);
  }
  // Это вызывает main.js или tv.js, когда первый экран уже нарисован
  window.movemoStarted = function () { started = true; window.onerror = null; try { sessionStorage.removeItem("movemo-again"); } catch (error) { /* память браузера закрыта */ } };
  window.onerror = failed;

  function add(tag, about) { var node = document.createElement(tag); for (var key in about) node[key] = about[key]; document.body.appendChild(node); return node; }
  if (fresh) { add("script", { type: "module", src: "js/app.js", onerror: function () { failed("js/app.js"); } }); return; }
  if (!able) { sorry(); return; }
  var styles = document.querySelectorAll('link[href^="css/"]');             // шрифты и оформление у старой сборки в одном файле
  for (var j = styles.length - 1; j > 0; j -= 1) styles[j].parentNode.removeChild(styles[j]);
  if (styles.length) styles[0].href = "old/app.css";
  add("script", { src: "old/app.js", onerror: function () { failed("old/app.js"); } });
})();
