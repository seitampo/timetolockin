import { World, Sparks, drawStar, ease, heroGoal, holdRing, shape, stroke } from "./world.js";

// Разгибание сидя: чем выше нога, тем выше птица. Держишь, и она собирает звёзды. Ошибся, и птица падает к облакам.
export class FlightGame {
  constructor(level) { this.world = new World("seated", level); this.p = 0; this.speed = 80; this.sparks = new Sparks(); this.pop = 0; }

  onEvent(event) {
    if (event.type === "second" || event.type === "hit") this.pop = 1;
    if (event.type === "hit") this.burst = 22;
  }

  draw(ctx, w, h, dt, coach) {
    const { world } = this, work = coach && coach.phase === "work", holding = work && coach.step === "hold", target = heroGoal(coach);
    this.p = ease(this.p, coach ? target : 0.55 + 0.16 * Math.sin(world.time * 0.8), dt, coach && coach.mistake ? 3.5 : coach ? 9 : 2);
    this.speed = ease(this.speed, coach && coach.mistake ? 25 : holding ? 420 : 100 + this.p * 140, dt, 3); world.move(dt, this.speed);
    const k = Math.min(w / 760, h / 620), x = w * (coach ? 0.4 : 0.48), level = (p) => h * (0.7 - 0.42 * p), y = level(this.p) + Math.sin(world.time * 2.2) * 5 * k;

    world.sky(ctx, w, h, { sunX: 0.8, sunY: 0.3, sunSize: 0.23 });
    world.clouds(ctx, w, h, { count: 4, top: 0.12, bottom: 0.42, size: 0.045, speed: 0.1 });
    world.ridge(ctx, w, h, h * 0.76, h * 0.07, world.color.far, { speed: 0.12, wave: 3.4 });
    world.ridge(ctx, w, h, h * 0.84, h * 0.06, world.color.mid, { speed: 0.24, wave: 4.4, salt: 2 });
    if (work && !coach.mistake) this._stars(ctx, w, x, level(1), k, holding);
    if (holding) holdRing(ctx, x, y, 118 * k, coach.holdProgress, 11 * k);
    if (this.burst) { this.sparks.burst(x + 40 * k, y, this.burst, 300 * k); this.burst = 0; }
    this.sparks.draw(ctx, dt, this.speed * 0.4);
    drawBird(ctx, x, y, k * (1.12 + this.pop * 0.08), world.time, holding || this.p > 0.5, coach && coach.mistake ? 0.55 : coach ? (target - this.p) * -1.2 : -0.06, coach && coach.mistake);
    this.pop = Math.max(0, this.pop - dt * 3);
    const unit = Math.min(h, w * 1.1) * 0.12, span = unit * 3.4, shift = (world.distance * 0.7) % span;      // море облаков впереди
    for (let i = -1; i * span - shift < w + span; i += 1) world.cloud(ctx, i * span - shift + unit, h * 1.05, unit * (i % 2 ? 1.1 : 0.9));
    world.weather(ctx, w, h);
  }

  // Дорожка звёзд на высоте личной цели
  _stars(ctx, w, x0, y, k, holding) {
    const gap = 96 * k, shift = holding ? (this.world.distance * 0.5) % gap : 0;
    for (let i = 0; x0 + 150 * k + i * gap - shift < w + gap; i += 1) drawStar(ctx, x0 + 150 * k + i * gap - shift, y + Math.sin(this.world.time * 2 + i) * 5 * k, (holding ? 20 : 15) * k, this.world.time * 0.6 + i);
  }
}

function drawBird(ctx, x, y, k, time, flying, tilt, sad) {
  const flap = Math.sin(time * (sad ? 20 : flying ? 11 : 5)), blue = "#2343e0", dark = "#1527a0", light = "#5f7bff";
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(Math.max(-0.4, Math.min(0.6, tilt)) - (flying ? 0.1 : 0));
  stroke(ctx, "#ff4a2e", 17, () => { ctx.moveTo(16, -6); ctx.bezierCurveTo(-34, -30, -74, -2 + Math.sin(time * 7) * 12, -128, -26 + Math.sin(time * 7 + 1) * 16); });       // шарф
  shape(ctx, dark, () => { ctx.moveTo(4, -18); ctx.quadraticCurveTo(-6, -60 - flap * 40, -62, -78 - flap * 56); ctx.quadraticCurveTo(-60, -26, -30, 6); });                     // дальнее крыло
  shape(ctx, dark, () => { ctx.moveTo(-46, -6); ctx.lineTo(-128, 2); ctx.quadraticCurveTo(-98, 14, -124, 38); ctx.quadraticCurveTo(-76, 40, -40, 26); });                     // хвост
  const body = () => { ctx.moveTo(-66, 8); ctx.bezierCurveTo(-54, -46, 0, -52, 22, -58); ctx.bezierCurveTo(70, -72, 98, -26, 84, 8); ctx.bezierCurveTo(70, 58, -36, 66, -66, 8); };
  shape(ctx, blue, body);
  ctx.save(); ctx.beginPath(); body(); ctx.clip();
  shape(ctx, "#fff6e0", () => ctx.ellipse(30, 44, 78, 42, -0.18, 0, 7)); shape(ctx, "rgba(21,39,160,.28)", () => ctx.ellipse(2, 66, 92, 24, -0.12, 0, 7));
  shape(ctx, light, () => ctx.ellipse(44, -58, 34, 12, 0.12, 0, 7)); ctx.restore();
  stroke(ctx, "#ff4a2e", 15, () => { ctx.moveTo(8, -48); ctx.quadraticCurveTo(12, 2, 44, 38); });
  shape(ctx, "#ff9b1a", () => { ctx.moveTo(84, -24); ctx.lineTo(126, -8); ctx.lineTo(84, 6); }); shape(ctx, "#d86f00", () => { ctx.moveTo(86, -6); ctx.lineTo(126, -8); ctx.lineTo(84, 6); });
  shape(ctx, "#ffffff", () => ctx.arc(58, -24, 15, 0, 7)); shape(ctx, "#111736", () => ctx.arc(62, sad ? -20 : -25, 8, 0, 7)); shape(ctx, "#ffffff", () => ctx.arc(65, sad ? -23 : -28, 2.8, 0, 7));
  if (sad) stroke(ctx, dark, 6, () => { ctx.moveTo(40, -36); ctx.lineTo(66, -44); });
  shape(ctx, dark, () => { ctx.moveTo(18, -8); ctx.quadraticCurveTo(-4, -44 - flap * 62, -78, -58 - flap * 80); ctx.quadraticCurveTo(-86, -4, -22, 26); ctx.quadraticCurveTo(8, 24, 18, -8); });
  shape(ctx, light, () => { ctx.moveTo(8, -12); ctx.quadraticCurveTo(-12, -44 - flap * 58, -70, -52 - flap * 76); ctx.quadraticCurveTo(-58, -14 - flap * 30, 8, -12); });
  ctx.restore();
}
