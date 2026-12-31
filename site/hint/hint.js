// Проба точной подсказки: «Рука назад» в «Рогатке» и «Приседание» в «Ночи в музее». Эталон движения уже внутри, личный образец его подстраивает. Занятие ведёт тот же код, что и в приложении (workout.js). Своё здесь одно:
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
import { Compare } from "./compare.js";
import { Judge } from "./judge.js";

const REPS = 9, SHOWN = 5;                                                // повторов вместе с образцом, секунд на экране
const TRIES = {
  arm_back: {
    game: "Рогатка", cover: "slingshot", hold: 2, owns: Object.keys(EXERCISES.arm_back.errors),
    steps: ["Встань боком, рабочая рука ближе к камере. Первый повтор пробный.", "Эталон упражнения уже внутри. Три повтора подстроят его под тебя, а повтор с явной ошибкой в образец не попадёт.", "Дальше меняй по одному: согни локоть, наклонись, поверни корпус или подними плечо. Делай легко и без боли."],
    small: "Это проба. Модель училась на пяти людях и может ошибаться. Руку, которая ушла вбок, она сбоку почти не видит и о ней не говорит.",
  },
  squat: {
    game: "Ночь в музее", cover: "museum", hold: 1, owns: ["lean_forward", "heels_up", "knee_forward"],      // too_deep остаётся: он бережёт колено
    steps: ["Встань боком к камере, чтобы было видно всё тело со стопами. Рядом поставь стул, чтобы держаться. Первый повтор пробный.", "Эталон упражнения уже внутри. Три неглубоких приседания подстроят его под тебя, а приседание с явной ошибкой в образец не попадёт.", "Дальше меняй по одному: чуть наклони спину вперёд или чуть оторви пятки. Делай легко и без боли."],
    small: "Это проба. На записях других людей примерно каждая восьмая подсказка была неверной, а с живой камерой её ещё не проверяли. Называет только спину и пятки, про колено не говорит.",
  },
};
const HINTS = {
  lean_forward: ["Корпус наклонился вперёд", "Держи спину прямо"], turn: ["Корпус повернулся", "Держи плечи ровно"],
  heels_up: ["Пятки оторвались от пола", "Держи пятки на полу"],
  elbow_bend: ["Локоть согнулся", "Веди прямую руку"], shrug: ["Плечо поднялось к уху", "Опусти плечо"],
};
const compare = new Compare($("compare"));
let current = "arm_back", judge = null, seen = [];                 // seen: что ответила модель на каждый повтор, список показываем после игры

// ---------- что на этой странице по-другому ----------
KneeModel.start = (exercise) => { judge = new Judge(exercise); judge.stand = () => Workout.active.coach.rest; return judge; };      // вместо обычной модели
for (const [id, { owns }] of Object.entries(TRIES)) for (const error of owns.map((key) => EXERCISES[id].errors[key])) if (error.test) { const { test } = error; error.test = (...angles) => !judge.full && test(...angles); }      // пороги берегут только образец, дальше говорит модель
BODIES.armSide.sure = [...BODIES.armSide.sure, "wrist"];                  // без кисти сравнивать нечего
const { dim, edge } = PROBLEMS, noHand = ["Не вижу кисть", "Поправь камеру или встань так, чтобы рука была в кадре. Выстрелы сохранены"];
const handLost = () => { if (current !== "arm_back") return false; const { wrist, shoulder, hip } = Workout.active?.coach?.joints ?? {}; return wrist && wrist.visibility < 0.5 && Math.min(shoulder.visibility, hip.visibility) >= 0.5; };
Object.defineProperty(PROBLEMS, "dim", { get: () => (handLost() ? noHand : dim) });
Object.defineProperty(PROBLEMS, "edge", { get: () => (handLost() ? noHand : edge) });

const withHint = (Game) => class extends Game {
  onEvent(event) {
    super.onEvent(event);
    const { type } = event;
    if (type === "up" && performance.now() - this.shownAt > 1500) { compare.hide(); Workout.active.cue = null; }
    if (type === "problem" || type === "done") compare.hide();
    if (type === "rep") this.hint(judge.last);
  }
  hint(answer) {
    const [text, note, tone] = words(answer);
    seen.push(text); this.shownAt = performance.now();
    $("compare").querySelector(".own").textContent = answer.early ? "эталон" : "твой образец";
    if (answer.kind === "sample") compare.hide(); else compare.show(answer, -Workout.active.coach.face);      // камеру показываем как зеркало, фигуру тоже
    Workout.active.cue = { text, note, tone, until: performance.now() + SHOWN * 1000 };
    setTimeout(() => { if (Workout.active) Sound.say(answer.kind === "cause" ? `${text}. ${HINTS[answer.cause][1]}` : text, true); }, 700);      // сначала голос называет номер повтора
  }
};
for (const id of Object.keys(TRIES)) GAMES[id] = withHint(GAMES[id]);

function words({ kind, cause, early, sure, own, count, need }) {
  if (kind === "cause" && early) return [HINTS[cause][0], `${HINTS[cause][1]}. Этот повтор в образец не беру`, "warn"];
  if (kind === "cause") return [...HINTS[cause], "warn"];
  if (kind === "same") return [sure ? "Отличий не вижу" : "Явной ошибки не вижу", "Продолжай так же", "good"];
  if (kind === "unsure") return ["Движение отличается", "Посмотри, где линии разошлись", ""];
  return count < need ? [`Образец: ${count} из ${need}`, own ? "Ты двигаешься иначе, чем эталон, беру как есть" : "Явной ошибки не вижу, продолжай", "good"] : ["Образец готов", "Теперь сравниваю с ним каждый повтор", "good"];
}

// ---------- страница ----------
// Наряд герой берёт из гардероба приложения, и только те вещи, что открыты по дневнику
Store.load(); const owner = Store.player;
Store.save = () => {}; Store.data = { players: [], current: null, muted: Store.data.muted, phone: false };
Store.addPlayer("Проба", "right"); Store.player.sessions = owner?.sessions ?? []; Store.player.arm = "right";
for (const [id, { hold }] of Object.entries(TRIES)) Object.assign(Store.player.plan[id], { on: true, reps: REPS, hold });

function start(practice) { seen = []; compare.hide(); $("gameName").textContent = TRIES[current].game; return startWorkout({ practice, view: "game", pain: null, only: current }); }

function menu() {
  compare.hide();
  const { cover, steps, small } = TRIES[current];
  show("page", null, el("div", { class: "sheet" }, el("header", {}, heading("Проба точной подсказки")), el("div", { class: "about" },
    el("img", { src: `../new/img/cover-${cover}.webp`, alt: "" }),
    el("div", {},
      choice("Упражнение", Object.keys(TRIES).map((id) => [id, EXERCISES[id].name]), current, (id) => { current = id; seen = []; menu(); document.querySelector('.choice [aria-pressed="true"]').focus(); GAMES[id].fetch(); }),
      el("ol", {}, steps.map((text) => el("li", {}, text))),
      current === "arm_back" ? choice("Какая рука", [["right", "Правая рука"], ["left", "Левая рука"]], Store.player.arm, (arm) => { Store.player.arm = arm; }) : null,
      choice("Чем снимать", [[false, "Камера этого устройства"], [true, "Телефон снимает, игра здесь"]], Store.data.phone, (on) => { Store.data.phone = on; }),
      el("div", { class: "row" }, button("Играть", () => start(false), "primary"), button("Без камеры", () => start(true)))),
    seen.length ? el("div", {}, el("h2", {}, "Что ответила модель"), el("ol", {}, seen.map((text) => el("li", {}, text)))) : null),
  el("p", { class: "small" }, `${small} Видео никуда не отправляется, в дневник ничего не записывается. Если больно, остановись.`)));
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
GAMES[current].fetch();                                                    // качаем заранее, чтобы игра началась сразу
requestAnimationFrame(frame);
