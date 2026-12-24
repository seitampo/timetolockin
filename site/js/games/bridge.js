import { World, Sparks, ease, fixed, heroGoal, holdRing, shape, stroke } from "./world.js";

// Подъём прямой ноги: нога поднимает мост, и пока ты держишь, под ним проходит корабль. Ошибся, и мост опускается, корабль ждёт.
export class BridgeGame {
  constructor(level) { this.world = new World("raise", level); this.p = 0; this.sparks = new Sparks(); this.ship = { x: -0.3, index: 0 }; this.leaving = []; }

  onEvent(event) {
    if (event.type !== "hit") return;
    this.leaving.push({ ...this.ship }); this.ship = { x: -0.45, index: this.ship.index + 1 }; this.burst = true;
  }

  draw(ctx, w, h, dt, coach) {
    const { world } = this, { color } = world, holding = coach && coach.step === "hold" && coach.phase === "work";
    const idle = 0.5 - 0.5 * Math.cos(world.time * 0.6);
    this.p = ease(this.p, coach ? heroGoal(coach) : idle, dt, coach && coach.mistake ? 4 : 9); world.move(dt, 10);
    const k = Math.min(w / 900, h / 640), sea = h * 0.74, deck = h * 0.56, left = w * 0.5 - 215 * k, right = w * 0.5 + 215 * k;

    world.sky(ctx, w, h, { sunX: 0.24, sunY: 0.28, sunSize: 0.15 });
    world.clouds(ctx, w, h, { count: 4, top: 0.14, bottom: 0.36, size: 0.05, speed: 0.6 });
    this._city(ctx, w, sea, k);
    const g = ctx.createLinearGradient(0, sea, 0, h); g.addColorStop(0, color.water); g.addColorStop(1, color.waterLow); ctx.fillStyle = g; ctx.fillRect(0, sea, w, h - sea);

    this.ship.x = ease(this.ship.x, holding ? 0.18 + 0.3 * coach.holdProgress : coach ? 0.12 : idle > 0.75 ? 0.5 : 0.1, dt, holding ? 5 : 1.4);
    for (const ship of this.leaving) ship.x += dt * 0.3;
    this.leaving = this.leaving.filter((ship) => ship.x < 1.5);
    this._road(ctx, w, h, left, right, deck, k);
    for (const ship of [...this.leaving, this.ship]) drawShip(ctx, w * ship.x, sea + 26 * k + Math.sin(world.time * 1.6 + ship.index) * 4 * k, k, ship.index, world.time);
    this._span(ctx, left, right, deck, k);
    for (const x of [left, right]) this._tower(ctx, x, deck, h, k);
    if (holding) holdRing(ctx, w * 0.5, h * 0.24, 62 * k, coach.holdProgress, 13 * k);
    for (let i = 0; i < 30; i += 1) {                                                   // блики на воде
      const depth = fixed(i, 51), y = sea + 40 * k + depth * (h - sea), x = (fixed(i, 53) * w + world.time * 14 * (0.5 + depth)) % (w + 160) - 80;
      ctx.globalAlpha = 0.12 + 0.12 * Math.sin(world.time * 1.4 + i); shape(ctx, "#ffffff", () => ctx.roundRect(x, y, (40 + fixed(i, 52) * 90) * k, (3 + depth * 4) * k, 3));
    }
    ctx.globalAlpha = 1;
    if (this.burst) { this.sparks.burst(w * 0.5, h * 0.36, 26, 320 * k); this.burst = false; }
    this.sparks.draw(ctx, dt); world.weather(ctx, w, h);
  }

  _city(ctx, w, sea, k) {
    for (const [layer, color] of [[0, this.world.color.far], [1, this.world.color.mid]]) {
      const step = (layer ? 74 : 58) * k;
      for (let i = 0; i * step < w + step; i += 1) { const tall = (50 + fixed(i, 21 + layer) * (layer ? 90 : 170)) * k; shape(ctx, color, () => ctx.roundRect(i * step, sea - tall, step * 0.86, tall + 4, [fixed(i, 31) > 0.6 ? step * 0.4 : 4 * k, 4 * k, 0, 0])); }
    }
  }
  _road(ctx, w, h, left, right, deck, k) {
    for (const [from, to] of [[0, left], [right, w]]) {
      shape(ctx, "#ff5a36", () => ctx.rect(from, deck, to - from, 24 * k)); shape(ctx, "#c23417", () => ctx.rect(from, deck + 24 * k, to - from, 10 * k));
      for (let x = from + 60 * k; x < to - 40 * k; x += 130 * k) shape(ctx, "#a92a10", () => ctx.rect(x, deck + 34 * k, 20 * k, h * 0.78 - deck));
    }
  }
  // Две половины моста поднимаются навстречу друг другу
  _span(ctx, left, right, deck, k) {
    const angle = Math.min(1.1, this.p) * 1.05, length = (right - left) / 2 - 3 * k;
    for (const [x, side] of [[left, 1], [right, -1]]) {
      ctx.save(); ctx.translate(x, deck + 12 * k); ctx.scale(side, 1); ctx.rotate(-angle);
      stroke(ctx, "#ffd23c", 8 * k, () => { for (let i = 0; i <= 5; i += 1) ctx.lineTo(24 * k + (i / 5) * (length - 34 * k), i % 2 ? -48 * k : -10 * k); });
      shape(ctx, "#ff5a36", () => ctx.roundRect(0, -12 * k, length, 24 * k, 4 * k)); shape(ctx, "#c23417", () => ctx.rect(0, 12 * k, length, 8 * k));
      ctx.restore();
    }
  }
  _tower(ctx, x, deck, h, k) {
    shape(ctx, "#ffffff", () => ctx.rect(x - 42 * k, deck - 150 * k, 84 * k, h * 0.82 - deck + 150 * k)); shape(ctx, "#c9d8f7", () => ctx.rect(x + 12 * k, deck - 150 * k, 30 * k, h * 0.82 - deck + 150 * k));
    shape(ctx, "#ff5a36", () => { ctx.moveTo(x - 56 * k, deck - 150 * k); ctx.lineTo(x, deck - 218 * k); ctx.lineTo(x + 56 * k, deck - 150 * k); }); shape(ctx, "#c23417", () => { ctx.moveTo(x + 12 * k, deck - 150 * k); ctx.lineTo(x, deck - 218 * k); ctx.lineTo(x + 56 * k, deck - 150 * k); });
    for (const y of [-120, -64]) shape(ctx, "#17318f", () => ctx.roundRect(x - 24 * k, deck + y * k, 24 * k, 34 * k, [12 * k, 12 * k, 0, 0]));
  }
}

function drawShip(ctx, x, y, k, index, time) {
  const [hull, dark] = [["#ffd23c", "#d99a00"], ["#19c28a", "#0b8a5f"], ["#ff8fb3", "#d85c86"]][index % 3];
  ctx.save(); ctx.translate(x, y); ctx.scale(k * 1.12, k * 1.12);
  for (let i = 0; i < 3; i += 1) { const t = (time * 0.4 + i / 3) % 1; ctx.globalAlpha = 0.75 * (1 - t); shape(ctx, "#ffffff", () => ctx.arc(-22 - t * 70, -150 - t * 46, 11 + t * 20, 0, 7)); }
  ctx.globalAlpha = 1;
  shape(ctx, "#ff5a36", () => ctx.rect(-38, -140, 32, 60)); shape(ctx, "#111736", () => ctx.rect(-38, -140, 32, 16));
  shape(ctx, "#ffffff", () => ctx.roundRect(-70, -92, 128, 60, 8)); shape(ctx, "#c9d8f7", () => ctx.rect(-70, -44, 128, 12));
  for (const q of [-48, -10, 28]) shape(ctx, "#2f6df6", () => ctx.arc(q, -66, 10, 0, 7));
  shape(ctx, hull, () => { ctx.moveTo(-118, -36); ctx.lineTo(132, -36); ctx.quadraticCurveTo(112, 26, 76, 26); ctx.lineTo(-84, 26); ctx.quadraticCurveTo(-112, 16, -118, -36); });
  shape(ctx, dark, () => { ctx.moveTo(-108, 0); ctx.lineTo(116, 0); ctx.quadraticCurveTo(100, 26, 76, 26); ctx.lineTo(-84, 26); ctx.quadraticCurveTo(-102, 20, -108, 0); });
  ctx.restore();
}
