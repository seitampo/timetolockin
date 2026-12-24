import { World, Sparks, drawStar, ease, fixed, heroGoal, holdRing, shape, stroke } from "./world.js";

// Рука в сторону: рука поднимает парус. Держишь, и яхта мчится за звёздами. Ошибся, и парус падает.
export class SailGame {
  constructor(level) { this.world = new World("arm_side", level); this.p = 0; this.speed = 20; this.sparks = new Sparks(); }
  onEvent(event) { if (event.type === "hit") this.burst = true; }

  draw(ctx, w, h, dt, coach) {
    const { world } = this, { color } = world, work = coach && coach.phase === "work", holding = work && coach.step === "hold", sad = coach && coach.mistake;
    this.p = ease(this.p, coach ? heroGoal(coach) : 0.62 + 0.3 * Math.sin(world.time * 0.7), dt, sad ? 4 : 9);
    this.speed = ease(this.speed, sad ? 8 : holding ? 460 : 24 + this.p * 150, dt, 2.6); world.move(dt, this.speed);
    const k = Math.min(w / 820, h / 640), sea = h * 0.7, x = w * 0.46, y = sea + 46 * k + Math.sin(world.time * 1.7) * 6 * k;

    world.sky(ctx, w, h, { sunX: 0.76, sunY: 0.36, sunSize: 0.2 });
    world.clouds(ctx, w, h, { count: 4, top: 0.1, bottom: 0.36, size: 0.045, speed: 0.12 });
    world.ridge(ctx, w, h, sea - h * 0.03, h * 0.045, color.far, { speed: 0.1, wave: 3 }); world.ridge(ctx, w, h, sea + h * 0.01, h * 0.03, color.mid, { speed: 0.2, wave: 4.2, salt: 3 });
    const g = ctx.createLinearGradient(0, sea, 0, h); g.addColorStop(0, color.water); g.addColorStop(1, color.waterLow); ctx.fillStyle = g; ctx.fillRect(0, sea, w, h - sea);
    this._waves(ctx, w, h, sea, k, 0, 6);
    if (work && !sad) for (let i = 0; i < 6; i += 1) { const gap = 150 * k, sx = x + 190 * k + i * gap - ((world.distance * 0.6) % gap); if (sx < w + 40) drawStar(ctx, sx, sea - 34 * k + Math.sin(world.time * 2 + i) * 6 * k, (holding ? 22 : 15) * k, world.time + i); }
    if (holding) holdRing(ctx, x + 8 * k, y - 175 * k, 215 * k, coach.holdProgress, 13 * k);
    if (this.burst) { this.sparks.burst(x + 60 * k, y - 160 * k, 26, 330 * k); this.burst = false; }
    drawYacht(ctx, x, y, k * 1.18, this.p, world.time, Math.min(1, this.speed / 420), sad);
    this._waves(ctx, w, h, sea + 66 * k, k, 9, 9);
    this.sparks.draw(ctx, dt, this.speed * 0.3); world.weather(ctx, w, h);
  }

  _waves(ctx, w, h, from, k, salt, count) {
    for (let i = 0; i < count; i += 1) {
      const depth = (i + 0.5) / count, y = from + depth * (h - from), span = w + 300 * k, x = ((fixed(i, 90 + salt) * span - this.world.distance * (0.5 + depth)) % span + span) % span - 150 * k, long = (70 + 90 * fixed(i, 91)) * k;
      ctx.globalAlpha = 0.35; stroke(ctx, "#ffffff", (4 + depth * 4) * k, () => { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + long * 0.25, y - 12 * k, x + long * 0.5, y); ctx.quadraticCurveTo(x + long * 0.75, y + 10 * k, x + long, y); });
    }
    ctx.globalAlpha = 1;
  }
}

function drawYacht(ctx, x, y, k, p, time, rush, sad) {
  const up = Math.max(0.03, Math.min(1.08, p)), top = -40 - 270 * up, puff = (18 + rush * 40) * (sad ? 0.2 : 1), ripple = Math.sin(time * 9) * 3 * (1 - rush);
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(Math.sin(time * 1.3) * 0.025 - rush * 0.05);
  if (rush > 0.3) for (const [dx, dy, r] of [[-150, 6, 24], [-186, 14, 18], [-218, 18, 12], [140, 10, 16]]) { ctx.globalAlpha = rush * 0.8; shape(ctx, "#ffffff", () => ctx.arc(dx + Math.sin(time * 12 + dx) * 6, dy, r, 0, 7)); }
  ctx.globalAlpha = 1;
  stroke(ctx, "#5a1d49", 9, () => { ctx.moveTo(0, -20); ctx.lineTo(0, -330); }); stroke(ctx, "#5a1d49", 7, () => { ctx.moveTo(0, -42); ctx.lineTo(-138, -38); });
  const main = () => { ctx.moveTo(-7, top); ctx.quadraticCurveTo(-60 - puff, (top - 46) / 2, -136, -46 + ripple); ctx.quadraticCurveTo(-70, -52, -7, -48); ctx.closePath(); };
  shape(ctx, "#ffffff", main);
  ctx.save(); ctx.beginPath(); main(); ctx.clip(); for (let i = 0; i < 3; i += 1) shape(ctx, "#2f6df6", () => ctx.rect(-190, -46 + (top + 46) * (0.22 + i * 0.27), 200, (top + 46) * 0.11)); ctx.restore();
  shape(ctx, "#ffd23c", () => { ctx.moveTo(8, -40 - 235 * up); ctx.quadraticCurveTo(50 + puff * 0.8, -40 - 95 * up, 116, -40); ctx.lineTo(8, -46); });
  if (up < 0.35) shape(ctx, "#ffffff", () => ctx.ellipse(-70, -48, 66 * (1 - up), 16, 0.03, 0, 7));                          // спущенный парус лежит складками
  shape(ctx, "#ff4a2e", () => { ctx.moveTo(0, -330); ctx.lineTo(-44 - rush * 14, -318 + Math.sin(time * 8) * 5); ctx.lineTo(0, -304); });
  shape(ctx, "#ffffff", () => { ctx.moveTo(-160, -30); ctx.lineTo(166, -34); ctx.quadraticCurveTo(130, 34, 84, 36); ctx.lineTo(-108, 36); ctx.quadraticCurveTo(-148, 26, -160, -30); });
  shape(ctx, "#17318f", () => { ctx.moveTo(-150, 0); ctx.lineTo(146, 0); ctx.quadraticCurveTo(120, 34, 84, 36); ctx.lineTo(-108, 36); ctx.quadraticCurveTo(-140, 28, -150, 0); });
  for (const q of [-90, -45, 0, 45]) shape(ctx, "#ff7fa8", () => ctx.arc(q, -15, 8, 0, 7));
  ctx.restore();
}
