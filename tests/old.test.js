// Старые телевизоры: оформление переписывается так, чтобы его понял старый браузер, а экран переходит на язык телефона
import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import { fixedFonts, oldCss, openIs, plain } from "../tools/old-css.mjs";
import { t, speak, words } from "../site/js/i18n.js";

const read = (file) => fs.readFileSync(new URL(`../site/${file}`, import.meta.url), "utf8");

test("селекторы и размеры раскрываются", () => {
  assert.deepEqual(openIs("a :is(b, c) d"), ["a b d", "a c d"]);
  assert.equal(plain("min(100%, 27rem)"), "27rem"); assert.equal(plain("clamp(13px, min(1.1vw, 2vh), 44px)"), "1.1vw");
});
test("отступы между элементами есть и там, где gap не работает", () => {
  assert.match(oldCss(".a { display: flex; gap: 1rem; }"), /\.noGap \.a > :not\(\[hidden\]\) ~ \* \{ margin-left: 1rem; \}/);
  assert.match(oldCss(".a { display: flex; flex-direction: column; gap: 1rem; }"), /margin-top: 1rem/);
});
test("в готовом оформлении не осталось того, чего старый браузер не знает", () => {
  const css = oldCss(read("css/app.css"));
  for (const word of [/:is\(/, /[{;]\s*inset:/, /[{;]\s*(translate|scale|rotate):/, /rgb\(\d+ /]) assert.doesNotMatch(css, word);
});
test("у шрифта для старых браузеров все файлы на месте", () => {
  const files = [...fixedFonts(read("css/fonts.css")).matchAll(/fonts\/static\/[\w-]+\.woff2/g)].map(String);
  assert.equal(files.length, 6); for (const file of files) assert.ok(fs.existsSync(new URL(`../site/${file}`, import.meta.url)), file);
});
test("start.js написан старым JavaScript: его читает любой браузер", () => { assert.doesNotMatch(read("start.js").replace(/\/\/.*$/gm, ""), /=>|\b(let|const|class)\b|`|\?\.|\.\.\./); });
test("язык меняется на ходу и возвращается", () => {
  const title = { dataset: { ru: "Р" } };
  globalThis.document = { title: "E", body: {}, documentElement: {}, querySelector: () => title, querySelectorAll: () => [], createTreeWalker: () => ({ nextNode: () => false }) }; globalThis.NodeFilter = {};
  const names = words({ a: "Кулак", more: ["Пауза", 5], side: "правая рука|кисть" });
  speak("en"); assert.deepEqual(names, { a: "Fist", more: ["Pause", 5], side: "right hand" }); assert.equal(t`Пауза`, "Pause"); assert.equal(document.title, "E");
  speak("fr"); assert.equal(names.a, "Fist");
  speak(); assert.deepEqual(names, { a: "Кулак", more: ["Пауза", 5], side: "правая рука" }); assert.equal(document.title, "Р");
});

// Телевизор помнит файлы с прошлого раза: прежний start.js вызывает old/app.js как обычный скрипт, поэтому модулем он быть не может.
// А «слишком старый браузер» говорим только тогда, когда это правда: иначе плашка скрывает настоящую ошибку
test("Старые файлы из памяти браузера не мешают запуску", () => {
  const start = read("start.js"), build = fs.readFileSync(new URL("../tools/build.mjs", import.meta.url), "utf8");
  assert.match(start, /add\("script", \{ src: "old\/app\.js"/);
  assert.match(build, /format: "iife".*target: "chrome57", outfile: path\.join\(folder, "app\.js"\)/);
  assert.doesNotMatch(start.match(/var able = .*/)[0], /modules/, "модули знает не каждый телевизор");
  assert.equal(start.match(/sorry\(\)/g).length, 2, "sorry() вызывается только для браузера, который не подходит");
});
