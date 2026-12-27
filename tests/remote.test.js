// Телефон управляет большим экраном: занятие, кнопки и новости доходят, испорченные и чужие сообщения отбрасываются
import test from "node:test";
import assert from "node:assert";
import { packCommand, packJob, readCommand, readJob, readNews } from "../site/js/remote.js";

const over = (thing) => JSON.parse(JSON.stringify(thing)), items = [{ exercise: "seated", leg: "right", reps: 8, hold: 3 }, { exercise: "squat", leg: "left", reps: 5, hold: 1 }], job = packJob({ view: "show", level: 4, look: { top: "bomber" }, items });

test("занятие доходит до экрана целиком", () => { assert.deepEqual(readJob(over(job)), { id: job.id, lang: "ru", view: "show", level: 4, look: { top: "bomber" }, items }); });
test("в занятии нет имени, боли и дневника", () => { assert.deepEqual(Object.keys(job).sort(), ["id", "items", "lang", "level", "look", "view"]); });
test("испорченное занятие экран не берёт", () => {
  const bad = [null, 5, "x", {}, { id: "1" }, { view: "other" }, { level: 0 }, { level: 1.5 }, { items: [] }, { items: Array(50).fill(job.items[0]) }, { items: [null] }, { items: [["constructor", "right", 8, 3]] }, { items: [["seated", "up", 8, 3]] }, { items: [["seated", "right", 999, 3]] }, { items: [["seated", "right", 8, "3"]] }];
  for (const change of bad) assert.equal(readJob(change && typeof change === "object" && Object.keys(change).length ? { ...job, ...change } : change), null, JSON.stringify(change));
});
test("кнопки: только известные, у каждого нажатия свой номер", () => {
  const pause = packCommand("pause"); assert.deepEqual(readCommand(over(pause)), { id: pause[0], name: "pause" }); assert.notEqual(packCommand("pause")[0], pause[0]);
  for (const bad of [null, "pause", ["1", "pause"], [pause[0], "explode"], [pause[0]]]) assert.equal(readCommand(bad), null);
});
test("новости: ход занятия и результат", () => {
  const item = { exercise: "seated", leg: "right", target: 8, reps: 7, misses: 1, best: 171, skipped: false, errors: { lean_back: 2, fast: 1 } };
  const work = readNews({ at: 5, job: job.id, command: null, stage: "work", exercise: "seated", leg: "right", reps: 3, target: 8, title: "Держи", tone: "good", checks: [] });
  assert.deepEqual([work.stage, work.job, work.reps, work.target, work.title, work.tone, work.result], ["work", job.id, 3, 8, "Держи", "good", null]);
  assert.deepEqual(readNews(over({ at: 6, stage: "done", result: { items: [item], stopped: false, finished: true } })).result, { items: [item], stopped: false, finished: true });
});
test("чужие новости не ломают телефон и дневник", () => {
  for (const bad of [null, 5, {}, { at: "1", stage: "work" }, { at: 1, stage: "party" }]) assert.equal(readNews(bad), null);
  const odd = readNews({ at: 1, stage: "work", exercise: "__proto__", reps: -5, target: 1e9, title: { a: 1 }, note: "x".repeat(5000), tone: "evil", checks: [null, { ok: 1, text: 5 }], left: "many" });
  assert.deepEqual([odd.exercise, odd.reps, odd.target, odd.title, odd.note.length, odd.tone, odd.left], [null, 0, 1, "", 200, "", 0]); assert.deepEqual(odd.checks, [{ ok: false, text: "" }, { ok: false, text: "" }]);
  const base = { exercise: "seated", leg: "right", target: 8, reps: 7, misses: 1, best: 171, errors: {} }, done = (change) => readNews({ at: 1, stage: "done", result: { items: [{ ...base, ...change }] } }).result;
  assert.equal(done({ exercise: "nope" }), null); assert.equal(done({ reps: "7" }), null); assert.deepEqual(done({ errors: { made_up: 3 }, note: "лишнее" }).items, [{ ...base, skipped: false }]);
});
