// Маленькие живые игры на экранах. Их перерисовывает главный цикл в main.js.
import { GAMES } from "./games/index.js";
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
