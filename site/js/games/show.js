import { ease, shape, stroke } from "./world.js";
import { mannequinPose } from "../mannequin.js";

export const FIELD = { seated: "#ffc21a", raise: "#2f6df6", squat: "#0c8f62" };          // цвет упражнения, один на все экраны
const SLIPS = { lean_back: { lean: 24 }, hip_lift: { hipLift: 18 }, knee_bend: { knee: 40 }, lean_forward: { lean: 26 }, heels_up: { heel: 24 } };

// Без игры: человечек показывает движение, а белый контур повторяет твоё. Правила те же.
export class ShowView {
  constructor(exercise, side) { this.exercise = exercise; this.mirror = side === "right"; this.guide = 0; this.p = 0; }
  onEvent() {}

  draw(ctx, w, h, dt, coach) {
    if (coach) this.mirror = coach.side === "right";                                     // как в зеркале
    const going = coach && coach.phase === "work" && coach.step !== "back";
    this.guide = ease(this.guide, going ? 1 : 0, dt, 2); this.p = ease(this.p, coach && coach.range ? Math.max(0, Math.min(1.1, coach.progress)) : 0, dt, 10);
    ctx.fillStyle = FIELD[this.exercise]; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "rgba(10,15,40,.14)"; ctx.fillRect(0, h * 0.82, w, h);
    const size = Math.min(h / 3.7, w / 4.4), at = mannequinPlace(this.exercise, w * 0.5, h * 0.84, size, this.mirror);
    if (coach && coach.range) drawMannequin(ctx, this.exercise, this.p, at, size, { mirror: this.mirror, ghost: true, slip: SLIPS[coach.mistake] || {} });
    drawMannequin(ctx, this.exercise, this.guide, at, size, { mirror: this.mirror });
  }
}

// Куда поставить человечка, чтобы он оказался посередине и стоял на полу
export function mannequinPlace(exercise, x, floor, size, mirror = false) {
  const m = mirror ? -1 : 1;
  if (exercise === "seated") return { x: x - 0.3 * size * m, y: floor - 0.98 * size };
  if (exercise === "raise") return { x: x - 0.15 * size * m, y: floor - 0.24 * size };
  return { x: x - 0.02 * size * m, y: floor - 0.12 * size };
}

// at это место таза (для приседа место стопы), size это длина туловища в пикселях
export function drawMannequin(ctx, exercise, p, at, size, { mirror = false, slip = {}, ghost = false } = {}) {
  const j = mannequinPose(exercise, Math.max(-0.05, Math.min(1.15, p)), slip);
  ctx.save(); ctx.translate(at.x, at.y); ctx.scale(mirror ? -size : size, size);
  const line = (names, width, color) => stroke(ctx, color, width, () => names.forEach((n) => { const q = typeof n === "string" ? j[n] : n; ctx.lineTo(q.x, q.y); }));
  const mix = (a, b, t) => ({ x: j[a].x + (j[b].x - j[a].x) * t, y: j[a].y + (j[b].y - j[a].y) * t });
  if (ghost) { ctx.globalAlpha = 0.6; line(["shoulder", "hip"], 0.5, "#ffffff"); line(["hip", "knee", "ankle"], 0.4, "#ffffff"); line(["ankle", "toe"], 0.26, "#ffffff"); ctx.restore(); return; }
  const skin = "#f2b48a", farSkin = "#c98a63", shirt = "#ffffff", shorts = "#111736", farShorts = "#2b3360", shoe = "#ff5a36", farShoe = "#c23417", prop = "rgba(17,23,54,.55)";
  if (exercise === "seated") { line([{ x: -0.38, y: -0.8 }, { x: -0.38, y: 0.98 }], 0.1, prop); line([{ x: -0.38, y: 0.22 }, { x: 0.5, y: 0.22 }, { x: 0.5, y: 0.98 }], 0.1, prop); }
  if (exercise === "raise") shape(ctx, prop, () => ctx.roundRect(-1.75, 0.17, 3.75, 0.09, 0.04));
  line(["farKnee", "farAnkle"], 0.2, farSkin); line(["hip", "farKnee"], 0.28, farShorts); line(["farAnkle", "farToe"], 0.15, farShoe);
  line(["shoulder", "hip"], 0.42, shirt); line(["knee", "ankle"], 0.21, skin); line(["hip", "knee"], 0.3, skin); line(["hip", mix("hip", "knee", 0.7)], 0.33, shorts);
  line(["ankle", "toe"], 0.16, shoe); line(["heel", "ankle"], 0.14, shoe);
  line(["shoulder", "head"], 0.15, skin); line(["shoulder", "elbow", "wrist"], 0.13, skin); line(["shoulder", mix("shoulder", "elbow", 0.5)], 0.19, "#dfe5f5");
  ctx.translate(j.head.x, j.head.y); ctx.rotate(Math.atan2(j.head.y - j.shoulder.y, j.head.x - j.shoulder.x) + Math.PI / 2);
  shape(ctx, skin, () => { ctx.arc(0, 0, 0.21, 0, 7); ctx.arc(0.2, 0.03, 0.045, 0, 7); });
  shape(ctx, "#111736", () => { ctx.arc(-0.02, -0.02, 0.228, 2.5, 5.85); ctx.quadraticCurveTo(0.03, -0.1, -0.05, 0.03); }); shape(ctx, "#111736", () => ctx.arc(0.1, 0, 0.024, 0, 7));
  ctx.restore();
}
