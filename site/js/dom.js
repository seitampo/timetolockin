// Помощники для экранов: создать элемент, кнопку, переключатель, открыть страницу.
// Имена людей вставляем только как текст (el делает это сам), поэтому имя не может сломать страницу.
import { LANG, LANGUAGES, switchLanguage, t } from "./i18n.js";
import { Store } from "./storage.js";
import { EXERCISES } from "./exercises.js";
import { movePicture } from "./moves.js";

// Телефон в руке. На нём снизу меню, а большим экраном он не бывает
export const HANDHELD = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
// Телевизор: управлять с пульта неудобно, поэтому сразу показываем код для телефона
export const TV = /SMART-?TV|Tizen(?!.*Mobile)|Web0S|WebOS|NetCast|BRAVIA|AFT[A-Z]|Google ?TV|Android ?TV|HbbTV|VIDAA|CrKey/i.test(navigator.userAgent);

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
  node.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
// Значки в квадрате 24 на 24. Каждый это список линий; "+" в начале значит закрасить целиком, а не обвести
const ICONS = {
  home: ["M3 11 12 3l9 8v10h-6v-7H9v7H3z"], program: ["M2 6l2.4 2.4L8 4M11 6.4h11M2 13l2.4 2.4L8 11M11 13.4h11M2 20l2.4 2.4L8 18M11 20.4h11"], progress: ["M3.5 21 7 14M10 21l5.5-11M16.5 21 23 8"],
  settings: ["M2 7h11M19 7h3M2 17h3M11 17h11", "M13 3.5h5v7h-5zM5 13.5h5v7H5z"], qr: ["M2 8V2h6M16 2h6v6M22 16v6h-6M8 22H2v-6", "M6.5 6.5h4v4h-4zM13.5 6.5h4v4h-4zM6.5 13.5h4v4h-4z", "+M13 13h2.5v2.5H13zM15.5 15.5H18V18h-2.5z"],
  hanger: ["M9 6.5V3h6v3.5l-3 2v2", "M12 10.5 2 17v3.5h20V17z"],
  play: ["+M5 2.5 21 12 5 21.5z"], pause: ["+M5 3h5v18H5zM14 3h5v18h-5z"], stop: ["+M4 4h16v16H4z"], left: ["M16 3 7 12l9 9"], right: ["M8 3l9 9-9 9"], done: ["M3.5 12.5 9.5 18 21 5.5"], close: ["M4 4l16 16M20 4 4 20"],
  sound: ["M2 9v6h5l6 5V4L7 9z", "M17 8l1.5 4-1.5 4M20.5 5l2 7-2 7"], mute: ["M2 9v6h5l6 5V4L7 9z", "M16 9l6 6M22 9l-6 6"], phone: ["M6 2h12v20H6zM10 18.5h4"], flip: ["M3 10V6h15M14 2l4 4-4 4M21 14v4H6M10 22l-4-4 4-4"],
};
export function icon(name, label = null) {
  const make = (tag, props) => { const node = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [key, value] of Object.entries(props)) node.setAttribute(key, value); return node; };
  const picture = make("svg", { viewBox: "0 0 24 24", class: `icon ${name}`, ...(label ? { role: "img", "aria-label": label } : { "aria-hidden": "true" }) });
  picture.append(...ICONS[name].map((d) => make("path", d[0] === "+" ? { d: d.slice(1), class: "solid" } : { d }))); return picture;
}
// Режим выбирает человек. Игровой: герой, мини-игры, гардероб. Серьёзный: те же упражнения и тот же тренер, но спокойный вид и без игр.
// Look.now ставят, когда вид зависит не от этого человека: режим ещё выбирают или занятие пришло с телефона
export const Look = { now: null };
export const serious = () => (Look.now ?? Store.player?.mode) === "serious";
export const view = () => (serious() ? "show" : "game");
// Упражнение на картинке: в игровом режиме его показывает герой, в серьёзном человек
export function picture(exercise) {
  return el("div", { class: `pic ${exercise}`, "aria-hidden": "true" }, serious() ? movePicture(exercise) : null);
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

// Гардероб нужен там, где есть герой. Вещи лежат отдельными картинками, поэтому в версии одним файлом его нет
export const wardrobe = () => !window.PoseAssets && !serious();

// Показывает экран. screen: имя, от которого зависит расположение. nav: какой пункт меню подчеркнуть, или null, если меню мешает (например, во время занятия)
export function show(screen, nav, ...children) {
  document.body.dataset.screen = screen; document.body.dataset.mode = serious() ? "serious" : "game"; $("play").hidden = screen !== "play"; $("page").hidden = screen === "play";
  const item = (key, text, look = key) => button([icon(look), el("span", {}, text)], () => go[key](), "", nav === key ? { "aria-current": "page" } : {});
  $("top").replaceChildren(...(nav === null || !Store.player ? [] : [button(["Movemo", el("i")], go.home, "brand"), button(icon("settings"), go.settings, "gear", { "aria-label": t`Настройки` }),
    el("nav", { "aria-label": t`Разделы` }, item("home", t`Сегодня`), item("program", t`Программа`), wardrobe() ? item("wardrobe", t`Гардероб`, "hanger") : null, item("progress", t`Прогресс`))]));
  $("page").replaceChildren(...children.filter(Boolean));
  if (screen !== "play") { window.scrollTo(0, 0); $("page").querySelector("h1")?.focus({ preventScroll: true }); }
}
// Страница, открытая как blob (так делают некоторые окна просмотра), не может открыться заново с другим адресом: там выбора нет
export const languageChoice = () => location.protocol === "blob:" ? null : choice(t`Язык`, LANGUAGES, LANG, switchLanguage);
export const panel = (...children) => el("section", { class: "panel" }, ...children);
// Знак Movemo на экранах без меню
export const logo = () => el("p", { class: "brand" }, "Movemo", el("i"));
export const heading = (text) => el("h1", { tabindex: "-1" }, text);
// Обычная страница с заголовком и, если нужно, кнопкой «Назад»
export function page(title, { nav = null, back = null } = {}, ...children) {
  show("page", nav, el("div", { class: "sheet" }, el("header", {}, back && button([icon("left"), t`Назад`], back, "back"), heading(title)), ...children));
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
