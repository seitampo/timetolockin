// Запуск на телевизоре. Памяти у него мало, а меню удобнее на телефоне, поэтому здесь только код и простая картинка.
// Игра загружается, когда занятие уже выбрали на телефоне, а после него память освобождается (big-screen.js).
import { useArrows } from "./arrows.js";
import { jobDone, openScreen, screenFrame } from "./big-screen.js";
import { go } from "./dom.js";
import { translatePage } from "./i18n.js";
import { Store } from "./storage.js";

Object.assign(go, { home: openScreen, screen: openScreen, jobDone });
useArrows(); translatePage(); Store.load(); openScreen();

let last = performance.now();
requestAnimationFrame(function frame(now) {
  requestAnimationFrame(frame);                                 // в начале: ошибка в одном кадре не остановит приложение
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  screenFrame(dt, now);
});
window.movemoStarted?.();
