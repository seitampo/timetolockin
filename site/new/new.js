// Проба двух новых игр отдельной страницей. Занятие ведёт тот же код, что и в приложении (workout.js),
// здесь меняются только картинки игр и меню. Дневник не трогаем: играет временный человек, и ничего не сохраняется.
import { $, button, choice, el, go, heading, show } from "../js/dom.js";
import { EXERCISES } from "../js/exercises.js";
import { GAMES } from "../js/games/index.js";
import { drawLive } from "../js/live.js";
import { Store } from "../js/storage.js";
import { Practice, Workout, finishWorkout, startWorkout, toggleMute, workoutFrame } from "../js/workout.js";
import { MuseumGame } from "./museum.js";
import { FishingGame, mirror } from "./fishing.js";
import { preparing } from "./frames.js";
import { Outfit, SLOTS } from "./wear.js";

const LIST = [
  { id: "squat", name: "Ночь в музее", Game: MuseumGame, cover: "img/cover-museum.webp", text: "Приседание. Присел, и герой спрятался от камеры охраны. Встал, и он перебежал дальше.", story: "Присел, и герой прячется" },
  { id: "seated", name: "Что клюнуло?", Game: FishingGame, cover: "img/cover-fishing.webp", text: "Разгибание ноги сидя. Выпрямляешь ногу, и герой тянет улов из воды.", story: "Чем прямее нога, тем сильнее тянет герой" },
];
for (const { id, Game, story } of LIST) { GAMES[id] = Game; EXERCISES[id].story = story; }

Store.save = () => {};
Store.addPlayer("Проба", "right");

function start(game, practice) {
  $("gameName").textContent = game.name; $("how").src = `how/${game.id}.svg`;
  return startWorkout({ practice, view: "game", pain: null, only: game.id });
}

// Гардероб: слева герой в выбранном, справа вещи. Наряд меняется сразу
function wardrobe() {
  const slot = ({ id, name, items }) => {
    const row = el("div", { class: "things", role: "group", "aria-label": name });
    const draw = () => row.replaceChildren(...items.map(([item, title]) => button([item ? el("img", { src: `img/wear/icon-${item}.webp`, alt: "" }) : el("i", { class: "none" }), title], () => { Outfit.wear(id, item); draw(); row.querySelector('[aria-pressed="true"]').focus(); }, "", { "aria-pressed": String(Outfit.now[id] === item) })));
    draw(); return el("div", {}, el("h3", {}, name), row);
  };
  return el("section", { class: "panel wardrobe" }, el("canvas", { id: "mirror", role: "img", "aria-label": "Герой в выбранной одежде" }),
    el("div", {}, el("h2", {}, "Одень героя"), ...SLOTS.map(slot), el("p", { class: "small" }, "В рыбалке герой уже выходит в этом. Музей с новой одеждой снимается.")));
}
function drawMirror(time) {
  const canvas = $("mirror"); if (!canvas || $("page").hidden) return;
  const k = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  mirror(canvas.getContext("2d"), w, h, time);
}

// Человек в углу показывает движение, пока игрок готовится. Рисунок смотрит вправо, для левой стороны переворачиваем
function drawHow() {
  const coach = Workout.active?.coach, how = $("how");
  how.hidden = !preparing(coach); how.classList.toggle("left", coach?.side === "left");
}

function menu() {
  const card = (game) => el("li", {}, el("img", { src: game.cover, alt: "" }), el("div", {},
    el("h2", {}, game.name), el("p", {}, game.text),
    EXERCISES[game.id].oneSide ? choice("Какая нога", [["right", "Правая нога"], ["left", "Левая нога"]], Store.player.leg, (leg) => { Store.player.leg = leg; }) : null,
    el("div", { class: "row" }, button("Играть", () => start(game, false), "primary"), button("Без камеры", () => start(game, true)))));
  const phone = choice("Чем снимать", [[false, "Камера этого устройства"], [true, "Телефон снимает, игра здесь"]], Store.data.phone, (on) => { Store.data.phone = on; });
  show("page", null, el("div", { class: "sheet" }, el("header", {}, heading("Проба новых игр")), el("div", { class: "row" }, phone), el("ul", { class: "pick" }, LIST.map(card)), wardrobe(),
    el("p", { class: "small" }, "Это проба: в дневник ничего не записывается. Видео никуда не отправляется. Если больно, остановись.")));
}
Object.assign(go, { home: menu, workout: startWorkout });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  workoutFrame(dt, now); drawLive(dt, now / 1000); drawMirror(now / 1000); drawHow();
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
for (const { Game } of LIST) Game.load();                               // качаем заранее, чтобы игра началась сразу
requestAnimationFrame(frame);
