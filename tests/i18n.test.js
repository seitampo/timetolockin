// У каждой русской фразы на экране должен быть английский перевод, и лишних переводов быть не должно
import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import { EN } from "../site/js/en.js";
import { AREAS, EXERCISES, errorName } from "../site/js/exercises.js";
import { BODIES } from "../site/js/bodies.js";
import { PLACES } from "../site/js/games/world.js";
import { CAMERA_ERRORS, HAND_PROBLEMS, PROBLEMS } from "../site/js/problems.js";
import { t, translate } from "../site/js/i18n.js";
globalThis.matchMedia = () => ({ matches: false }); globalThis.screen = { width: 1440, height: 810 }; globalThis.devicePixelRatio = 1;       // new/frames.js смотрит на размер экрана
const { SLOTS } = await import("../site/new/wear.js");

const site = new URL("../site/", import.meta.url), read = (file) => fs.readFileSync(new URL(file, site), "utf8");
const files = [...["js/", "js/screens/"].flatMap((folder) => fs.readdirSync(new URL(folder, site)).filter((f) => f.endsWith(".js")).map((f) => folder + f)), "phone/phone.js", "new/museum.js", "new/fishing.js", "new/crane.js", "new/claw.js", "new/helicopter.js", "new/slingshot.js", "new/orchestra.js"].filter((f) => !/\/(i18n|en)\.js/.test(f));

// Находит все t`...` в коде. Внутри ${} могут быть свои строки и скобки, поэтому считаем скобки, а не ищем до первой кавычки
function keysIn(code) {
  const keys = [];
  const template = (i) => {                                      // i стоит сразу после открывающей кавычки
    let key = "", n = 0;
    while (code[i] !== "`") {
      if (code[i] === "$" && code[i + 1] === "{") {
        let depth = 1; i += 2;
        while (depth) { if (code[i] === "`") i = template(i + 1).end; else if (code[i] === "{") depth += 1; else if (code[i] === "}") depth -= 1; i += 1; }
        key += `{${n}}`; n += 1;
      } else { key += code[i]; i += 1; }
    }
    return { key, end: i };
  };
  for (const found of code.matchAll(/\bt`/g)) keys.push(template(found.index + 2).key);
  return keys;
}
const strings = (thing) => (typeof thing === "string" ? [thing] : thing && typeof thing === "object" ? Object.values(thing).flatMap(strings) : []);
const RUSSIAN = /[а-яё]/i;

const html = ["index.html", "phone/index.html"].flatMap((file) => { const page = read(file).replace(/<!--[\s\S]*?-->/g, ""); return [...page.matchAll(/>([^<>]+)</g), ...page.matchAll(/aria-label="(.+?)"/g)].map((m) => m[1].trim()); });
const marked = [...read("js/exercises.js").matchAll(/"([^"|]+\|[^"|]+)"/g)].map((m) => m[1]);   // фразы с пояснением после черты: само пояснение на экран не попадает
const used = new Set([...files.flatMap((f) => keysIn(read(f))), ...strings([EXERCISES, AREAS, BODIES, PLACES, PROBLEMS, HAND_PROBLEMS, CAMERA_ERRORS, SLOTS]), errorName("squat", "fast"), errorName("squat", "drop"), ...marked, ...html].filter((s) => RUSSIAN.test(s)));

test("каждая фраза переведена на английский", () => {
  assert.ok(used.size > 350);
  assert.deepEqual([...used].filter((key) => !EN[key]), []);
});
test("в словаре нет лишнего, а в переводе нет русских букв и потерянных мест для чисел", () => {
  assert.deepEqual(Object.keys(EN).filter((key) => !used.has(key)), []);
  for (const [key, text] of Object.entries(EN)) { assert.ok(!RUSSIAN.test(text), text); assert.deepEqual([...text.matchAll(/\{\d\}/g)].map(String).sort(), [...key.matchAll(/\{\d\}/g)].map(String).sort(), key); }
});
test("фразы без перевода в коде экранов не остаются", () => {
  for (const file of files.filter((f) => /screens|workout|dom|phone\.js/.test(f))) {
    const code = read(file).split("\n").map((line) => line.replace(/(^|\s)\/\/ .*$/, "")).join("\n");
    assert.deepEqual([...code.matchAll(/"[^"`{}\n]*[а-яё][^"`{}\n]*"/gi)].map(String), [], file);
  }
});
test("число и слова встают на свои места", () => {
  assert.equal(t`Не засчитано с ошибкой: ${3}`, "Не засчитано с ошибкой: 3");
  assert.equal(translate("Кулак", "en"), "Fist"); assert.equal(translate("Кулак", "ru"), "Кулак");
  assert.equal(translate("правая рука|кисть", "ru"), "правая рука"); assert.equal(translate("правая рука|кисть", "en"), "right hand"); assert.equal(translate("правая рука", "en"), "right arm");
});
