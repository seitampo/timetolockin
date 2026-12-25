// Помощники для экранов: создать элемент, кнопку, переключатель, открыть страницу.
// Имена людей вставляем только как текст (el делает это сам), поэтому имя не может сломать страницу.
import { LANG, OTHER, switchLanguage, t } from "./i18n.js";
import { Store } from "./storage.js";

export const $ = (id) => document.getElementById(id);

// el("button", { class: "primary", onclick: f }, "Начать") создаёт элемент со всеми свойствами и детьми
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "class") node.className = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
// Значки меню нарисованы линиями в квадрате 24 на 24
const ICONS = { home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", progress: "M4 20V10M12 20V4M20 20v-7", program: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01", people: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6", done: "M5 13l4.5 4.5L19 7", more: "M6 9l6 6 6-6" };
export function icon(name, label = null) {
  const make = (tag, props) => { const node = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); return node; };
  const picture = make("svg", { viewBox: "0 0 24 24", class: "icon", ...(label ? { role: "img", "aria-label": label } : { "aria-hidden": "true" }) });
  picture.append(make("path", { d: ICONS[name] })); return picture;
}
export const button = (text, onclick, kind = "", props = {}) => el("button", { type: "button", class: kind, onclick, ...props }, text);

// 1 повтор, 2 повтора, 5 повторов. В английском форм две: 1 rep, 2 reps
export function plural(n, one, few, many) {
  if (LANG === "en") return `${n} ${n === 1 ? one : few}`;
  const a = n % 10, b = n % 100;
  return `${n} ${a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many}`;
}

// Кнопки-переключатели, где выбран один вариант
export function choice(label, options, value, onpick) {
  const box = el("div", { class: "choice", role: "group", "aria-label": label });
  const draw = (now) => box.replaceChildren(...options.map(([key, text]) => button(text, () => { draw(key); onpick(key); box.querySelector('[aria-pressed="true"]')?.focus(); }, "", { "aria-pressed": String(key === now) })));
  draw(value);
  return box;
}

// Куда можно перейти. Сами экраны записывает сюда main.js, поэтому файлы экранов не зависят друг от друга
export const go = {};

// Показывает экран. nav: какой пункт меню подчеркнуть, или null, если меню мешает (например, во время занятия)
export function show(screen, nav, ...children) {
  document.body.dataset.screen = screen; $("play").hidden = screen !== "play"; $("page").hidden = screen === "play";
  const item = (key, text) => button([icon(key), el("span", {}, text)], go[key], "", nav === key ? { "aria-current": "page" } : {});
  $("top").replaceChildren(...(nav === null || !Store.player ? [] : [button("Movemo", go.home, "brand"), el("nav", { "aria-label": t`Разделы` }, item("home", t`Сегодня`), item("progress", t`Прогресс`), item("program", t`Программа`), item("people", Store.player.name)), languageButton()].filter(Boolean)));
  $("page").replaceChildren(...children.filter(Boolean));
  if (screen !== "play") { window.scrollTo(0, 0); $("page").querySelector("h1")?.focus({ preventScroll: true }); }
}
// Страница, открытая как blob (так делают некоторые окна просмотра), не может открыться заново с другим адресом: там кнопки нет
export const languageButton = () => location.protocol === "blob:" ? null : button(OTHER.name, switchLanguage, "link language", { lang: OTHER.lang });
export const panel = (...children) => el("section", { class: "panel" }, ...children);
export const heading = (text) => el("h1", { tabindex: "-1" }, text);
// Обычная страница с заголовком и, если нужно, кнопкой «Назад»
export function page(title, { nav = null, back = null } = {}, ...children) {
  show("page", nav, el("div", { class: "sheet" }, el("header", {}, back && el("div", {}, button(t`Назад`, back, "link")), heading(title)), ...children));
}

export function saveFile(name, text, type) {
  const link = el("a", { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

// Страница открыта внутри окна просмотра файлов: там нет камеры и дневник не сохраняется
export const EMBEDDED = window.self !== window.top;
export function storageNotice() {
  if (EMBEDDED) return el("p", { class: "notice" }, t`Это окно просмотра. Камера здесь не включится, и дневник может не сохраниться. Скачай файл и открой его двойным щелчком в Chrome.`);
  return Store.broken ? el("p", { class: "notice" }, t`Браузер не даёт сохранять дневник. Заниматься можно, но после закрытия вкладки всё забудется.`) : null;
}
