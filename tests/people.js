// Проверка счёта на движениях 27 реальных людей. Запуск: node tests/people.js
// Данные: UCOPhyRehab++ (doi:10.5281/zenodo.17935737, CC BY 4.0), повторы вырезаны командой CoRehab.
// Там только кривая одного угла, снятая датчиками, а не камерой. Поэтому тело вокруг угла рисует человечек,
// а начало и конец повтора, которых в вырезанной кривой нет, достроены до исходного положения.
import fs from "node:fs";
import { CONFIG } from "../site/js/config.js";
import { EXERCISES } from "../site/js/exercises.js";
import { Coach } from "../site/js/coach.js";
import { mannequinPoints } from "../site/js/mannequin.js";

function read(name) {
  const [head, ...rows] = fs.readFileSync(new URL(`../data/ucophyrehab-reps/${name}`, import.meta.url), "utf8").trim().split(/\r?\n/).map((line) => line.split(","));
  return rows.map((row) => Object.fromEntries(head.map((key, i) => [key, row[i]])));
}

const SETS = {
  seated: { file: "seated_knee_extension", rest: 80, toProgress: (bend) => (90 - bend) / 86 },
  raise: { file: "straight_leg_raise", rest: 0, toProgress: (lift) => lift / 45 },
};

export function check(id) {
  const { file, rest, toProgress } = SETS[id], seconds = new Map(), people = new Map();
  for (const row of read(`${file}_reps.csv`)) seconds.set(`${row.clip}/${row.rep}`, { time: Number(row.duration_s), person: row.person });
  for (const row of read(`${file}_curves.csv`)) {
    const info = seconds.get(`${row.clip}/${row.rep}`);
    if (!people.has(row.clip)) people.set(row.clip, { person: info.person, reps: [] });
    people.get(row.clip).reps.push({ time: info.time, curve: Array.from({ length: 101 }, (_, i) => Number(row[`p${i}`])) });
  }
  const total = { records: 0, people: new Set(), expected: 0, counted: 0, exact: 0, flagged: {}, wrong: [] };
  for (const [clip, { person, reps }] of people) {
    const values = Array(75).fill(rest);
    const glide = (from, to, count) => { for (let i = 1; i <= count; i += 1) values.push(from + (to - from) * i / count); };
    for (const { time, curve } of reps) {
      glide(rest, curve[0], Math.max(3, Math.round(Math.abs(curve[0] - rest) / 60 * 25)));
      const frames = Math.round(time * 25);
      for (let i = 0; i < frames; i += 1) values.push(curve[Math.round(i / (frames - 1) * 100)]);
      glide(curve[100], rest, Math.max(3, Math.round(Math.abs(curve[100] - rest) / 60 * 25)));
      for (let i = 0; i < 15; i += 1) values.push(rest);
    }
    const coach = new Coach(EXERCISES[id], { reps: 99, hold: 0.2, leg: "right" }, CONFIG);
    values.forEach((value, i) => coach.update(i / 25, mannequinPoints(id, toProgress(value)), 640, 480));
    const expected = reps.length - 1;                         // первый повтор уходит на личную подстройку
    total.records += 1; total.people.add(person); total.expected += expected; total.counted += coach.reps.length;
    if (coach.reps.length === expected) total.exact += 1; else total.wrong.push(`${clip}: ${coach.reps.length} из ${expected}`);
    for (const [e, n] of Object.entries(coach.failed)) total.flagged[e] = (total.flagged[e] || 0) + n;
  }
  return total;
}

if (process.argv[1].endsWith("people.js")) {
  for (const id of Object.keys(SETS)) {
    const t = check(id);
    console.log(`${EXERCISES[id].name}: людей ${t.people.size}, повторов было ${t.expected}, засчитано ${t.counted}`);
    console.log("  не засчитано из-за ошибки:", t.flagged, "\n  не совпало:", t.wrong.join("; ") || "нет");
  }
}
