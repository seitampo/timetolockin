// Язык приложения. Все тексты в коде русские, английские лежат в словаре en.js: русская фраза -> английская.
//
//   t`Начать`                 вернёт "Начать" или "Start"
//   t`Ещё ${5} раз`           ищет в словаре "Ещё {0} раз" и вставляет число на место {0}
//   words({ name: "Кулак" })  переводит все строки внутри объекта, так сделаны описания упражнений
//
// Нет фразы в словаре: останется русская. Тест tests/i18n.test.js следит, чтобы таких не было.
import { EN } from "./en.js";

const KEY = "vzlet-lang", LANGS = ["ru", "en"];

// Язык берём из адреса (?lang=en), иначе тот, что выбрали в прошлый раз, иначе русский
function pick() {
  if (typeof location === "undefined") return "ru";                    // тесты идут без браузера
  const asked = new URLSearchParams(location.search).get("lang");
  try {
    if (LANGS.includes(asked)) { localStorage.setItem(KEY, asked); return asked; }
    const saved = localStorage.getItem(KEY);
    return LANGS.includes(saved) ? saved : "ru";
  } catch { return LANGS.includes(asked) ? asked : "ru"; }              // в окне просмотра файлов память браузера закрыта
}
export const LANG = pick();
export const OTHER = LANG === "ru" ? { lang: "en", name: "English" } : { lang: "ru", name: "Русский" };
// Тексты упражнений переводятся один раз при запуске, поэтому после смены языка страница открывается заново
export function switchLanguage() { location.search = `?lang=${OTHER.lang}`; }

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

// Тексты, которые написаны прямо в HTML
export function translatePage() {
  document.documentElement.lang = LANG;
  if (LANG === "ru") return;
  document.title = translate(document.title);
  for (const node of document.querySelectorAll("[aria-label]")) node.setAttribute("aria-label", translate(node.getAttribute("aria-label")));
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) { const node = texts.currentNode, text = node.data.trim(); if (EN[text]) node.data = EN[text]; }
}
