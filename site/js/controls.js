// Кнопки и клавиши экрана занятия. Отдельно от main.js, потому что телевизор загружает их вместе с занятием, а меню не загружает совсем
import { $ } from "./dom.js";
import { Remote, flipCamera, press } from "./screens/remote.js";
import { Practice, Workout, finishWorkout, nextItem, pauseWorkout, toggleMute } from "./workout.js";

// Кнопки занятия. Если занятие идёт на большом экране, нажатие уходит туда
const on = (id, name, here) => { $(id).onclick = () => { if (Remote.active) press(name); else here(); }; };
$("mute").onclick = toggleMute; $("flip").onclick = flipCamera;
on("pause", "pause", () => pauseWorkout(true)); on("resume", "resume", () => pauseWorkout(false));
on("skip", "skip", () => nextItem(true)); on("finish", "finish", () => finishWorkout(false)); on("pain", "pain", () => finishWorkout(true));
$("quit").onclick = () => { if (Remote.active) press("finish"); else finishWorkout(false); };

const practising = () => !$("play").hidden && Workout.active?.practice;
addEventListener("keydown", (e) => {
  if (e.code === "Escape" && Workout.active && !$("play").hidden) pauseWorkout(!Workout.active.paused);
  if (!practising() || Workout.active.paused) return;
  if (e.code === "Space") { e.preventDefault(); Practice.pressed = true; }
  if (e.code === "KeyE") Practice.mistake = true;
});
addEventListener("keyup", (e) => {
  if (e.code === "Space") { if (practising() && !Workout.active.paused) e.preventDefault(); Practice.pressed = false; }
  if (e.code === "KeyE") Practice.mistake = false;
});
// Без клавиатуры то же самое делают пальцы на картинке: один двигает, два показывают ошибку
for (const type of ["touchstart", "touchend", "touchcancel"]) $("stage").addEventListener(type, (e) => {
  if (!practising()) return;
  e.preventDefault(); Practice.pressed = e.targetTouches.length > 0; Practice.mistake = e.targetTouches.length > 1;
}, { passive: false });
addEventListener("blur", () => { Practice.pressed = Practice.mistake = false; });
