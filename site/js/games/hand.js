import { shape, stroke } from "./world.js";
import { handPose } from "../mannequin.js";
import { EXERCISES } from "../exercises.js";
import { FINGERS, HAND } from "../geometry.js";

export const isHand = (exercise) => EXERCISES[exercise].body === "hand";
export const handPlace = (x, floor, size) => ({ x, y: floor - 0.2 * size });

const WIDTH = { thumb: 0.25, index: 0.225, middle: 0.235, ring: 0.225, pinky: 0.195 };

// Кисть ладонью к нам. at это место запястья, size длина ладони в пикселях. part: какой палец сейчас подсвечен (в касаниях)
export function drawHand(ctx, exercise, p, at, size, { mirror = false, part = 0, slip = {}, ghost = false } = {}) {
  const j = handPose(exercise, Math.max(0, Math.min(1.05, p)), { part, ...slip }), bright = exercise === "pinch" ? FINGERS[part] : null;
  const [skin, edge, light, sleeve] = ghost ? ["#ffffff", "rgba(17,23,54,.35)", "#ffffff", "rgba(255,255,255,.7)"] : ["#f2b48a", "#b9744c", "#ffcfa8", "#111736"];
  ctx.save(); ctx.translate(at.x, at.y); ctx.scale(mirror ? -size : size, size);
  stroke(ctx, sleeve, 0.62, () => { ctx.moveTo(-0.02, 0.32); ctx.lineTo(-0.02, 0.6); });
  const palm = () => { ctx.moveTo(-0.27, 0.12); ctx.quadraticCurveTo(-0.6, -0.4, -0.5, -0.8); ctx.lineTo(0.4, -0.95); ctx.quadraticCurveTo(0.56, -0.5, 0.26, 0.12); ctx.closePath(); };
  const tilt = (slip.tilt || 0) / 57.3; ctx.rotate(tilt);
  stroke(ctx, edge, 0.14, palm); stroke(ctx, skin, 0.06, palm); shape(ctx, skin, palm); ctx.rotate(-tilt);
  // Рисуем части пальцев от дальних к ближним, у каждой тёмный край: так видно, что согнутый палец лежит на ладони
  const parts = Object.entries(HAND).flatMap(([name, points]) => [0, 1, 2].map((i) => ({ name, i, a: j[points[i]], b: j[points[i + 1]] }))).sort((q, r) => r.a.z + r.b.z - q.a.z - q.b.z);
  for (const { name, i, a, b } of parts) {
    const width = WIDTH[name] * (1 - i * 0.05), draw = () => { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); };
    stroke(ctx, edge, width + 0.06, draw); stroke(ctx, skin, width, draw);
    if (i < 2) stroke(ctx, skin, width, () => { ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, b.y); });
    if (i === 2) stroke(ctx, name === bright || (bright && name === "thumb") ? "#ffe04a" : light, width * 0.62, () => { ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + (a.x - b.x) * 0.2, b.y + (a.y - b.y) * 0.2); });
  }
  ctx.restore();
}
