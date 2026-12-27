// «Ночь в музее», приседание. Присел: герой прячется за тумбой. Держишь: луч камеры проходит мимо. Встал: перебегает дальше.
// Перебежка заканчивается ровно той же картинкой, с которой началась, поэтому залы идут один за другим. После последнего повтора герой добегает до алмаза и выхода.
import { Clip, Confetti, Frames, H, W, cover, dim, loading, near, reach } from "./frames.js";
import { BOX } from "./tips.js";
import { Dresser } from "./wear.js";

const frames = new Frames({ home: 1, low: 24, idle: 16, err: 1, head: 33, beam: 16 }, new Dresser("museum"), ["low", "idle", "err"]), run = new Clip("run"), final = new Clip("final");
const { low: HERO, head: HEAD } = BOX;                                   // где на сцене лежат вырезанные куски

export class MuseumGame {
  static load() { return Promise.all([frames.load(), run.load(), final.load()]); }
  constructor() { this.time = 0; this.low = 0; this.beam = 0; this.light = 0; this.running = false; this.sad = 0; this.end = 0; this.confetti = new Confetti(); this.world = {}; MuseumGame.load(); }

  ownPrep = true;                                                        // подготовку показываем сами, поверх сцены
  ratio = 2.5;                                                           // на телефоне экран плотный, рисуем чётче обычного
  finale = 5600;                                                         // мс на концовку

  // Едет вся картинка: зал роликом, герой в своей одежде кадрами поверх
  moving(ctx, name, clip, last) { clip.draw(ctx); frames.dresser.paint(ctx, name, Math.min(last, clip.frame)); }

  onEvent(event) {
    if (event.type === "rep") this.running = run.play();
    if (event.type === "done" && !event.enough && this.running) { run.stop(); this.finished = final.play(); }
  }

  draw(ctx, w, h, dt, coach) {
    if (!frames.ready) { frames.load(); loading(ctx, w, h); return; }
    this.time += dt;
    const goal = reach(coach, this.time), working = coach && coach.phase === "work", holding = working && coach.step === "hold", hidden = working && coach.step === "back" && coach.attempt?.hit;
    this.low = near(this.low, this.running ? 0 : goal, dt, 14); this.sad = near(this.sad, coach?.mistake ? 1 : 0, dt, 9);
    if (this.finished) this.end += dt;

    // Луч: пока присаживаешься, подбирается ближе, во время удержания проходит по ключу и уходит
    const aim = holding ? 0.52 + 0.4 * coach.holdProgress : hidden ? 1 : goal * 0.5;
    if (!coach?.mistake) this.beam = near(this.beam, aim, dt, holding || hidden ? 7 : 4);
    this.light = near(this.light, working && !this.running && !hidden && !coach.mistake ? 1 : 0, dt, 6);

    ctx.save(); cover(ctx, w, h, 0.37 + 0.38 * Math.max(0, Math.min(1, (this.end - 1.6) / 1.4)));       // на узком экране в конце едем за героем к двери
    frames.draw(ctx, "home", 0);
    if (this.finished) this.moving(ctx, "final", final, 89);
    else if (this.running) {
      run.video.playbackRate = coach?.mistake ? 3 : working && coach.step !== "down" && coach.progress > 0.4 ? 2 : 1;           // уже приседаешь снова или ошибся: добегает быстрее
      this.moving(ctx, "run", run, 47);
      if (run.over) { this.running = false; this.beam = 0; }
    } else {
      if (this.low < 0.02) frames.draw(ctx, "idle", this.time * 11, HERO, { loop: true, smooth: true }); else frames.draw(ctx, "low", this.low * 23, HERO, { smooth: true });
      if (this.sad > 0.02) frames.draw(ctx, "err", 0, [HERO[0] + Math.sin(this.time * 40) * 12 * this.sad * (1 - this.sad), ...HERO.slice(1)], { alpha: this.sad });
    }
    if (this.light > 0.01) { ctx.globalCompositeOperation = "lighter"; frames.draw(ctx, "beam", this.beam * 15, undefined, { alpha: this.light * 0.8, smooth: true }); ctx.globalCompositeOperation = "source-over"; }
    if (this.end < 1) frames.draw(ctx, "head", this.light > 0.3 ? this.beam * 31 : 32, [HEAD[0], -HEAD[3] * this.end ** 2, HEAD[2], HEAD[3]]);       // в последнем зале камеры нет, она уезжает вверх
    if (this.end > 3.2) this.confetti.draw(ctx, dt);
    ctx.restore();
    dim(ctx, w, h, this.sad);
  }
}
