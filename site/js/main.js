// Запуск: какие есть экраны, кнопки, клавиши и главный цикл, который рисует каждый кадр.
import { Store } from "./storage.js";
import { $, go } from "./dom.js";
import { translatePage } from "./i18n.js";
import { drawLive } from "./live.js";
import { openHome } from "./screens/home.js";
import { openPeople, openWelcome } from "./screens/people.js";
import { openPain } from "./screens/session.js";
import { openProgress } from "./screens/progress.js";
import { openProgram } from "./screens/program.js";
import { Practice, Workout, finishWorkout, nextItem, startWorkout, toggleMute, workoutFrame } from "./workout.js";

Object.assign(go, { home: openHome, welcome: openWelcome, people: openPeople, pain: openPain, progress: openProgress, program: openProgram, workout: startWorkout });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);                                 // в начале: ошибка в одном кадре не остановит приложение
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  workoutFrame(dt, now);
  drawLive(dt, now / 1000);
}

$("mute").onclick = toggleMute;
$("skip").onclick = () => nextItem(true);
$("quit").onclick = () => finishWorkout(false);
$("pain").onclick = () => finishWorkout(true);

const practising = () => !$("play").hidden && Workout.active?.practice;
addEventListener("keydown", (e) => {
  if (!practising()) return;
  if (e.code === "Space") { e.preventDefault(); Practice.pressed = true; }
  if (e.code === "KeyE") Practice.mistake = true;
});
addEventListener("keyup", (e) => {
  if (e.code === "Space") { if (practising()) e.preventDefault(); Practice.pressed = false; }
  if (e.code === "KeyE") Practice.mistake = false;
});
// Без клавиатуры то же самое делают пальцы на картинке: один двигает, два показывают ошибку
for (const type of ["touchstart", "touchend", "touchcancel"]) $("stage").addEventListener(type, (e) => {
  if (!practising()) return;
  e.preventDefault(); Practice.pressed = e.targetTouches.length > 0; Practice.mistake = e.targetTouches.length > 1;
}, { passive: false });
addEventListener("blur", () => { Practice.pressed = Practice.mistake = false; });

translatePage();
Store.load();
openHome();
requestAnimationFrame(frame);
