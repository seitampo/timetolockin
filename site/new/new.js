// Проба новых игр отдельной страницей. Занятие ведёт тот же код, что и в приложении (workout.js),
// здесь меняются только картинки игр и меню. Дневник не трогаем: играет временный человек, и ничего не сохраняется.
import { $, button, choice, el, go, heading, show } from "../js/dom.js";
import { EXERCISES } from "../js/exercises.js";
import { drawLive } from "../js/live.js";
import { Store } from "../js/storage.js";
import { Practice, Workout, finishWorkout, startWorkout, toggleMute, workoutFrame } from "../js/workout.js";
import { MuseumGame } from "./museum.js";
import { FishingGame } from "./fishing.js";
import { CraneGame } from "./crane.js";
import { ClawGame } from "./claw.js";
import { HelicopterGame } from "./helicopter.js";
import { SlingshotGame } from "./slingshot.js";
import { OrchestraGame } from "./orchestra.js";
import { preparing } from "./frames.js";

const LIST = [
  { id: "squat", name: "Ночь в музее", Game: MuseumGame, cover: "img/cover-museum.webp", text: "Приседание. Присел, и герой спрятался от камеры охраны. Встал, и он перебежал дальше." },
  { id: "seated", name: "Что клюнуло?", Game: FishingGame, cover: "img/cover-fishing.webp", text: "Разгибание ноги сидя. Выпрямляешь ногу, и герой тянет улов из воды." },
  { id: "raise", name: "Переезд на кране", Game: CraneGame, cover: "img/cover-crane.webp", text: "Подъём прямой ноги лёжа. Поднимаешь ногу, и кран поднимает вещь к окну. Держишь, и герой затаскивает её в комнату." },
  { id: "fist", name: "Автомат с игрушками", how: false, Game: ClawGame, cover: "img/cover-claw.webp", text: "Кулак. Сжал кулак, и клешня взяла игрушку. Раскрыл ладонь, и она упала в лоток." },
  { id: "arm_side", name: "Спасатель", Game: HelicopterGame, cover: "img/cover-helicopter.webp", text: "Рука в сторону. Поднял руку, и вертолёт взлетел. Держишь, и кот переходит с крыши в кабину." },
  { id: "arm_back", name: "Рогатка", how: false, Game: SlingshotGame, cover: "img/cover-slingshot.webp", text: "Рука назад. Отвёл руку, и рогатка натянулась. Держишь, пока не загорятся все лампочки, и мяч сбивает банку." },
  { id: "pinch", name: "Оркестр", how: false, Game: OrchestraGame, cover: "img/cover-orchestra.webp", text: "Касания пальцев. Коснулся пальца, и герой прыгнул на клавишу. Она звучит, а над ней просыпается музыкант." },
];

// Наряд герой берёт из гардероба приложения, и только те вещи, что открыты по дневнику
Store.load(); const owner = Store.player;
Store.save = () => {}; Store.data = { players: [], current: null, muted: Store.data.muted, phone: false };
Store.addPlayer("Проба", "right"); Store.player.sessions = owner?.sessions ?? [];

let shown = true;                                                        // к кулаку и к руке назад рисунка движения пока нет
function start(game, practice) {
  $("gameName").textContent = game.name; shown = game.how !== false; if (shown) $("how").src = `how/${game.id}.svg`;
  return startWorkout({ practice, view: "game", pain: null, only: game.id });
}

// Человек в углу показывает движение, пока игрок готовится. Рисунок смотрит вправо, для левой стороны переворачиваем
function drawHow() {
  const coach = Workout.active?.coach, how = $("how");
  how.hidden = !preparing(coach) || !shown; how.classList.toggle("left", coach?.side === "left");
}

function menu() {
  const card = (game) => el("li", {}, el("img", { src: game.cover, alt: "" }), el("div", {},
    el("h2", {}, game.name), el("p", {}, game.text),
    EXERCISES[game.id].body === "hand" || ["arm_side", "arm_back"].includes(game.id) ? choice("Какая рука", [["right", "Правая рука"], ["left", "Левая рука"]], Store.player.arm, (arm) => { Store.player.arm = arm; })
      : EXERCISES[game.id].oneSide ? choice("Какая нога", [["right", "Правая нога"], ["left", "Левая нога"]], Store.player.leg, (leg) => { Store.player.leg = leg; }) : null,
    el("div", { class: "row" }, button("Играть", () => start(game, false), "primary"), button("Без камеры", () => start(game, true)))));
  const phone = choice("Чем снимать", [[false, "Камера этого устройства"], [true, "Телефон снимает, игра здесь"]], Store.data.phone, (on) => { Store.data.phone = on; });
  show("page", null, el("div", { class: "sheet" }, el("header", {}, heading("Проба новых игр")), el("div", { class: "row" }, phone), el("ul", { class: "pick" }, LIST.map(card)),
    el("p", { class: "small" }, "Это проба: в дневник ничего не записывается. Видео никуда не отправляется. Если больно, остановись.")));
}
Object.assign(go, { home: menu, workout: startWorkout });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  workoutFrame(dt, now); drawLive(dt, now / 1000); drawHow();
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
LIST.reduce((before, { Game }) => before.then(() => Game.fetch()), Promise.resolve());       // качаем заранее, чтобы игра началась сразу. Распаковывается только та, что выбрали
requestAnimationFrame(frame);
