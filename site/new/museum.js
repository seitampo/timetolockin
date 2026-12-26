// «Ночь в музее», приседание. Присел: герой прячется за тумбой. Держишь: луч камеры проходит мимо. Встал: перебегает дальше.
// Перебежка заканчивается ровно той же картинкой, с которой началась, поэтому залы идут один за другим.
import { Confetti, Frames, H, W, cover, dim, loading, near, preparing, reach, showHow } from "./old/frames.js";

const frames = new Frames({ home: 1, low: 14, idle: 8, err: 1, head: 25, beam: 12, run: 33, end: 1, how: 13 });
const HERO = [0.12 * W, 0.26 * H, 0.34 * W, 0.64 * H], HEAD = [0.78 * W, 0, 0.22 * W, 0.3 * H], RUN = 2;      // куда ложатся вырезанные куски; секунд на перебежку

export class MuseumGame {
  static load() { return frames.load(); }
  constructor() { this.time = 0; this.low = 0; this.beam = 0; this.light = 0; this.run = null; this.sad = 0; this.end = 0; this.confetti = new Confetti(); this.world = {}; frames.load(); }

  onEvent(event) {
    if (event.type === "rep") this.run = 0;
    if (event.type === "done") this.finished = true;
  }

  draw(ctx, w, h, dt, coach) {
    if (!frames.ready) { frames.load(); loading(ctx, w, h); return; }
    this.time += dt;
    const goal = reach(coach, this.time), working = coach && coach.phase === "work", holding = working && coach.step === "hold", hidden = working && coach.step === "back" && coach.attempt?.hit;
    this.low = near(this.low, this.run === null ? goal : 0, dt, 14); this.sad = near(this.sad, coach?.mistake ? 1 : 0, dt, 9);

    // Луч: пока присаживаешься, подбирается ближе, во время удержания проходит по ключу и уходит
    const aim = holding ? 0.52 + 0.4 * coach.holdProgress : hidden ? 1 : goal * 0.5;
    if (!coach?.mistake) this.beam = near(this.beam, aim, dt, holding || hidden ? 7 : 4);
    this.light = near(this.light, working && this.run === null && !hidden && !coach.mistake ? 1 : 0, dt, 6);

    ctx.save(); cover(ctx, w, h, 0.37);
    if (this.run !== null) {
      this.run += dt / RUN * (working && coach.step !== "down" && coach.progress > 0.4 ? 2 : 1);              // уже приседаешь снова: добегает быстрее
      frames.draw(ctx, "run", this.run * 32, undefined, { blend: false });
      if (this.run >= 1) { this.run = null; this.beam = 0; }
    } else {
      frames.draw(ctx, "home", 0);
      if (this.low < 0.02) frames.draw(ctx, "idle", this.time * 6, HERO, { loop: true }); else frames.draw(ctx, "low", this.low * 13, HERO);
      if (this.sad > 0.02) frames.draw(ctx, "err", 0, [HERO[0] + Math.sin(this.time * 40) * 3 * this.sad * (1 - this.sad) * 4, ...HERO.slice(1)], { alpha: this.sad });
    }
    if (this.light > 0.01) { ctx.globalCompositeOperation = "lighter"; frames.draw(ctx, "beam", this.beam * 11, undefined, { alpha: this.light * 0.8 }); ctx.globalCompositeOperation = "source-over"; }
    frames.draw(ctx, "head", this.light > 0.3 ? this.beam * 23 : 24, HEAD, { blend: false });
    if (this.finished) {
      this.end = Math.min(1, this.end + dt * 2); ctx.globalAlpha = this.end; frames.draw(ctx, "end", 0); ctx.globalAlpha = 1; this.confetti.draw(ctx, dt);
    }
    ctx.restore();
    dim(ctx, w, h, this.sad);
    if (preparing(coach)) showHow(ctx, w, h, frames, coach, this.time);
  }
  get ownPrep() { return true; }
}
