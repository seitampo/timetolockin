// Проба точной подсказки в «Рогатке». Занятие ведёт тот же код, что и в приложении (workout.js). Своё здесь одно:
// после повтора видно личный образец и попытку, а рядом одна подсказка. Если модель не уверена, причину она не называет.
// Дневник не трогаем: играет временный человек, и ничего не сохраняется.
import { $, button, choice, el, go, heading, show } from "../js/dom.js";
import { BODIES } from "../js/bodies.js";
import { EXERCISES } from "../js/exercises.js";
import { GAMES } from "../js/games/index.js";
import { KneeModel } from "../js/knee-model.js";
import { PROBLEMS } from "../js/problems.js";
import { Store } from "../js/storage.js";
import { Sound } from "../js/voice.js";
import { Practice, Workout, finishWorkout, startWorkout, toggleMute, workoutFrame } from "../js/workout.js";
import { SlingshotGame } from "../new/slingshot.js";
import { Compare } from "./compare.js";
import { Judge } from "./judge.js";

const REPS = 9, HOLD = 2, SHOWN = 5;                                      // повторов вместе с образцом, секунд удержания, секунд на экране
const HINTS = {
  lean_forward: ["Корпус наклонился вперёд", "Держи спину прямо"], turn: ["Корпус повернулся", "Держи плечи ровно"],
  elbow_bend: ["Локоть согнулся", "Веди прямую руку"], shrug: ["Плечо поднялось к уху", "Опусти плечо"],
};
const compare = new Compare($("compare")), exercise = EXERCISES.arm_back;
let judge = null, seen = [];                                              // seen: что ответила модель на каждый повтор, список показываем после игры

// ---------- что на этой странице по-другому ----------
KneeModel.start = () => (judge = new Judge());                            // вместо обычной модели плеча
for (const error of Object.values(exercise.errors)) if (error.test) { const { test } = error; error.test = (...angles) => !judge.full && test(...angles); }      // пороги берегут только образец, дальше говорит модель
BODIES.armSide.sure = [...BODIES.armSide.sure, "wrist"];                  // без кисти сравнивать нечего
const { dim, edge } = PROBLEMS, noHand = ["Не вижу кисть", "Поправь камеру или встань так, чтобы рука была в кадре. Выстрелы сохранены"];
const handLost = () => { const { wrist, shoulder, hip } = Workout.active?.coach?.joints ?? {}; return wrist && wrist.visibility < 0.5 && Math.min(shoulder.visibility, hip.visibility) >= 0.5; };
Object.defineProperty(PROBLEMS, "dim", { get: () => (handLost() ? noHand : dim) });
Object.defineProperty(PROBLEMS, "edge", { get: () => (handLost() ? noHand : edge) });

class HintGame extends SlingshotGame {
  onEvent({ type }) {
    if (type === "up" && performance.now() - this.shownAt > 1500) { compare.hide(); Workout.active.cue = null; }
    if (type === "problem" || type === "done") compare.hide();
    if (type === "rep") this.hint(judge.last);
  }
  hint(answer) {
    const [text, note, tone] = words(answer);
    seen.push(text); this.shownAt = performance.now();
    if (answer.kind === "sample") compare.hide(); else compare.show(answer, -Workout.active.coach.face);      // камеру показываем как зеркало, фигуру тоже
    Workout.active.cue = { text, note, tone, until: performance.now() + SHOWN * 1000 };
    setTimeout(() => { if (Workout.active) Sound.say(answer.kind === "cause" ? `${text}. ${note}` : text, true); }, 700);      // сначала голос называет номер повтора
  }
}
GAMES.arm_back = HintGame;

function words({ kind, cause, count, need }) {
  if (kind === "cause") return [...HINTS[cause], "warn"];
  if (kind === "same") return ["Отличий не вижу", "Продолжай так же", "good"];
  if (kind === "unsure") return ["Движение отличается", "Посмотри, где линии разошлись", ""];
  return count < need ? [`Образец: ${count} из ${need}`, "Двигайся, как обычно", "good"] : ["Образец готов", "Теперь сравниваю с ним каждый повтор", "good"];
}

// ---------- страница ----------
// Наряд герой берёт из гардероба приложения, и только те вещи, что открыты по дневнику
Store.load(); const owner = Store.player;
Store.save = () => {}; Store.data = { players: [], current: null, muted: Store.data.muted, phone: false };
Store.addPlayer("Проба", "right"); Store.player.sessions = owner?.sessions ?? []; Store.player.arm = "right";
Object.assign(Store.player.plan.arm_back, { on: true, reps: REPS, hold: HOLD });

function start(practice) { seen = []; compare.hide(); $("gameName").textContent = "Рогатка"; return startWorkout({ practice, view: "game", pain: null, only: "arm_back" }); }

function menu() {
  compare.hide();
  show("page", null, el("div", { class: "sheet" }, el("header", {}, heading("Проба точной подсказки")), el("div", { class: "about" },
    el("img", { src: "../new/img/cover-slingshot.webp", alt: "" }),
    el("div", {},
      el("ol", {}, el("li", {}, "Встань боком, рабочая рука ближе к камере. Первый повтор пробный."), el("li", {}, "Три повтора сделай как обычно. Это твой образец."), el("li", {}, "Дальше меняй по одному: согни локоть, наклонись, поверни корпус или подними плечо. Делай легко и без боли.")),
      choice("Какая рука", [["right", "Правая рука"], ["left", "Левая рука"]], Store.player.arm, (arm) => { Store.player.arm = arm; }),
      choice("Чем снимать", [[false, "Камера этого устройства"], [true, "Телефон снимает, игра здесь"]], Store.data.phone, (on) => { Store.data.phone = on; }),
      el("div", { class: "row" }, button("Играть", () => start(false), "primary"), button("Без камеры", () => start(true)))),
    seen.length ? el("div", {}, el("h2", {}, "Что ответила модель"), el("ol", {}, seen.map((text) => el("li", {}, text)))) : null),
  el("p", { class: "small" }, "Это проба. Модель училась на пяти людях и может ошибаться. Руку, которая ушла вбок, она сбоку почти не видит и о ней не говорит. Видео никуда не отправляется, в дневник ничего не записывается. Если больно, остановись.")));
}
Object.assign(go, { home: menu, workout: startWorkout });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  workoutFrame(dt, now); compare.draw(dt);
  if (!Workout.active) compare.hide(); else if (compare.answer && !Workout.active.cue) compare.hide();      // слова ушли, фигуры тоже
}

$("mute").onclick = toggleMute;
$("quit").onclick = () => finishWorkout(false);
$("pain").onclick = () => finishWorkout(true);

// Проба без камеры: пробел или палец двигает, E или два пальца показывают ошибку. Мышью тоже можно
const practising = () => !$("play").hidden && Workout.active?.practice;
addEventListener("keydown", (e) => { if (!practising()) return; if (e.code === "Space") { e.preventDefault(); Practice.pressed = true; } if (e.code === "KeyE") Practice.mistake = true; });
addEventListener("keyup", (e) => { if (e.code === "Space") { if (practising()) e.preventDefault(); Practice.pressed = false; } if (e.code === "KeyE") Practice.mistake = false; });
for (const type of ["touchstart", "touchend", "touchcancel"]) $("stage").addEventListener(type, (e) => { if (!practising()) return; e.preventDefault(); Practice.pressed = e.targetTouches.length > 0; Practice.mistake = e.targetTouches.length > 1; }, { passive: false });
$("stage").addEventListener("mousedown", () => { if (practising()) Practice.pressed = true; });
addEventListener("mouseup", () => { Practice.pressed = false; });
addEventListener("blur", () => { Practice.pressed = Practice.mistake = false; });

menu();
SlingshotGame.fetch();                                                    // качаем заранее, чтобы игра началась сразу
requestAnimationFrame(frame);
