// Язык приложения. Все тексты в коде русские, английские лежат в словаре en.js: русская фраза -> английская.
//
//   t`Начать`                 вернёт "Начать" или "Start"
//   t`Ещё ${5} раз`           ищет в словаре "Ещё {0} раз" и вставляет число на место {0}
//   words({ name: "Кулак" })  переводит все строки внутри объекта, так сделаны описания упражнений
//
// Главный язык английский. Тем, кто занимался до этого и язык не выбирал, остаётся русский.
// Если занятие пришло с телефона, большой экран переходит на язык телефона: speak(). Поэтому всё, что переведено заранее, помнит русский текст.
// Нет фразы в словаре: останется русская. Тест tests/i18n.test.js следит, чтобы таких не было.
import { EN } from "./en.js";

const KEY = "vzlet-lang", LANGS = ["ru", "en"];

// Язык берём из адреса (?lang=ru), иначе тот, что был в прошлый раз, иначе английский
function pick() {
  if (typeof document === "undefined") return "ru";                    // тесты идут без браузера
  const only = document.documentElement.dataset.only;                   // страница есть только на одном языке: съёмка, проба игр
  if (only) return only;
  const query = new URLSearchParams(location.search), asked = query.get("lang"), screen = query.get("screen");     // screen: язык экрана, с которого прочитали QR-код. Он нужен, только если свой язык ещё не выбран
  try {
    const saved = localStorage.getItem(KEY), before = JSON.parse(localStorage.getItem("vzlet-app-1"))?.players?.length;
    const lang = LANGS.includes(asked) ? asked : LANGS.includes(saved) ? saved : LANGS.includes(screen) ? screen : before ? "ru" : "en";     // дневник есть, а языка нет: человек занимался, когда главным был русский
    localStorage.setItem(KEY, lang); return lang;
  } catch { return LANGS.includes(asked) ? asked : LANGS.includes(screen) ? screen : "en"; }              // в окне просмотра файлов память браузера закрыта
}
export let LANG = pick();
const own = LANG;
export const LANGUAGES = [["en", "English"], ["ru", "Русский"]];
// Человек сменил язык в настройках: страница открывается заново
export function switchLanguage(lang) { if (lang !== LANG) location.search = `?lang=${lang}`; }

// "правая рука|кисть": после черты пояснение для словаря, на экран оно не попадает. По-английски рука это arm, а кисть hand
export const translate = (text, lang = LANG) => ((lang !== "ru" && EN[text]) || text.split("|")[0]);

export function t(parts, ...values) {
  const key = parts.reduce((all, part, i) => `${all}{${i - 1}}${part}`);
  return translate(key).replace(/\{(\d+)\}/g, (_, i) => values[i]);
}

const made = [];                                                         // [объект, его русская копия]
const copy = (thing) => (Array.isArray(thing) ? thing.map(copy) : thing && typeof thing === "object" ? Object.fromEntries(Object.entries(thing).map(([key, value]) => [key, copy(value)])) : thing);
function fill(thing, russian) {
  for (const [key, value] of Object.entries(russian)) if (typeof value === "string") thing[key] = translate(value); else if (value && typeof value === "object") fill(thing[key], value);
}
export function words(thing) { const russian = copy(thing); made.push([thing, russian]); fill(thing, russian); return thing; }

// Переводит всё на другой язык без перезапуска. remember: запомнить его для следующего раза. Без языка возвращает тот, с которым страница открылась
export function speak(lang = own, remember = false) {
  if (!LANGS.includes(lang)) return;
  if (remember) try { localStorage.setItem(KEY, lang); } catch { /* память браузера закрыта */ }
  if (lang === LANG) return;
  LANG = lang;
  for (const [thing, russian] of made) fill(thing, russian);
  translatePage();
}

// Тексты, которые написаны прямо в HTML. Они русские, а заголовок страницы английский: его видят в поиске и в ссылках
let fixed = null;                                                        // [узел, русский текст]
export function translatePage() {
  const title = document.querySelector("title");
  if (!fixed) {
    fixed = []; title.dataset.en = document.title;
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) { const node = texts.currentNode, text = node.data.trim(); if (EN[text]) fixed.push([node, text]); }
  }
  document.documentElement.lang = LANG; document.title = title.dataset[LANG];
  for (const [node, russian] of fixed) if ([russian, translate(russian, "en"), translate(russian, "ru")].includes(node.data.trim())) node.data = translate(russian);      // остальное уже переписала программа
  for (const node of document.querySelectorAll("[aria-label]")) {
    const russian = node.dataset.label || node.getAttribute("aria-label");
    if (EN[russian]) { node.dataset.label = russian; node.setAttribute("aria-label", translate(russian)); }
  }
}
