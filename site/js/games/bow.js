import { World, Sparks, ease, fixed, heroGoal, holdRing, shape, stroke } from "./world.js";

// Рука назад: рука натягивает лук. Подержал, и стрела летит в мишень. Ошибся, и тетива ослабла.
export class BowGame {
  constructor(level) { this.world = new World("arm_back", level); this.p = 0; this.sparks = new Sparks(); this.stuck = []; this.flying = null; this.empty = false; this.wobble = 0; this.demo = 0; }
  onEvent(event) {
    if (event.type === "hit") { this.flying = 0; this.empty = true; }
    if (event.type === "up" || event.type === "ready") this.empty = false;
  }

  draw(ctx, w, h, dt, coach) {
    const { world } = this, { color } = world, holding = coach && coach.phase === "work" && coach.step === "hold", sad = coach && coach.mistake;
    if (!coach) this._demo(dt);
    this.p = ease(this.p, coach ? (this.empty ? 0 : heroGoal(coach)) : this.demo < 2.4 ? Math.min(1, this.demo / 1.6) : 0, dt, this.empty || (!coach && this.demo > 2.4) ? 30 : 9); world.move(dt, 8);
    const k = Math.min(w / 860, h / 640), y = h * 0.52, x = w * 0.33, tx = w * 0.82, ground = h * 0.8;

    world.sky(ctx, w, h, { sunX: 0.56, sunY: 0.32, sunSize: 0.18 });
    world.clouds(ctx, w, h, { count: 4, top: 0.1, bottom: 0.34, size: 0.045, speed: 0.5 });
    world.ridge(ctx, w, h, h * 0.68, h * 0.06, color.far, { speed: 0, wave: 3.2 }); this._trees(ctx, w, h * 0.77, k, color.mid);
    shape(ctx, color.near, () => ctx.rect(0, ground - 6 * k, w, h)); world.ridge(ctx, w, h, ground, h * 0.012, color.near, { speed: 0, wave: 7, salt: 1 });

    this.wobble = Math.max(0, this.wobble - dt * 2);
    drawTarget(ctx, tx, y, ground, k, Math.sin(this.wobble * 22) * this.wobble * 0.07, this.stuck);
    const pull = this.p * 150;
    if (holding) holdRing(ctx, x - 30 * k, y, 205 * k, coach.holdProgress, 13 * k);
    drawBow(ctx, x, y, k * 1.12, pull, !this.empty && this.flying === null, sad ? 0.16 + Math.sin(world.time * 16) * 0.03 : 0);
    if (this.flying !== null) {
      this.flying += dt / 0.32; const from = x + 20 * k, to = tx - 34 * k, t = Math.min(1, this.flying);
      drawArrow(ctx, from + (to - from) * t, y - Math.sin(Math.PI * t) * 16 * k, k * 1.12);
      if (t >= 1) { this.flying = null; this.wobble = 1; this.stuck = [...this.stuck.slice(-4), { a: this.stuck.length * 2.4 + world.time, r: 8 + 26 * fixed(Math.round(world.time * 10), 5) }]; this.sparks.burst(tx - 20 * k, y, 24, 300 * k); }
    }
    this.sparks.draw(ctx, dt); world.weather(ctx, w, h);
  }
  _demo(dt) { const before = this.demo; this.demo = (this.demo + dt) % 4.2; if (before < 2.4 && this.demo >= 2.4) { this.flying = 0; this.empty = true; } if (this.demo < before) this.empty = false; }

  _trees(ctx, w, y, k, color) {
    shape(ctx, color, () => {
      for (let i = 0; i * 62 * k < w + 60 * k; i += 1) { const x = i * 62 * k, tall = (90 + fixed(i, 33) * 130) * k, wide = (34 + fixed(i, 34) * 22) * k; ctx.moveTo(x - wide, y); ctx.quadraticCurveTo(x - wide * 0.2, y - tall * 0.5, x, y - tall); ctx.quadraticCurveTo(x + wide * 0.2, y - tall * 0.5, x + wide, y); }
      ctx.rect(0, y - 2, w, 80 * k);
    });
  }
}

function drawArrow(ctx, x, y, k, turn = 0) {                                             // x, y это остриё
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(turn);
  stroke(ctx, "#ffe9c4", 8, () => { ctx.moveTo(-14, 0); ctx.lineTo(-196, 0); });
  shape(ctx, "#ffffff", () => { ctx.moveTo(10, 0); ctx.lineTo(-24, -15); ctx.lineTo(-16, 0); ctx.lineTo(-24, 15); });
  for (const m of [-1, 1]) shape(ctx, m > 0 ? "#d92c4a" : "#ff5a6e", () => { ctx.moveTo(-150, 0); ctx.lineTo(-172, m * 17); ctx.lineTo(-212, m * 17); ctx.lineTo(-192, 0); });
  ctx.restore();
}
// Лук стоит на месте, тетива и стрела отходят назад на pull
function drawBow(ctx, x, y, k, pull, arrow, droop) {
  const bend = pull * 0.16, tipX = -34 - bend, tipY = 168 - bend * 0.7;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(droop);
  stroke(ctx, "#ffffff", 5, () => { ctx.moveTo(tipX, -tipY); ctx.lineTo(tipX - pull, 0); ctx.lineTo(tipX, tipY); });
  const limb = () => { ctx.moveTo(tipX, -tipY); ctx.quadraticCurveTo(-4, -130, 8, -84); ctx.quadraticCurveTo(34, -40, 14, 0); ctx.quadraticCurveTo(34, 40, 8, 84); ctx.quadraticCurveTo(-4, 130, tipX, tipY); };
  stroke(ctx, "#8a3b12", 25, limb); stroke(ctx, "#ff9b1a", 15, limb);
  stroke(ctx, "#111736", 27, () => { ctx.moveTo(18, -24); ctx.lineTo(18, 24); });
  if (arrow) drawArrow(ctx, tipX - pull + 200, 0, 1);
  shape(ctx, "#f2b48a", () => ctx.arc(tipX - pull - 2, 0, 17, 0, 7)); shape(ctx, "#ffcfa8", () => ctx.arc(tipX - pull - 5, -5, 8, 0, 7));
  ctx.restore();
}
function drawTarget(ctx, x, y, ground, k, tilt, stuck) {
  ctx.save(); ctx.translate(x, ground); ctx.rotate(tilt); ctx.translate(0, y - ground); ctx.scale(k, k);
  const foot = (ground - y) / k;
  for (const m of [-1, 1]) stroke(ctx, "#8a3b12", 14, () => { ctx.moveTo(m * 20, 40); ctx.lineTo(m * 62, foot); });
  for (const [r, c] of [[122, "#ffffff"], [98, "#ff4a5e"], [74, "#ffffff"], [50, "#ff4a5e"], [26, "#ffd23c"]]) shape(ctx, c, () => ctx.ellipse(0, 0, r * 0.62, r, 0, 0, 7));
  for (const { a, r } of stuck) drawArrow(ctx, 8 + Math.cos(a) * r * 0.6, Math.sin(a) * r, 0.8, Math.sin(a * 3) * 0.05);
  ctx.restore();
}
