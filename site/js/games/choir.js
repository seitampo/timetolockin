import { World, Sparks, ease, heroGoal, holdRing, shape, stroke } from "./world.js";
import { drawHand } from "./hand.js";

// Касания: у каждого пальца свой птенец. Коснулся пальца, и птенец поёт свою ноту. Ошибся, и он замолчал.
const BIRDS = [["#2f6df6", "#1b48c4"], ["#ff4a5e", "#c92742"], ["#19b06c", "#0b7f4a"], ["#8a4be8", "#6229b8"]], SIZE = [1, 1.08, 0.98, 0.84];
export class ChoirGame {
  constructor(level) { this.world = new World("pinch", level); this.p = 0; this.notes = []; this.sparks = new Sparks(); this.hop = [0, 0, 0, 0]; this.next = 0; }
  onEvent(event) { if (event.type === "hit") this.burst = true; if (event.type === "rep") this.hop[(event.count - 1) % 4] = 1; }

  draw(ctx, w, h, dt, coach) {
    const { world } = this, idle = Math.sin(((world.time * 0.8) % 1) * Math.PI), part = coach ? coach.part : Math.floor(world.time * 0.8) % 4;
    const holding = coach ? coach.phase === "work" && coach.step === "hold" : idle > 0.6, sad = coach && coach.mistake, work = !coach || coach.phase === "work";
    this.p = ease(this.p, coach ? heroGoal(coach, 1) : idle, dt, 14); world.move(dt, 8);
    const k = Math.min(w / 860, h / 620), wire = h * 0.63, place = (i) => ({ x: w * 0.5 + (i - 1.5) * Math.min(190 * k, w * 0.235), y: wire + Math.abs(i - 1.5) * -7 * k + 10 * k });

    world.sky(ctx, w, h, { sunX: 0.5, sunY: 0.5, sunSize: 0.36 });
    world.clouds(ctx, w, h, { count: 4, top: 0.1, bottom: 0.34, size: 0.04, speed: 0.5 });
    world.ridge(ctx, w, h, h * 0.8, h * 0.05, world.color.far, { speed: 0, wave: 3.6 }); world.ridge(ctx, w, h, h * 0.89, h * 0.04, world.color.mid, { speed: 0, wave: 5, salt: 2 });
    stroke(ctx, world.color.near, 20 * k, () => { ctx.moveTo(-20, wire - 24 * k); ctx.quadraticCurveTo(w * 0.5, wire + 30 * k, w + 20, wire - 24 * k); });                       // ветка
    for (const [x, m] of [[w * 0.06, -1], [w * 0.95, 1]]) shape(ctx, "#19b06c", () => { ctx.ellipse(x, wire - 40 * k, 44 * k, 17 * k, m * 0.7, 0, 7); ctx.ellipse(x + 34 * k * m, wire + 14 * k, 38 * k, 15 * k, m * -0.5, 0, 7); });

    for (let i = 0; i < 4; i += 1) {
      const at = place(i), active = work && i === part, open = active && !sad ? this.p : 0;
      this.hop[i] = Math.max(0, this.hop[i] - dt * 2);
      if (active && holding) holdRing(ctx, at.x, at.y - 74 * k, 104 * k, coach ? coach.holdProgress : 0, 12 * k);
      if (active && !holding && !sad) shape(ctx, "#ffffff", () => { const y = at.y - 210 * k + Math.sin(world.time * 5) * 8 * k; ctx.moveTo(at.x, y + 26 * k); ctx.lineTo(at.x - 22 * k, y - 8 * k); ctx.lineTo(at.x + 22 * k, y - 8 * k); });      // чья очередь
      drawChick(ctx, at.x, at.y - Math.sin(Math.PI * this.hop[i]) * 50 * k, k * SIZE[i], BIRDS[i], open, active, active && sad, world.time + i);
    }
    const singer = place(part);
    if (holding) { this.next -= dt; if (this.next <= 0) { this.next = 0.28; this.notes.push({ x: singer.x + 30 * k, y: singer.y - 110 * k, life: 1, part, turn: Math.random() }); } }
    this.notes = this.notes.filter((n) => (n.life -= dt * 0.55) > 0);
    for (const n of this.notes) { n.y -= 120 * k * dt; n.x += Math.sin(world.time * 3 + n.turn * 6) * 40 * k * dt; ctx.globalAlpha = Math.min(1, n.life * 2); drawNote(ctx, n.x, n.y, k, BIRDS[n.part][0]); }
    ctx.globalAlpha = 1;
    if (this.burst) { this.sparks.burst(singer.x, singer.y - 90 * k, 22, 300 * k); this.burst = false; }
    this.sparks.draw(ctx, dt);
    if (coach) {                                                                          // подсказка: какой палец сейчас
      const size = Math.min(h * 0.105, w * 0.1), x = coach.side === "right" ? w - size * 1.5 : size * 1.5, y = h - size * 0.5;
      drawHand(ctx, "pinch", sad ? 0 : 0.5 - 0.5 * Math.cos(world.time * 2.4), { x, y }, size, { part, mirror: coach.side === "right" });
    }
    world.weather(ctx, w, h);
  }
}

function drawNote(ctx, x, y, k, color) {
  stroke(ctx, color, 6 * k, () => { ctx.moveTo(x + 9 * k, y); ctx.lineTo(x + 9 * k, y - 40 * k); ctx.quadraticCurveTo(x + 24 * k, y - 34 * k, x + 24 * k, y - 20 * k); }); shape(ctx, color, () => ctx.ellipse(x, y, 13 * k, 9 * k, -0.35, 0, 7));
}
function drawChick(ctx, x, y, k, [light, dark], open, active, sad, time) {
  const breath = Math.sin(time * 2.2) * 2 + open * 10, blink = Math.sin(time * 1.1) > 0.985 ? 0.1 : 1, sway = active && open > 0.7 ? Math.sin(time * 9) * 0.07 : 0;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(sway);
  for (const m of [-1, 1]) stroke(ctx, "#ffb01a", 7, () => { ctx.moveTo(m * 18, -10); ctx.lineTo(m * 18, 6); });
  shape(ctx, dark, () => { ctx.moveTo(-20, -30); ctx.lineTo(-14, 34); ctx.lineTo(14, 34); ctx.lineTo(20, -30); });                                                              // хвост
  shape(ctx, light, () => ctx.ellipse(0, -66, 62 + breath * 0.5, 66 + breath, 0, 0, 7)); shape(ctx, "#fff6e0", () => ctx.ellipse(0, -40, 40 + breath * 0.5, 36 + breath * 0.6, 0, 0, 7));
  for (const m of [-1, 1]) shape(ctx, dark, () => ctx.ellipse(m * (58 + open * 14), -58 - open * 14, 15, 34, m * (0.25 + open * 0.9), 0, 7));
  stroke(ctx, dark, 8, () => { ctx.moveTo(0, -130 - breath); ctx.quadraticCurveTo(-4, -156 - breath, -20, -158 - breath); ctx.moveTo(0, -130 - breath); ctx.quadraticCurveTo(6, -154 - breath, 18, -150 - breath); });
  for (const m of [-1, 1]) { shape(ctx, "#ffffff", () => ctx.arc(m * 23, -92, 16, 0, 7)); shape(ctx, "#111736", () => ctx.ellipse(m * 21, sad ? -86 : -92 - open * 4, 8, 9 * blink, 0, 0, 7)); }
  const gap = open * 26;
  if (gap > 3) shape(ctx, "#7a1026", () => ctx.ellipse(0, -68, 15, 3 + gap * 0.62, 0, 0, 7));
  shape(ctx, "#ffb01a", () => { ctx.moveTo(-19, -74 - gap * 0.3); ctx.quadraticCurveTo(0, -92 - gap * 0.6, 19, -74 - gap * 0.3); ctx.quadraticCurveTo(0, -64 - gap * 0.3, -19, -74 - gap * 0.3); });
  shape(ctx, "#ff8a1a", () => { ctx.moveTo(-14, -70 + gap * 0.4); ctx.quadraticCurveTo(0, -56 + gap * 0.8, 14, -70 + gap * 0.4); ctx.quadraticCurveTo(0, -66 + gap * 0.5, -14, -70 + gap * 0.4); });
  if (sad) stroke(ctx, dark, 6, () => { ctx.moveTo(-36, -112); ctx.lineTo(-14, -106); ctx.moveTo(36, -112); ctx.lineTo(14, -106); });
  ctx.restore();
}
