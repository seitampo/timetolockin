// Экран с QR-кодом. Код читает или камера телефона, или кнопка «Сканировать QR» в приложении, или его набирают руками
import { LANG, t } from "../i18n.js";
import { qrcode } from "../../vendor/qrcode.js";
import { button, el, heading, icon, logo, show } from "../dom.js";
import { heroScene } from "./hero.js";

function qrPicture(text) {
  const qr = qrcode(0, "M"); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), canvas = el("canvas", { class: "qr", role: "img", "aria-label": t`QR-код для телефона`, width: (n + 8) * 8, height: (n + 8) * 8 }), ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = "#141a44";
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) ctx.fillRect((x + 4) * 8, (y + 4) * 8, 8, 8);
  return canvas;
}

// menu: true, если телефон откроет меню и сам выберет занятие. known: знакомый телефон подключится и без кода. false: занятие уже выбрали здесь, телефон только снимает.
// Возвращает функцию, которую надо вызвать, когда готов адрес link.url
export function openConnect(link, onback, { menu = false, known = false, kind = "pose" } = {}) {
  const place = el("div", { class: "code" }, el("p", { class: "lead", role: "status" }, t`Готовлю код…`));
  show("connect", null, heroScene("call"), el("div", { class: "side" }, el("div", { class: "row spread" }, logo(), button([icon("left"), t`Назад`], onback, "back")), heading(t`Наведи камеру телефона`), place,
    el("p", { class: "small" }, known ? t`Телефон, который здесь уже подключали, найдёт экран сам: открой на нём Movemo.` : menu ? t`После этого здесь появится твоё меню. Выбирать можно и тут, и на телефоне.` : kind === "hand" ? t`Потом поставь телефон в полуметре от себя, чтобы он видел ладонь.` : t`Потом поставь телефон в двух-трёх шагах от себя, чтобы он видел тебя целиком.`)));
  return () => {                                       // телефон, на котором язык ещё не выбирали, откроется на том же языке. Буква h в конце ссылки говорит ему сразу загрузить модель кисти
    const [address, code] = (menu ? link.appUrl : link.url).split("#");
    place.replaceChildren(qrPicture(`${address}?screen=${LANG}#${code}${!menu && kind === "hand" ? "h" : ""}`),
      el("p", {}, t`Не читается? Открой на телефоне `, el("b", {}, address.replace("https://", "")), menu ? t`, нажми «Сканировать QR» и введи` : t` и введи`), el("p", { class: "digits" }, `${code.slice(0, 3)} ${code.slice(3)}`),
      link.local ? el("p", { class: "notice" }, t`Связь без интернета. Телефон и ноутбук должны быть в одной сети Wi-Fi. Телефон скажет, что сертификат неизвестен: нажми «Дополнительно», потом «Перейти на сайт».`) : "");
  };
}
