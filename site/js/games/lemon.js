import { World, Sparks, ease, fixed, heroGoal, holdRing, shape, stroke } from "./world.js";

// Кулак: сжимаешь кулак, и лимон сжимается. Пока держишь, сок наполняет стакан. Ошибся, и сок не течёт.
const DRINKS = [["#ffe04a", "#ffc21a"], ["#ff9b3d", "#f5742a"], ["#b8ee5a", "#86c62f"]];
export class LemonGame {
  constructor(level) { this.world = new World("fist", level); this.p = 0; this.full = 0; this.glass = { x: 0, index: 0 }; this.leaving = null; this.drops = []; this.sparks = new Sparks(); }
  onEvent(event) {
    if (event.type !== "hit") return;
    this.leaving = { x: 0, index: this.glass.index }; this.glass = { x: -1, index: this.glass.index + 1 }; this.full = 0; this.burst = true;
  }

  draw(ctx, w, h, dt, coach) {
    const { world } = this, { color } = world, holding = coach && coach.phase === "work" && coach.step === "hold", sad = coach && coach.mistake, idle = 0.5 - 0.5 * Math.cos(world.time * 1.3);
    this.p = ease(this.p, coach ? heroGoal(coach) : idle, dt, sad ? 5 : 10); world.move(dt, 8);
    const k = Math.min(w / 700, h / 640), cx = w * 0.5, bar = h * 0.86, ly = h * 0.32, pours = holding || (!coach && idle > 0.7);
    this.full = holding ? Math.max(this.full, coach.holdProgress) : coach ? this.full : (0.2 + 0.6 * ((world.time * 0.07) % 1));
    if (sad) this.full = ease(this.full, 0, dt, 1.5);

    world.sky(ctx, w, h, { sunX: 0.2, sunY: 0.26, sunSize: 0.15 });
    world.clouds(ctx, w, h, { count: 3, top: 0.12, bottom: 0.32, size: 0.045, speed: 0.6 });
    const sea = h * 0.6, g = ctx.createLinearGradient(0, sea, 0, bar); g.addColorStop(0, color.water); g.addColorStop(1, color.waterLow);
    world.ridge(ctx, w, h, sea, h * 0.04, color.far, { speed: 0, wave: 3.4 }); ctx.fillStyle = g; ctx.fillRect(0, sea + h * 0.03, w, h);
    for (const [x, m] of [[w * 0.06, 1], [w * 0.95, -1]]) palm(ctx, x, bar, k * 1.1, m, world);
    shape(ctx, "#ffb35c", () => ctx.rect(0, bar, w, h)); shape(ctx, "#e07b2e", () => ctx.rect(0, bar + 22 * k, w, h)); for (let i = 0; i < 9; i += 1) shape(ctx, "#c9631c", () => ctx.rect((i + 0.5) * (w / 9), bar + 22 * k, 5 * k, h));

    this.glass.x = ease(this.glass.x, 0, dt, 5);
    if (this.leaving) { this.leaving.x += dt * 1.3; drawGlass(ctx, cx + this.leaving.x * w * 0.7, bar, k, 1, this.leaving.index, world.time); if (this.leaving.x > 1.2) this.leaving = null; }
    drawGlass(ctx, cx + this.glass.x * w * 0.7, bar, k, this.full, this.glass.index, world.time);
    const [juice] = DRINKS[this.glass.index % 3], mouth = ly + 88 * k * (1 - this.p * 0.15);
    if (pours) { this.next = (this.next || 0) - dt; if (this.next <= 0) { this.next = 0.045; this.drops.push({ x: cx + (Math.random() - 0.5) * 26 * k, y: mouth, v: 60 * k }); } }
    const level = bar - (24 + 118 * this.full) * k;
    this.drops = this.drops.filter((d) => { d.v += 900 * k * dt; d.y += d.v * dt; return d.y < level; });
    for (const d of this.drops) shape(ctx, juice, () => { ctx.moveTo(d.x, d.y - 20 * k); ctx.quadraticCurveTo(d.x + 11 * k, d.y, d.x, d.y + 8 * k); ctx.quadraticCurveTo(d.x - 11 * k, d.y, d.x, d.y - 20 * k); });
    if (holding) holdRing(ctx, cx, ly, 172 * k, coach.holdProgress, 13 * k);
    drawLemon(ctx, cx, ly, k * 1.12, this.p, this.glass.index, sad, world.time);
    if (this.burst) { this.sparks.burst(cx, bar - 120 * k, 26, 300 * k); this.burst = false; }
    this.sparks.draw(ctx, dt); world.weather(ctx, w, h);
  }
}

function drawLemon(ctx, x, y, k, p, index, sad, time) {
  const s = Math.max(0, Math.min(1.05, p)), [light, dark] = DRINKS[index % 3], a = 112 - s * 34, b = 82 + s * 10, shake = s > 0.8 && !sad ? Math.sin(time * 40) * 2 : 0;
  ctx.save(); ctx.translate(x + shake * k, y); ctx.scale(k, k);
  const body = () => { ctx.moveTo(-a - 26, 0); ctx.quadraticCurveTo(-a, -14, -a * 0.8, -b * 0.62); ctx.bezierCurveTo(-a * 0.4, -b * 1.18, a * 0.4, -b * 1.18, a * 0.8, -b * 0.62); ctx.quadraticCurveTo(a, -14, a + 26, 0); ctx.quadraticCurveTo(a, 14, a * 0.8, b * 0.62); ctx.bezierCurveTo(a * 0.4, b * 1.18, -a * 0.4, b * 1.18, -a * 0.8, b * 0.62); ctx.quadraticCurveTo(-a, 14, -a - 26, 0); };
  shape(ctx, light, body); ctx.save(); ctx.beginPath(); body(); ctx.clip();
  shape(ctx, dark, () => ctx.ellipse(10, b * 0.86, a * 1.2, b * 0.5, -0.06, 0, 7)); ctx.globalAlpha = 0.55; shape(ctx, "#ffffff", () => ctx.ellipse(-a * 0.42, -b * 0.58, 30, 13, -0.35, 0, 7)); ctx.restore();
  shape(ctx, "#1fae66", () => { ctx.moveTo(a * 0.2, -b * 0.92); ctx.quadraticCurveTo(a * 0.4, -b * 1.75, a * 1.05, -b * 1.35); ctx.quadraticCurveTo(a * 0.75, -b * 0.8, a * 0.2, -b * 0.92); });
  for (const m of [-1, 1]) {                                                              // глаза: чем сильнее сжали, тем сильнее жмурится
    if (s > 0.7 && !sad) stroke(ctx, "#3a2a00", 8, () => { ctx.moveTo(m * 44, -24); ctx.lineTo(m * 24, -12); ctx.lineTo(m * 44, 0); });
    else { shape(ctx, "#ffffff", () => ctx.ellipse(m * 34, -12, 18, 21 * (1 - s * 0.4), 0, 0, 7)); shape(ctx, "#3a2a00", () => ctx.arc(m * 32, sad ? -4 : -11, 9, 0, 7)); }
    shape(ctx, "#ff8f5a", () => ctx.ellipse(m * 60, 20, 13, 8, 0, 0, 7));
  }
  if (sad) stroke(ctx, "#3a2a00", 7, () => ctx.arc(0, 48, 18, 3.6, 5.8)); else if (s > 0.7) shape(ctx, "#3a2a00", () => ctx.ellipse(0, 30, 13, 16, 0, 0, 7)); else stroke(ctx, "#3a2a00", 7, () => ctx.arc(0, 12, 22, 0.5, 2.64));
  for (const m of [-1, 1]) {                                                              // пальцы, которые сжимают лимон
    ctx.save(); ctx.translate(m * (a + 34 - s * 8), 0);
    for (const [i, q] of [-48, -16, 16, 48].entries()) { stroke(ctx, "#b9744c", 31, () => { ctx.moveTo(m * 60, q); ctx.lineTo(m * (4 - s * 14 + (i % 3 ? 0 : 6)), q * 0.94); }); stroke(ctx, "#f2b48a", 25, () => { ctx.moveTo(m * 60, q); ctx.lineTo(m * (4 - s * 14 + (i % 3 ? 0 : 6)), q * 0.94); }); }
    ctx.restore();
  }
  ctx.restore();
}
function drawGlass(ctx, x, bar, k, full, index, time) {
  const [light, dark] = DRINKS[index % 3], top = 160, wide = (y) => 50 + (y / top) * 16;
  ctx.save(); ctx.translate(x, bar); ctx.scale(k * 1.05, k * 1.05);
  const body = (y) => { ctx.moveTo(-wide(0), 0); ctx.lineTo(-wide(y), -y); ctx.lineTo(wide(y), -y); ctx.lineTo(wide(0), 0); };
  shape(ctx, "rgba(255,255,255,.45)", () => body(top));
  if (full > 0.01) { const y = 12 + 118 * full; shape(ctx, light, () => { ctx.moveTo(-wide(10) + 6, -10); ctx.lineTo(-wide(y) + 6, -y); ctx.quadraticCurveTo(0, -y + Math.sin(time * 6) * 6, wide(y) - 6, -y); ctx.lineTo(wide(10) - 6, -10); }); shape(ctx, dark, () => { ctx.moveTo(wide(10) - 26, -10); ctx.lineTo(wide(y) - 24, -y); ctx.lineTo(wide(y) - 6, -y); ctx.lineTo(wide(10) - 6, -10); }); }
  stroke(ctx, "#ffffff", 7, () => { ctx.moveTo(-wide(top), -top); ctx.lineTo(-wide(0), -3); ctx.lineTo(wide(0), -3); ctx.lineTo(wide(top), -top); });
  stroke(ctx, "#ff4a2e", 10, () => { ctx.moveTo(-14, -30); ctx.lineTo(30, -top - 34); ctx.lineTo(62, -top - 42); });
  ctx.restore();
}
function palm(ctx, x, y, k, m, world) {
  const sway = Math.sin(world.time * 0.8 + x) * 8;
  ctx.save(); ctx.translate(x, y); ctx.scale(k * m, k);
  stroke(ctx, "#8a4b1c", 24, () => { ctx.moveTo(0, 0); ctx.quadraticCurveTo(-6, -150, 40 + sway, -290); });
  for (let i = 0; i < 6; i += 1) { const a = -2.9 + i * 0.52, r = 130 + fixed(i, 8) * 30; shape(ctx, i % 2 ? "#1fae66" : "#12874f", () => { const ex = 40 + sway + Math.cos(a) * r, ey = -290 + Math.sin(a) * r * 0.6 + 50; ctx.moveTo(40 + sway, -290); ctx.quadraticCurveTo(40 + sway + Math.cos(a) * r * 0.5, -290 + Math.sin(a) * r * 0.9 - 26, ex, ey); ctx.quadraticCurveTo(40 + sway + Math.cos(a) * r * 0.4, -290 + Math.sin(a) * r * 0.5 + 16, 40 + sway, -290); }); }
  ctx.restore();
}
