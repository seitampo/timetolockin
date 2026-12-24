// Живые картинки на экранах: человечки и маленькие игры. Их перерисовывает главный цикл в main.js.
import { GAMES, FIELD, drawHand, drawMannequin, handPlace, isHand, mannequinPlace } from "./games/index.js";
import { el } from "./dom.js";

const live = [];
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

// Подгоняет canvas под его размер на экране и возвращает кисть, либо null, если рисовать негде
export function fit(canvas, maxRatio = 1.5) {
  const ratio = Math.min(maxRatio, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return null;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
  const ctx = canvas.getContext("2d"); ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { ctx, w, h };
}

// Человечек сам показывает упражнение. Картинка с камеры зеркальная, поэтому при работе правой стороной он повёрнут влево (mirror)
export function drawFigure(ctx, w, h, exercise, time, mirror) {
  const t = (time % 4.6) / 4.6, wave = t < 0.3 ? t / 0.3 : t < 0.6 ? 1 : t < 0.88 ? 1 - (t - 0.6) / 0.28 : 0, p = wave * wave * (3 - 2 * wave);
  const [tall, wide] = { seated: [3.15, 2.9], raise: [2.4, 4.2], squat: [3.95, 2.6], arm_side: [3.95, 3.6], arm_back: [3.95, 2.6], fist: [2.7, 2.4], pinch: [2.7, 2.4] }[exercise], size = Math.min(h / tall, w / wide);
  ctx.fillStyle = FIELD[exercise]; ctx.fillRect(0, 0, w, h);
  if (isHand(exercise)) return drawHand(ctx, exercise, p, handPlace(w / 2, h * 0.93, size), size, { mirror, part: Math.floor(time / 4.6) % 4 });
  drawMannequin(ctx, exercise, p, mannequinPlace(exercise, w / 2, h * 0.93, size, mirror), size, { mirror });
}

export function figure(exercise, mirror) {
  const canvas = el("canvas", { class: "figure", "aria-hidden": "true" });
  live.push({ canvas, draw: (ctx, w, h, dt, time) => drawFigure(ctx, w, h, exercise, calm.matches ? 2 : time, mirror) });
  return canvas;
}
export function miniGame(exercise, level) {
  const canvas = el("canvas", { "aria-hidden": "true" }), game = new GAMES[exercise](level); game.world.time = 1;
  live.push({ canvas, draw: (ctx, w, h, dt) => game.draw(ctx, w, h, calm.matches ? 0 : dt, null) });
  return canvas;
}
export function drawLive(dt, time) {
  for (let i = live.length - 1; i >= 0; i -= 1) {
    if (!live[i].canvas.isConnected) { live.splice(i, 1); continue; }                    // экран сменился, картинка больше не нужна
    const area = fit(live[i].canvas); if (area) live[i].draw(area.ctx, area.w, area.h, dt, time);
  }
}
