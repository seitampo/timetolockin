// «Ночь в музее», приседание. Присел: герой прячется за тумбой. Держишь: луч камеры проходит мимо. Встал: перебегает дальше.
// Перебежка заканчивается ровно той же картинкой, с которой началась, поэтому залы идут один за другим. После последнего повтора герой добегает до алмаза и выхода.
import { t } from "../js/i18n.js";
import { Clip, Confetti, Frames, Reel, H, W, cover, dim, fading, loading, near, pace, reach } from "./frames.js";
import { TV } from "../js/device.js";
import { AIM, PATH } from "./glide.js";
import { Screen, Walk } from "./hall.js";
import { BOX } from "./tips.js";
import { Cast, Dresser } from "./wear.js";

const frames = new Frames({ home: 1, low: 24, idle: 16, err: 1, head: 33, beam: 16 }, new Dresser("museum"), ["low", "idle", "err"], TV ? {} : { run: 48, final: 90 });
const film = (name) => { if (!TV) return new Clip(name); const cast = new Cast("museum", name); return new Walk(name, cast, PATH[name], new Reel(name, cast, PATH[name])); }, run = film("run"), final = film("final");
const { low: HERO, head: HEAD } = BOX;                                   // где на сцене лежат вырезанные куски

export class MuseumGame {
  static fetch() { return Promise.all([frames.fetch(), run.fetch(), final.fetch()]); }
  static load() { return Promise.all([frames.load(), run.load(), TV ? final.fetch() : final.load()]); }      // телевизору две перебежки сразу не поместить
  static free() { for (const part of [frames, run, final]) part.free(); Screen.close(); }
  constructor() { this.time = 0; this.low = 0; this.beam = 0; this.light = 0; this.running = false; this.sad = 0; this.end = 0; this.confetti = new Confetti(); this.world = {}; if (TV) final.free(); MuseumGame.load(); }

  ownPrep = true;                                                        // подготовку показываем сами, поверх сцены
  get ratio() { return pace.ratio; }                                     // на телефоне экран плотный, рисуем чётче обычного
  get ready() { frames.load(); return frames.ready; }
  get story() { return t`Присел, и герой прячется`; }
  finale = 5600;                                                         // мс на концовку

  // Едет вся картинка: зал роликом, герой в своей одежде кадрами поверх. Пока ролик не показал первый кадр, под героем тот же зал картинкой.
  // На телевизоре зал рисует видеокарта на своём холсте под этим (hall.js). false: ещё не готово, герой пока стоит как стоял
  moving(ctx, name, clip, dt) { const shown = clip.draw(ctx, dt); if (TV) return shown; if (!shown) frames.draw(ctx, "home", 0); frames.over(ctx, name, PATH[name], clip.frame); return true; }

  onEvent(event) {
    if (event.type === "rep") this.running = run.play();
    if (event.type === "done" && !event.enough && (TV || this.running) && final.play()) { run.stop(); this.finished = true; }
  }

  mend(times) { if (times > 2) this.running = this.finished = false; }    // кадр не рисуется несколько раз подряд: перебежку пропускаем, герой остаётся в зале

  draw(ctx, w, h, dt, coach) {
    if (this.finished) final.hold(!dt); else if (this.running) run.hold(!dt);
    if (!frames.ready) { frames.load(); loading(ctx, w, h); return; }
    this.time += dt; pace.tick(dt);
    const goal = reach(coach, this.time), working = coach && coach.phase === "work", holding = working && coach.step === "hold", hidden = working && coach.step === "back" && coach.attempt?.hit;
    this.low = near(this.low, this.running ? 0 : goal, dt, 14); this.sad = near(this.sad, coach?.mistake ? 1 : 0, dt, 9);
    if (this.finished) this.end += dt;

    // Луч: пока присаживаешься, подбирается ближе, во время удержания проходит по ключу и уходит
    const aim = holding ? 0.52 + 0.4 * coach.holdProgress : hidden ? 1 : goal * 0.5;
    if (!coach?.mistake) this.beam = near(this.beam, aim, dt, holding || hidden ? 7 : 4);
    this.light = near(this.light, working && !this.running && !hidden && !coach.mistake ? 1 : 0, dt, TV && (this.running || this.finished) ? 15 : 6);
    const dark = !TV || this.light < 0.08;                                 // на телевизоре герой срывается с места, когда луч погас, это 0,2 секунды: светлый луч поверх зала с видеокарты не положить

    if (TV && !this.last && !this.running && coach?.phase === "work" && coach.repsDone >= coach.targetReps - 1) { this.last = true; run.free(); final.load(); }       // впереди последний повтор: вместо перебежки готовим концовку

    ctx.save(); cover(ctx, w, h, 0.37 + 0.38 * Math.max(0, Math.min(1, (this.end - 1.6) / 1.4)));       // на узком экране в конце едем за героем к двери
    let moves = false;
    if (this.finished) moves = dark && this.moving(ctx, "final", final, dt);
    else if (this.running && dark) {
      run.speed = coach?.mistake ? 3 : working && coach.step !== "down" && coach.progress > 0.4 ? 2 : 1;           // уже приседаешь снова или ошибся: добегает быстрее
      moves = this.moving(ctx, "run", run, dt);
      if (run.over) { this.running = false; this.beam = 0; run.rewind(); }
    }
    if (!moves) {
      Screen.hide(); frames.draw(ctx, "home", 0);
      const alpha = fading(this.sad);
      if (this.low < 0.02) frames.draw(ctx, "idle", this.time * 11, HERO, { loop: true, smooth: true, alpha }); else frames.draw(ctx, "low", this.low * 23, HERO, { smooth: true, alpha });
      if (this.sad > 0.02) frames.draw(ctx, "err", 0, [HERO[0] + Math.sin(this.time * 40) * 12 * this.sad * (1 - this.sad), ...HERO.slice(1)], { alpha: this.sad });
    }
    if (this.light > 0.01 && !(TV && moves)) { ctx.globalCompositeOperation = "lighter"; frames.swing(ctx, "beam", this.beam * 15, [0, 0, W, H], AIM.at, AIM.beam, { alpha: this.light * 0.8, add: true }); ctx.globalCompositeOperation = "source-over"; }
    if (this.end < 1) {
      const up = HEAD[3] * this.end ** 2, box = [HEAD[0], -up, HEAD[2], HEAD[3]];
      if (this.light > 0.3) frames.swing(ctx, "head", this.beam * 31, box, [AIM.at[0], AIM.at[1] - up], AIM.head); else frames.draw(ctx, "head", 32, box);
    }       // в последнем зале камеры нет, она уезжает вверх
    if (this.end > 3.2) this.confetti.draw(ctx, dt);
    ctx.restore();
    dim(ctx, w, h, this.sad);
  }
}
