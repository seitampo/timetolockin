// Большой экран, как его видит телефон: первая встреча, кнопка на главной и страница связи
import { t } from "../i18n.js";
import { CONFIG } from "../config.js";
import { Pair } from "../pair.js";
import { button, el, go, heading, icon, languageChoice, logo, page, panel, show } from "../dom.js";
import { heroScene } from "./hero.js";

const address = () => el("b", {}, CONFIG.site.replace("https://", "").replace(/\/$/, ""));

// Самый первый вход на телефоне: сразу зовём отсканировать код, но без экрана тоже можно
export function openMeet() {
  show("connect", null, heroScene("call"), el("div", { class: "above" }, logo()), el("div", { class: "side meet" }, heading(t`Подключи большой экран`),
    el("p", { class: "lead" }, t`Открой `, address(), t` на телевизоре или ноутбуке и отсканируй код. Дальше телефон будет находить экран сам.`),
    button([icon("qr"), t`Сканировать QR`], () => go.scan({ oncode: (code) => { Pair.connect({ code }); go.welcome(); }, onalone: go.welcome, onclose: openMeet }), "primary"),
    button([icon("phone"), t`Пока без экрана`], go.welcome, "line"), el("div", { class: "extra" }, languageChoice())));
}

// Кнопка на главной. Меняется сама, когда экран нашёлся или пропал (main.js)
export function pairButton() {
  const [look, text, press] = { none: ["qr", t`Сканировать QR с экрана`, () => go.scan()], seek: ["qr", t`Ищу большой экран`, openPair], on: ["done", t`Экран подключён`, openPair],
    lost: ["qr", t`Экран не найден. Сканировать QR`, () => go.scan()], busy: ["phone", t`На экране занимается другой человек`, openPair], away: ["phone", t`Отключён от экрана. Вернуть`, () => Pair.again()] }[Pair.state];
  return button([icon(look), text], press, `line${Pair.on ? " linked" : ""}`, { id: "pair" });
}

function openPair() {
  page(t`Большой экран`, { back: go.home }, panel(el("p", { class: "lead" }, t`На экране то же меню, что здесь. Выбирать можно и пультом, и с телефона, а сохраняется всё на телефоне.`),
    el("p", { class: "small" }, t`Экран показывает твоё имя, программу и дни занятий. Ответов про боль на нём нет.`),
    el("div", { class: "row" }, button([icon("qr"), t`Подключить другой экран`], () => go.scan()), button(t`Отключить этот экран`, () => { Pair.forget(); go.home(); }))));
}
