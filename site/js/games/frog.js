import { World, Sparks, ease, fixed, heroGoal, holdRing, shape, stroke } from "./world.js";

// Приседание: лягушка приседает вместе с тобой и прыгает на лист выше, когда ты встал. Ошибся, и прыжка нет.
export class FrogGame {
  constructor(level) { this.world = new World("squat", level); this.p = 0; this.sparks = new Sparks(); this.leaf = 0; this.jump = null; this.view = 0; this.shake = 0; }

  onEvent(event) {
    if (event.type === "rep") this.jump = 0;
    if (event.type === "fail") this.shake = 1;
  }
  _spot(w, h, k, index) { return { x: w * 0.5 + (index % 2 ? 1 : -1) * 105 * k, y: h * 0.74 - index * h * 0.3 }; }

  draw(ctx, w, h, dt, coach) {
    const { world } = this, k = Math.min(w / 760, h / 620), step = h * 0.3;
    this.p = ease(this.p, coach ? heroGoal(coach) : 0.35 - 0.35 * Math.cos(world.time * 1.6), dt, 10); world.move(dt, 6); this.shake = Math.max(0, this.shake - dt * 1.6);
    let at = this._spot(w, h, k, this.leaf), air = 0;
    if (this.jump !== null) {
      this.jump += dt / 0.75; const next = this._spot(w, h, k, this.leaf + 1), t = Math.min(1, this.jump);
      at = { x: at.x + (next.x - at.x) * t, y: at.y + (next.y - at.y) * t - Math.sin(Math.PI * t) * h * 0.14 }; air = Math.sin(Math.PI * t);
      if (t >= 1) { this.leaf += 1; this.jump = null; this.landed = 1; at = next; this.sparks.burst(at.x, at.y + this.view * step - 40 * k, 18, 260 * k); }
    }
    this.view = ease(this.view, this.leaf + (this.jump !== null ? 0.7 : 0), dt, 2.6);
    const lift = this.view * step;

    world.sky(ctx, w, h, { sunX: 0.28, sunY: 0.26, sunSize: 0.17 });
    this._jungle(ctx, w, h, lift * 0.12, world.color.far, 0.62, 5, k); this._jungle(ctx, w, h, lift * 0.25, world.color.mid, 0.74, 6, k);
    ctx.save(); ctx.translate(0, lift);
    const g = ctx.createLinearGradient(0, h * 0.84, 0, h * 1.1); g.addColorStop(0, world.color.water); g.addColorStop(1, world.color.waterLow); ctx.fillStyle = g; ctx.fillRect(0, h * 0.84, w, h * 1.5);
    const first = Math.max(0, Math.floor(this.view) - 2);
    this._stem(ctx, w, h, k, step, first);
    for (let i = first + 5; i >= first; i -= 1) this._leaf(ctx, w, h, k, i, i === this.leaf && this.jump === null ? this.landed || 0 : 0);
    this.landed = Math.max(0, (this.landed || 0) - dt * 3);
    const holding = coach && coach.phase === "work" && !coach.mistake && (coach.step === "hold" || (coach.step === "back" && coach.attempt));
    if (holding) holdRing(ctx, at.x, at.y - 78 * k, 150 * k, coach.holdProgress, 12 * k);
    drawFrog(ctx, at.x + Math.sin(this.shake * 30) * this.shake * 14 * k, at.y, k * 1.15, this.p, air, world.time, coach && coach.mistake);
    ctx.restore();
    this._reeds(ctx, w, h, k, lift);
    this.sparks.draw(ctx, dt); world.weather(ctx, w, h);
  }

  // Крупные круглые листья позади
  _jungle(ctx, w, h, lift, color, base, count, k) {
    shape(ctx, color, () => {
      ctx.rect(0, h * (base + 0.12) + lift, w, h);
      for (let i = 0; i <= count; i += 1) { const x = (i / count) * w, r = (110 + fixed(i, 60 + count) * 120) * k, y = h * (base + 0.12) + lift - fixed(i, 70 + count) * 130 * k; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); }
    });
  }
  _stem(ctx, w, h, k, step, first) {
    const at = (y) => w * 0.5 + Math.sin((y / step) * Math.PI) * 24 * k, from = h * 1.3 - Math.max(0, first - 1) * step, to = h * 0.74 - (first + 6) * step;
    for (const [color, width] of [["#0a7a4d", 34], ["#1fae66", 20]]) stroke(ctx, color, width * k, () => { for (let y = from; y > to; y -= 18) ctx.lineTo(at(y), y); });
  }
  _leaf(ctx, w, h, k, index, dip) {
    const at = this._spot(w, h, k, index), y = at.y + 10 * k + dip * 10 * k, light = index % 2 ? "#b8ee5a" : "#8fe06a", dark = index % 2 ? "#6fb52a" : "#46a83c";
    shape(ctx, dark, () => ctx.ellipse(at.x, y + 14 * k, 176 * k, 34 * k, 0, 0, 7)); shape(ctx, light, () => ctx.ellipse(at.x, y, 176 * k, 32 * k, 0, 0, 7));
    stroke(ctx, dark, 4 * k, () => { ctx.moveTo(at.x - 140 * k, y); ctx.quadraticCurveTo(at.x, y + 14 * k, at.x + 140 * k, y); });
    if (index % 3 !== 1) return;
    const fx = at.x + 132 * k, fy = y - 26 * k;
    for (let i = 0; i < 6; i += 1) shape(ctx, i % 2 ? "#ff6fa3" : "#ff8fba", () => ctx.ellipse(fx + Math.cos(i * 1.047) * 18 * k, fy + Math.sin(i * 1.047) * 14 * k, 16 * k, 12 * k, i * 1.047, 0, 7));
    shape(ctx, "#ffd23c", () => ctx.arc(fx, fy, 10 * k, 0, 7));
  }
  _reeds(ctx, w, h, k, lift) {
    if (lift > h) return;
    for (let i = 0; i < 9; i += 1) {
      const side = i % 2 ? 1 : -1, x = side > 0 ? w - fixed(i, 71) * w * 0.17 : fixed(i, 71) * w * 0.17, tall = (190 + fixed(i, 72) * 230) * k, sway = Math.sin(this.world.time * 0.9 + i) * 12 * k, y = h * 1.02 + lift;
      stroke(ctx, this.world.color.near, 13 * k, () => { ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y - tall * 0.6, x + sway, y - tall); });
      if (i % 3 === 0) stroke(ctx, "#ff8a1f", 26 * k, () => { ctx.moveTo(x + sway * 0.8, y - tall); ctx.lineTo(x + sway, y - tall - 52 * k); });
    }
  }
}

function drawFrog(ctx, x, y, k, squat, air, time, sad) {
  const s = Math.max(0, Math.min(1.1, squat)) * (1 - air), green = "#e6f23a", dark = "#a9b800", ink = "#123a2a", blink = Math.sin(time * 1.3) > 0.985 ? 0.12 : 1;
  const top = -(134 - s * 48 + air * 34), wide = 74 + s * 16 - air * 8;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  for (const m of [-1, 1]) {                                                             // задние лапы: сложены, а в прыжке вытянуты
    if (air > 0.05) stroke(ctx, dark, 26, () => { ctx.moveTo(m * 40, -34); ctx.lineTo(m * (62 - air * 14), 2 + air * 22); ctx.lineTo(m * (50 + air * 10), 24 + air * 46); });
    else { shape(ctx, dark, () => ctx.ellipse(m * (wide - 2 + s * 14), -30, 40 + s * 8, 34 - s * 2, m * 0.5, 0, 7)); shape(ctx, dark, () => ctx.ellipse(m * (wide + 20 + s * 12), -4, 34, 10, 0, 0, 7)); }
  }
  const body = () => { ctx.moveTo(-wide, -26); ctx.bezierCurveTo(-wide - 6, top + 18, -56, top, 0, top); ctx.bezierCurveTo(56, top, wide + 6, top + 18, wide, -26); ctx.bezierCurveTo(wide - 8, 4, -wide + 8, 4, -wide, -26); };
  shape(ctx, green, body);
  ctx.save(); ctx.beginPath(); body(); ctx.clip(); shape(ctx, "#fbffd0", () => ctx.ellipse(0, -10, wide * 0.72, 46 - s * 8, 0, 0, 7)); shape(ctx, "rgba(120,135,0,.3)", () => ctx.ellipse(wide * 0.75, -40, 40, 90, 0.2, 0, 7)); ctx.restore();
  for (const m of [-1, 1]) {
    stroke(ctx, green, 19, () => { ctx.moveTo(m * 30, -36); ctx.lineTo(m * (30 + air * 46), -6 - air * 62); }); if (air < 0.05) shape(ctx, green, () => ctx.ellipse(m * 34, -3, 20, 8, 0, 0, 7));
    shape(ctx, green, () => ctx.arc(m * 40, top + 4, 27, 0, 7)); shape(ctx, "#ffffff", () => ctx.arc(m * 40, top + 1, 19, 0, 7));
    shape(ctx, ink, () => ctx.ellipse(m * 37, top + (sad ? 7 : -air * 5 + s * 4), 10, 11 * blink, 0, 0, 7)); shape(ctx, "#ffffff", () => ctx.arc(m * 37 + 3, top - 4 + (sad ? 6 : s * 4), 3.4 * blink, 0, 7));
    shape(ctx, "#ff8fba", () => ctx.ellipse(m * 54, top + 48, 11, 7, 0, 0, 7));
  }
  stroke(ctx, ink, 6, () => (sad ? ctx.arc(0, top + 66, 20, 3.7, 5.7) : ctx.arc(0, top + 36, 26, 0.45, 2.7)));
  ctx.restore();
}
