// Запуск: какие есть экраны, кнопки, клавиши и главный цикл, который рисует каждый кадр.
import { Store } from "./storage.js";
import { $, EMBEDDED, HANDHELD, TV, go, view } from "./dom.js";
import { translatePage } from "./i18n.js";
import { useArrows } from "./arrows.js";
import { beginOnPhone, jobDone, knowsPhone, openGuest, openScreen, tellPhone, waitPhone } from "./big-screen.js";
import { Pair } from "./pair.js";
import { openMeet, pairButton } from "./screens/screen.js";
import { openHome } from "./screens/home.js";
import { openSettings, openWelcome } from "./screens/people.js";
import { heroFrame } from "./screens/hero.js";
import { openWardrobe, wardrobeFrame } from "./screens/wardrobe.js";
import { openPain } from "./screens/session.js";
import { openProgress } from "./screens/progress.js";
import { openProgram } from "./screens/program.js";
import { openScan } from "./screens/scan.js";
import { Remote, flipCamera, openRemote, press, remoteFrame } from "./screens/remote.js";
import { Practice, Workout, finishWorkout, nextItem, pauseWorkout, startWorkout, toggleMute, workoutFrame } from "./workout.js";

Object.assign(go, { home: openHome, welcome: openWelcome, settings: openSettings, pain: openPain, progress: openProgress, program: openProgram, wardrobe: openWardrobe, workout: startWorkout, scan: openScan, remote: openRemote, screen: openScreen, jobDone });

// Меню, которое видно сразу на телефоне и на большом экране
const menu = { home: openHome, program: openProgram, wardrobe: openWardrobe, progress: openProgress };
// Нарисовать открытый экран заново: данные изменились на другом устройстве. Рамка остаётся на той же кнопке
go.redraw = () => {
  const { screen } = document.body.dataset, buttons = () => [...document.querySelectorAll("#top button, #page button")], at = buttons().indexOf(document.activeElement);
  if (!menu[screen] || !$("play").hidden) return;
  menu[screen](); if (at >= 0) buttons()[at]?.focus();
};
if (HANDHELD) {                                                  // телефон рассказывает экрану, что на нём открыли
  const pages = { ...menu, pain: openPain, remote: openRemote, settings: openSettings, welcome: openWelcome, scan: openScan };
  for (const [name, open] of Object.entries(pages)) go[name] = (...about) => { Pair.show(name === "remote" ? "camera" : menu[name] || name === "pain" ? name : "other"); return open(...about); };
  Pair.onchange = (saved) => { if (saved) go.redraw(); $("pair")?.replaceWith(pairButton()); };
  Pair.onbegin = (only) => { if (Store.player && !Workout.active && !Remote.active) go.pain({ view: view(), only }); };
} else {
  go.pain = (about) => (Store.guest ? beginOnPhone(about) : openPain(about));
  go.settings = () => (Store.guest ? openGuest() : openSettings());
}
if (TV) useArrows();

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);                                 // в начале: ошибка в одном кадре не остановит приложение
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  workoutFrame(dt, now); remoteFrame(now); tellPhone(now); wardrobeFrame(now); heroFrame(now);
}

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

// Телефон прочитал код обычной камерой: ссылка кончается на #482915. Подключаемся к этому экрану и открываем меню.
// Код из адреса убираем, чтобы обновление страницы не подключалось к старому экрану
function start() {
  const code = HANDHELD && location.hash.match(/^#(\d{6})$/)?.[1];
  if (code) { history.replaceState(null, "", location.pathname + location.search); Pair.connect({ code }); }
  if (HANDHELD) return Store.player ? go.home() : code || EMBEDDED ? go.welcome() : openMeet();
  if (!Store.player && (TV || knowsPhone())) return openScreen();
  waitPhone(); go.home();
}
addEventListener("hashchange", () => { if (/^#\d{6}$/.test(location.hash) && !Workout.active && !Remote.active) start(); });

translatePage();
Store.load();
if (HANDHELD) Pair.start();
start();
requestAnimationFrame(frame);
window.movemoStarted?.();
