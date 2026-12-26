// «Что клюнуло?», разгибание ноги сидя. Выпрямляешь ногу: удочка гнётся, тень поднимается. Держишь: вода бурлит. Опустил: видно, что поймал.
import { Confetti, Frames, H, W, cover, dim, loading, near, preparing, reach, showHow } from "./frames.js";
import { TIPS } from "./tips.js";

const frames = new Frames({ sidle: 8, pull: 14, hold: 6, catch: 10, serr: 1, item: 7, send: 1, show: 3 });
frames.images.how = [];                                                  // подставим после загрузки: у игр разные человечки
const WATER = { x: 0.715 * W, y: 0.62 * H }, CATCH = 1.1, FLY = 1.5;      // откуда вылетает улов; секунд на рывок и на полёт

export class FishingGame {
  static load() { return frames.load(); }
  constructor() { this.time = 0; this.pull = 0; this.catch = null; this.fly = null; this.pile = []; this.sad = 0; this.end = 0; this.confetti = new Confetti(); this.world = {}; frames.load(); }

  onEvent(event) {
    if (event.type === "rep") { this.land(); this.catch = 0; if (event.count <= 7) this.fly = { item: event.count - 1, t: 0 }; }
    if (event.type === "done") this.finished = true;
  }
  land() { if (this.fly) this.pile.push(this.fly.item); this.fly = null; }

  draw(ctx, w, h, dt, coach) {
    if (!frames.ready) { frames.load(); loading(ctx, w, h); return; }
    frames.images.how = frames.images.show;
    this.time += dt;
    const working = coach && coach.phase === "work", tight = working && (coach.step === "hold" || (coach.step === "back" && coach.attempt?.hit));   // тянем, пока улов не вынырнул
    this.pull = near(this.pull, tight ? 1 : this.catch !== null ? 0 : reach(coach, this.time), dt, 12); this.sad = near(this.sad, coach?.mistake ? 1 : 0, dt, 9);

    ctx.save(); cover(ctx, w, h, 0.5);
    if (this.catch !== null) {
      this.catch += dt / CATCH; frames.draw(ctx, "catch", this.catch * 9);
      if (this.catch > 0.85) frames.draw(ctx, "sidle", 0, undefined, { alpha: Math.min(1, (this.catch - 0.85) / 0.15) });
      if (this.catch >= 1 || (this.catch > 0.6 && working && coach.step === "up" && coach.progress > 0.4)) this.catch = null;
    } else if (tight && this.pull > 0.9) frames.draw(ctx, "hold", this.time * 9, undefined, { loop: true });
    else if (this.pull < 0.02) frames.draw(ctx, "sidle", this.time * 5, undefined, { loop: true });
    else frames.draw(ctx, "pull", this.pull * 13);
    if (this.sad > 0.02) frames.draw(ctx, "serr", 0, undefined, { alpha: this.sad });
    this.pile.forEach((item, i) => this.item(ctx, item, ...spot(i), 0.62, 0));
    if (this.fly) this.flying(ctx, dt);
    if (this.finished) {
      this.end = Math.min(1, this.end + dt * 2); ctx.globalAlpha = this.end; frames.draw(ctx, "send", 0); ctx.globalAlpha = 1; this.confetti.draw(ctx, dt);
    }
    ctx.restore();
    dim(ctx, w, h, this.sad);
    if (preparing(coach)) showHow(ctx, w, h, frames, coach, this.time);
  }

  item(ctx, item, x, y, size, angle) { const s = 190 * size; ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.drawImage(frames.images.item[item], -s / 2, -s / 2, s, s); ctx.restore(); }

  // Улов взлетает из воды по дуге и падает на причал. Первую половину пути он висит на леске
  flying(ctx, dt) {
    this.fly.t += dt / FLY;
    const t = Math.min(1, this.fly.t), [toX, toY] = spot(this.pile.length), x = WATER.x + (toX - WATER.x) * t ** 1.25, y = WATER.y + (toY - WATER.y) * t - Math.sin(Math.PI * t ** 0.8) * 290, size = 1 - 0.38 * t;
    if (t < 0.5) {
      const tip = TIPS[Math.min(TIPS.length - 1, Math.round((this.catch ?? 1) * (TIPS.length - 1)))];
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.globalAlpha = Math.min(1, (0.5 - t) * 8); ctx.beginPath(); ctx.moveTo(tip[0] * W, tip[1] * H); ctx.quadraticCurveTo((tip[0] * W + x) / 2 + 20, Math.min(tip[1] * H, y) - 10, x, y - 60 * size); ctx.stroke(); ctx.globalAlpha = 1;
    }
    this.item(ctx, this.fly.item, x, y, size, (1 - t) * 7 * (1 - t) - (1 - t) * 1.2);
    if (t >= 1) this.land();
  }
  get ownPrep() { return true; }
}
const spot = (i) => [48 + (i % 4) * 78 + (i > 3 ? 39 : 0), 322 - (i > 3 ? 74 : 0)];          // где на причале лежит улов: четыре снизу, остальные сверху
