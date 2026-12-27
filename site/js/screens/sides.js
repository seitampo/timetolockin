// Первый вход: выбрать режим. Переключатель идёт влево или вправо, и камера поворачивается к этой стороне комнаты
import { t } from "../i18n.js";
import { HANDHELD, Look, button, el, go, heading, icon, languageChoice, logo, show, storageNotice } from "../dom.js";
import { Turn } from "../turn.js";

export const modes = () => [["game", t`Игровой`], ["serious", t`Серьёзный`]];

// ondone(режим): что открыть дальше
export function openSides(ondone) {
  const box = el("div", { class: "turn" }), about = el("p", { class: "lead", role: "status" }, t`Режим можно поменять в настройках.`);
  const next = button(t`Продолжить`, () => { if (!mode) return; next.disabled = true; turn.go = 1; box.classList.add("in"); setTimeout(ondone, 420, mode); }, "primary", { disabled: true });
  const what = { game: t`Герой, мини-игры и гардероб. Игра идёт, только когда ты делаешь упражнение.`, serious: t`Без героя и игр. Камера считает повторы и говорит, что исправить.` };
  let mode = null, turn = null;
  const pick = (to) => {
    mode = to; turn.to = to === "game" ? -1 : 1; turn.lean = 0; next.disabled = false; about.textContent = what[to]; toggle.dataset.to = to; document.body.dataset.mode = to;                 // вид экрана сразу меняется вместе с выбором
    for (const side of sides) side.setAttribute("aria-pressed", String(side.dataset.side === to));
  };
  const sides = modes().map(([key, name], i) => button(name, () => pick(key), "", { "data-side": key, "aria-pressed": "false", onpointerenter: (e) => { if (e.pointerType === "mouse" && turn.to !== i * 2 - 1) turn.lean = i * 2 - 1; }, onpointerleave: () => { turn.lean = 0; } }));
  const toggle = el("div", { class: "toggle", role: "group", "aria-label": t`Режим`, onkeydown: (e) => { const i = ["ArrowLeft", "ArrowRight"].indexOf(e.key); if (i >= 0) { pick(sides[i].dataset.side); sides[i].focus(); } } }, el("i", { "aria-hidden": "true" }), sides);

  Look.now = null;
  show("sides", null, box, el("div", { class: "above" }, logo(), el("div", { class: "row" }, HANDHELD ? null : button([icon("qr"), t`Показать QR для телефона`], go.screen, "dark"), languageChoice())),
    el("div", { class: "pick" }, el("div", {}, heading(t`Как хочешь заниматься?`), about), toggle, next, storageNotice()));
  turn = new Turn(box);
  // По самой картинке можно провести пальцем
  let from = null;
  box.addEventListener("pointerdown", (e) => { from = e.clientX; });
  box.addEventListener("pointerup", (e) => { const moved = e.clientX - from; if (from !== null) pick((Math.abs(moved) > 30 ? moved > 0 : e.clientX < innerWidth / 2) ? "game" : "serious"); from = null; });
}
