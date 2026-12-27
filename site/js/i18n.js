// Язык приложения. Все тексты в коде русские, английские лежат в словаре en.js: русская фраза -> английская.
//
//   t`Начать`                 вернёт "Начать" или "Start"
//   t`Ещё ${5} раз`           ищет в словаре "Ещё {0} раз" и вставляет число на место {0}
//   words({ name: "Кулак" })  переводит все строки внутри объекта, так сделаны описания упражнений
//
// Главный язык английский. Тем, кто занимался до этого и язык не выбирал, остаётся русский.
// Нет фразы в словаре: останется русская. Тест tests/i18n.test.js следит, чтобы таких не было.
import { EN } from "./en.js";

const KEY = "vzlet-lang", LANGS = ["ru", "en"];

// Язык берём из адреса (?lang=ru), иначе тот, что был в прошлый раз, иначе английский
function pick() {
  if (typeof document === "undefined") return "ru";                    // тесты идут без браузера
  const only = document.documentElement.dataset.only;                   // страница есть только на одном языке: съёмка, проба игр
  if (only) return only;
  const asked = new URLSearchParams(location.search).get("lang");
  try {
    const saved = localStorage.getItem(KEY), before = JSON.parse(localStorage.getItem("vzlet-app-1"))?.players?.length;
    const lang = LANGS.includes(asked) ? asked : LANGS.includes(saved) ? saved : before ? "ru" : "en";     // дневник есть, а языка нет: человек занимался, когда главным был русский
    localStorage.setItem(KEY, lang); return lang;
  } catch { return LANGS.includes(asked) ? asked : "en"; }              // в окне просмотра файлов память браузера закрыта
}
export const LANG = pick();
export const LANGUAGES = [["en", "English"], ["ru", "Русский"]];
// Тексты упражнений переводятся один раз при запуске, поэтому после смены языка страница открывается заново
export function switchLanguage(lang) { if (lang !== LANG) location.search = `?lang=${lang}`; }

// "правая рука|кисть": после черты пояснение для словаря, на экран оно не попадает. По-английски рука это arm, а кисть hand
export const translate = (text, lang = LANG) => ((lang !== "ru" && EN[text]) || text.split("|")[0]);

export function t(parts, ...values) {
  const key = parts.reduce((all, part, i) => `${all}{${i - 1}}${part}`);
  return translate(key).replace(/\{(\d+)\}/g, (_, i) => values[i]);
}

export function words(thing) {
  if (typeof thing === "string") return translate(thing);
  if (thing && typeof thing === "object") for (const key of Object.keys(thing)) thing[key] = words(thing[key]);
  return thing;
}

// Тексты, которые написаны прямо в HTML. Они русские, а заголовок страницы английский: его видят в поиске и в ссылках
export function translatePage() {
  document.documentElement.lang = LANG;
  if (LANG === "ru") { document.title = document.querySelector("title").dataset.ru; return; }
  for (const node of document.querySelectorAll("[aria-label]")) node.setAttribute("aria-label", translate(node.getAttribute("aria-label")));
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) { const node = texts.currentNode, text = node.data.trim(); if (EN[text]) node.data = EN[text]; }
}
