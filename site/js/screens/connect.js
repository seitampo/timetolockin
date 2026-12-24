// Экран «Подключи телефон»: QR-код и адрес с кодом на случай, если QR не читается
import { qrcode } from "../../vendor/qrcode.js";
import { button, el, go, heading, show } from "../dom.js";

function qrPicture(text) {
  const qr = qrcode(0, "M"); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), canvas = el("canvas", { class: "qr", role: "img", "aria-label": "QR-код для телефона", width: (n + 8) * 8, height: (n + 8) * 8 }), ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = "#111736";
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) ctx.fillRect((x + 4) * 8, (y + 4) * 8, 8, 8);
  return canvas;
}

export function openConnect(link, onback, kind) {
  const place = el("div", { class: "picture" }, el("p", { class: "lead" }, "Готовлю код…"));
  show("page", null, el("div", { class: "split connect raise" },
    el("div", { class: "words" }, button("Назад", onback, "link"), heading("Подключи телефон"),
      el("ol", { class: "steps" }, el("li", {}, "Наведи камеру телефона на код и открой ссылку."), el("li", {}, "Нажми на телефоне «Включить камеру»."), el("li", {}, kind === "hand" ? "Поставь телефон в полуметре от себя, чтобы он видел ладонь." : "Поставь телефон в двух-трёх шагах от себя, чтобы он видел тебя целиком.")),
      el("p", { class: "small" }, "Видео остаётся на телефоне. Сюда приходят только точки."), el("div", { id: "manual" })), place));
  return () => {                                                                // вызвать, когда link.url готов. Буква h в конце ссылки: телефон сразу загрузит модель кисти
    const [address, code] = link.url.split("#");
    place.replaceChildren(qrPicture(link.url + (kind === "hand" ? "h" : "")));
    document.getElementById("manual").replaceChildren(
      el("p", {}, "Код не читается? Открой на телефоне ", el("b", {}, address.replace("https://", "")), " и набери ", el("b", { class: "code" }, code)),
      link.local ? el("p", { class: "notice" }, "Связь без интернета. Телефон и ноутбук должны быть в одной сети Wi-Fi. Телефон скажет, что сертификат неизвестен: нажми «Дополнительно», потом «Перейти на сайт».") : "");
  };
}
