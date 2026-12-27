// Запуск на телефоне и ноутбуке: какие есть экраны и главный цикл, который рисует каждый кадр.
import { Store } from "./storage.js";
import "./controls.js";
import { $, HANDHELD, go } from "./dom.js";
import { translatePage } from "./i18n.js";
import { jobDone, knowsPhone, openScreen, tellPhone, waitPhone } from "./big-screen.js";
import { Pair } from "./pair.js";
import { pairButton } from "./screens/screen.js";
import { openHome } from "./screens/home.js";
import { openSettings, openWelcome } from "./screens/people.js";
import { heroFrame } from "./screens/hero.js";
import { openWardrobe, wardrobeFrame } from "./screens/wardrobe.js";
import { openPain } from "./screens/session.js";
import { openProgress } from "./screens/progress.js";
import { openProgram } from "./screens/program.js";
import { openScan } from "./screens/scan.js";
import { Remote, openRemote, remoteFrame } from "./screens/remote.js";
import { Workout, startWorkout, workoutFrame } from "./workout.js";

Object.assign(go, { home: openHome, welcome: openWelcome, settings: openSettings, pain: openPain, progress: openProgress, program: openProgram, wardrobe: openWardrobe, workout: startWorkout, scan: openScan, remote: openRemote, screen: openScreen, jobDone });

if (HANDHELD) Pair.onchange = () => $("pair")?.replaceWith(pairButton());      // кнопка на главной говорит, на связи ли экран

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);                                 // в начале: ошибка в одном кадре не остановит приложение
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  workoutFrame(dt, now); remoteFrame(now); tellPhone(now); wardrobeFrame(now); heroFrame(now);
}

// Телефон прочитал код обычной камерой: ссылка кончается на #482915. Подключаемся к этому экрану и открываем меню: упражнение выбирают здесь.
// Код из адреса убираем, чтобы обновление страницы не подключалось к старому экрану
function start() {
  const code = HANDHELD && location.hash.match(/^#(\d{6})$/)?.[1];
  if (code) { history.replaceState(null, "", location.pathname + location.search); Pair.connect({ code }); }
  if (HANDHELD) return Store.player ? go.home() : go.welcome();
  if (!Store.player && knowsPhone()) return openScreen();
  waitPhone(); go.home();
}
addEventListener("hashchange", () => { if (/^#\d{6}$/.test(location.hash) && !Workout.active && !Remote.active) start(); });

translatePage();
Store.load();
if (HANDHELD) Pair.start();
start();
requestAnimationFrame(frame);
window.movemoStarted?.();
