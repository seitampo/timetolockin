// Код для телефона и экран, который его ждёт. Код читает или камера телефона, или кнопка «Сканировать QR» в приложении, или его набирают руками
import { LANG, t } from "../i18n.js";
import { qrcode } from "../../vendor/qrcode.js";
import { button, el, heading, icon, logo, show } from "../dom.js";

function qrPicture(text) {
  const qr = qrcode(0, "M"); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), canvas = el("canvas", { class: "qr", role: "img", "aria-label": t`QR-код для телефона`, width: (n + 8) * 8, height: (n + 8) * 8 }), ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = "#141a44";
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) ctx.fillRect((x + 4) * 8, (y + 4) * 8, 8, 8);
  return canvas;
}

// menu: true, если телефон откроет приложение и сам выберет занятие. false: занятие уже выбрали здесь, телефон только снимает.
// Телефон, на котором язык ещё не выбирали, откроется на том же языке. Буква h в конце ссылки говорит ему сразу загрузить модель кисти
export function codeFor(link, { menu = false, kind = "pose" } = {}) {
  const [address, code] = (menu ? link.appUrl : link.url).split("#");
  return [el("div", { class: "aimed" }, qrPicture(`${address}?screen=${LANG}#${code}${!menu && kind === "hand" ? "h" : ""}`)),
    el("p", { class: "byHand" }, t`Не читается? Открой на телефоне `, el("b", {}, address.replace("https://", "")), menu ? t`, нажми «Сканировать QR» и введи` : t` и введи`), el("p", { class: "digits" }, `${code.slice(0, 3)} ${code.slice(3)}`),
    link.local ? el("p", { class: "notice" }, t`Связь без интернета. Телефон и ноутбук должны быть в одной сети Wi-Fi. Телефон скажет, что сертификат неизвестен: нажми «Дополнительно», потом «Перейти на сайт».`) : ""];
}

// Экран ждёт занятие с телефона. Картинка здесь одна и неподвижная: телевизор может стоять так часами. onback: null, если возвращаться некуда
export function openCode(onback) {
  const place = el("div", { class: "code" }, el("p", { class: "lead", role: "status" }, t`Готовлю код…`));
  show("connect", null, el("div", { class: "scene" }), el("div", { class: "side wait" }, el("div", { class: "row spread" }, logo(), onback && button([icon("left"), t`Назад`], onback, "back")), heading(t`Наведи камеру телефона`), place), el("div", { id: "near", role: "status" }));
  return place;
}
// Слова рядом с героем: что делать дальше. on: телефон на связи
export function drawNear(node, on, onforget) {
  node.className = on ? "on" : "";
  node.replaceChildren(...(on ? [icon("done"), el("div", {}, el("p", {}, el("b", {}, t`Телефон подключён`), t`Выбери на нём упражнение и нажми «Начать»`), button(t`Отключить`, onforget, "link"))] : [icon("phone"), el("p", {}, t`Упражнение выбирают на телефоне. Игра откроется здесь.`)]));
}
