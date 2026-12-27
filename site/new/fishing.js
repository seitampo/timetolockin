// «Что клюнуло?», разгибание ноги сидя. Герой мечтает о рыбе, а ловит хлам. Выпрямляешь ногу: удочка гнётся, тень поднимается.
// Держишь: вода кипит. Опустил: улов вылетает на леске и падает в ящик. Последним он вытаскивает холодильник, а рыба в нём.
import { t } from "../js/i18n.js";
import { Confetti, Frames, H, W, cover, dim, fading, loading, near, pace, preparing, reach } from "./frames.js";
import { BOX, TIPS } from "./tips.js";
import { TV } from "../js/device.js";
import { Dresser } from "./wear.js";

const LAST = { joy: 14, door: 20 };                                      // холодильник в конце. Телевизору мало памяти, поэтому он готовит эти кадры только к последним повторам
const frames = new Frames({ bg: 1, sidle: 12, pull: 28, hold: 8, whip: 18, serr: 8, ...(TV ? {} : LAST), foam: 8, burst: 12, item: 10, fr: 1, shade: 1, hook: 1 }, new Dresser("fishing"), ["sidle", "pull", "hold", "whip", "serr", "joy", "door"]);
const ending = TV ? new Frames(LAST, new Dresser("fishing"), ["joy", "door"]) : frames;
const { hero: HERO, joy: JOY, door: DOOR, foam: FOAM } = BOX;            // где на сцене лежат вырезанные куски
// Точка мира Blender на картинке: x вправо, z вверх, y в глубину. Камера стоит в (-1.4, -20, 2.3)
const unit = (y) => W * 1.2778 / (20 + y);                               // сколько точек картинки в одной единице мира
const place = (x, z, y = -1.5) => [W / 2 + (x + 1.4) * unit(y), H / 2 - (z - 2.3) * unit(y) - 0.055 * W];
const SIDE = 160;                                                       // фон шире сцены на столько с каждой стороны: окно браузера бывает очень широким
const wave = (x) => 0.11 * Math.sin(x * 0.7 - 0.6) + 0.06 * Math.sin(x * 1.7 + 2.16) + 0.03 * Math.sin(x * 3.1 - 4.08);      // край воды у стекла
const working = (coach) => coach?.phase === "work";
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (t) => Math.max(0, Math.min(1, t)), soft = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

const FLOOR = 0.955, CRATE = -1.95, BITE = [2, 0.1], TOP = [CRATE, 3.5];  // настил причала, ящик, где улов выходит из воды, где отцепляется
const SLOTS = [[-0.45, 0.8], [0.42, 0.82], [0, 0.86], [-0.46, 1.14], [0.44, 1.12], [0.0, 1.22], [-0.2, 1.42]];            // места в ящике, снизу вверх
const HANG = 0.75, DROP = 0.95, LAND = 1.25, FRIDGE = { hang: 1, drop: 1.05, land: 1.4, open: 1.75 };                   // секунды после повтора

// Дальше рисуем только то, что ниже края воды (до y = H) или выше него (до y = -H)
function shore(ctx, y) { ctx.beginPath(); for (let i = -12; i <= 9; i += 0.25) ctx.lineTo(...place(i, wave(i) - 0.05, -2.43)); ctx.lineTo(W + 250, y); ctx.lineTo(-250, y); ctx.clip(); }

export class FishingGame {
  static fetch() { return Promise.all([frames.fetch(), ending.fetch()]); }
  static load() { return frames.load(); }
  static free() { frames.free(); ending.free(); }
  constructor() { this.time = 0; this.pull = 0; this.shade = 1; this.whip = null; this.fly = null; this.crate = []; this.sad = 0; this.slack = 0; this.rest = 0; this.confetti = new Confetti(); this.world = {}; frames.load(); }

  ownPrep = true;                                                        // подготовку показываем сами, поверх сцены
  get ratio() { return pace.ratio; }
  get ready() { frames.load(); return frames.ready; }
  get story() { return t`Чем прямее нога, тем сильнее тянет герой`; }
  finale = 5600;

  onEvent(event) {
    if (event.type === "rep") { this.land(); this.whip = 0; this.shade = 0; this.pull = 0; this.fly = { item: (event.count - 1) % 7, t: 0 }; }
    if (event.type === "done" && this.fly?.t === 0) this.fly = { fridge: true, t: 0 };
  }
  land() { if (this.fly && !this.fly.fridge) { this.crate.push(this.fly.item); this.crate = this.crate.slice(-7); } this.fly = null; }

  draw(ctx, w, h, dt, coach) {
    if (!frames.ready) { frames.load(); loading(ctx, w, h); return; }
    this.time += dt; pace.tick(dt); if (working(coach) && coach.repsDone >= coach.targetReps - 2) ending.load();
    const works = working(coach), tight = works && (coach.step === "hold" || (coach.step === "back" && coach.attempt?.hit));   // тянем, пока улов не вынырнул
    const fridge = this.fly?.fridge ? this.fly.t : 0, stands = fridge > FRIDGE.land && ending.ready, big = coach && coach.repsDone === coach.targetReps - 1 ? 1.3 : 1;
    if (this.whip === null || (works && coach.step === "up" && this.whip > 0.7)) { this.whip = null; this.pull = near(this.pull, tight ? 1 : reach(coach, this.time), dt, 12); }
    this.sad = near(this.sad, coach?.mistake ? 1 : 0, dt, 9); this.slack = coach?.mistake ? Math.min(7, this.slack + dt * 22) : this.sad < 0.05 ? 0 : this.slack;
    if (this.fly) this.fly.t += dt;
    if (!this.fly || (!this.fly.fridge && this.fly.t > DROP)) this.shade = near(this.shade, 1, dt, 3);

    ctx.save(); cover(ctx, w, h, 0.5, SIDE);
    if (stands) { const jolt = Math.exp(-(fridge - FRIDGE.land) * 7) * 12; ctx.translate(0, Math.sin((fridge - FRIDGE.land) * 45) * jolt); }        // холодильник встал, причал тряхнуло
    frames.draw(ctx, "bg", 0, [-SIDE, 0, W + 2 * SIDE, H]);
    this.fishes(ctx);
    const tip = this.hero(ctx, dt, tight, stands);
    if (!coach || (works && coach.repsDone === 0 && !coach.mistake) || preparing(coach)) this.dream(ctx, 1 - clamp((this.pull - 0.1) * 6));
    this.water(ctx, big);
    this.line(ctx, tip);
    this.box(ctx);
    if (this.fly) this.flying(ctx, tip);
    if (fridge > FRIDGE.open) this.confetti.draw(ctx, dt);
    ctx.restore();
    dim(ctx, w, h, this.sad);
  }

  // Герой с удочкой. Возвращает, где сейчас кончик удочки
  hero(ctx, dt, tight, stands) {
    const show = (name, position, options) => { (name === "joy" ? ending : frames).draw(ctx, name === "idle" || name === "err" ? `s${name}` : name, position, name === "joy" ? JOY : HERO, options); const list = TIPS[name], [x, y] = list[Math.round(options?.loop ? position % list.length : position) % list.length]; return [x * W, y * H]; };
    if (stands) return show("joy", this.time * 15, { loop: true });
    if (this.whip !== null) { this.whip += dt / 0.95; const at = Math.min(1, this.whip) * 17; if (this.whip >= 1) { this.whip = null; this.rest = 0; } return show("whip", at); }
    let tip; const alpha = fading(this.sad);
    if (tight && this.pull > 0.97) tip = show("hold", this.time * 10, { loop: true, alpha });
    else if (this.pull < 0.02) { this.rest += dt; tip = show("idle", this.rest * 7, { loop: true, smooth: true, alpha }); }
    else { this.rest = 0; tip = show("pull", this.pull * 27, { alpha }); }
    if (this.sad > 0.02) { const loose = show("err", this.slack, { alpha: this.sad }); tip = mix(tip, loose, this.sad); }
    return tip;
  }

  // Под водой: тень того, что клюнуло, крючок и пузыри. Всё это ниже края воды
  water(ctx, big) {
    const w = this.pull, x = 2.4 - 0.15 * w + 0.06 * Math.sin(this.time * 1.6) + 2.6 * (1 - this.shade), z = -2.08 + 0.73 * w + 0.07 * Math.sin(this.time * 2.1), k = 4.4 * unit(-1) * (1 + 0.14 * w) * big;
    ctx.save(); shore(ctx, H);
    const [sx, sy] = place(x, z, -1);
    ctx.save(); ctx.globalAlpha = soft(this.shade) * 0.95; ctx.translate(sx, sy); ctx.rotate(0.05 * Math.sin(this.time * 1.3)); ctx.drawImage(frames.images.shade[0], -k / 2, -k / 2, k, k); ctx.restore();
    this.hook = this.fly && this.fly.t < DROP ? null : place(1.9 + 0.05 * Math.sin(this.time * 1.7), -0.95 + 1.0 * w + 0.05 * Math.sin(this.time * 2.1));
    if (this.hook && !this.fly?.fridge) { const s = unit(-1.5); ctx.drawImage(frames.images.hook[0], this.hook[0] - s * 0.38, this.hook[1] - s * 0.12, s, s); }
    const count = this.fly?.fridge ? 0 : Math.round(20 * clamp(w * 1.3 - 0.2) + 3);
    for (let i = 0; i < count; i += 1) {
      const p = (this.time * (0.35 + 0.25 * w) + i * 0.271 + i * i * 0.137) % 1, [bx, by] = place(x - 1.4 + 2.8 * ((i * 0.618) % 1) + 0.08 * Math.sin(this.time * 3 + i), -2.6 + 2.6 * p), r = 4 + 9 * ((i * 0.43) % 1);
      ctx.globalAlpha = Math.min(1, (1 - p) * 5, p * 5) * 0.9; ctx.strokeStyle = "#e9fffb"; ctx.lineWidth = 1.6; ctx.fillStyle = "#c8fff433"; ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(bx - r * 0.35, by - r * 0.38, r * 0.2, 0, 7); ctx.fill();
    }
    ctx.restore();
    if (w > 0.75) frames.draw(ctx, "foam", this.time * 12, FOAM, { loop: true, alpha: soft((w - 0.75) * 4) });
    const t = this.fly ? this.fly.t / (this.fly.fridge ? 1.2 : 0.95) : 1, s = this.fly?.fridge ? 1.45 : 1, [fx, fy] = place(...BITE);
    if (t < 1) frames.draw(ctx, "burst", t * 11, [fx + (FOAM[0] - fx) * s, fy + (FOAM[1] - fy) * s, FOAM[2] * s, FOAM[3] * s], { alpha: Math.min(1, (1 - t) * 3) });
  }

  // Леска: от кончика удочки к улову, а когда улов упал, обратно к крючку в воде
  line(ctx, tip) {
    if (this.fly?.fridge && this.fly.t > FRIDGE.drop) return;
    const back = this.fly ? soft((this.fly.t - DROP) / 0.45) : 1, end = this.held ? this.held : this.hook && mix(place(...TOP), this.hook, back);
    if (!end) return;
    const loose = 26 + 60 * this.sad - 24 * clamp(this.pull * 3) - (this.held ? 20 : 0);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(...tip); ctx.quadraticCurveTo((tip[0] + end[0]) / 2 - loose * 0.6, (tip[1] + end[1]) / 2 + loose, ...end); ctx.stroke();
  }

  sprite(ctx, image, [x, y], size, angle = 0) { ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.drawImage(image, -size / 2, -size / 2, size, size); ctx.restore(); }

  // Ящик: дальние вещи, потом ближние, потом передняя стенка ящика из той же картинки фона
  box(ctx) {
    const falling = this.fly && !this.fly.fridge && this.fly.t > DROP, list = this.crate.map((item, i) => ({ item, at: SLOTS[i], bounce: 0 }));
    if (falling && list.length < 7) {
      const t = clamp((this.fly.t - DROP) / (LAND - DROP)), after = this.fly.t - LAND, [x, z] = SLOTS[list.length];
      list.push({ item: this.fly.item, at: [x * t, (TOP[1] - 0.6 - FLOOR) * (1 - t * t) + z * t * t], bounce: after > 0 ? 0.16 * Math.abs(Math.sin(after * 14)) * Math.exp(-after * 7) : 0 });
    }
    for (const { item, at: [x, z], bounce } of list.sort((a, b) => b.at[1] - a.at[1])) this.sprite(ctx, frames.images.item[item], place(CRATE + x, FLOOR + z + bounce, -0.4), 2.6 * 0.52 * unit(-0.4), x * 0.7);
    if (falling && this.fly.t > LAND + 0.5) this.land();
    if (!this.crate.length && !falling) return;
    const [x0, y0] = place(CRATE - 0.81, FLOOR + 0.95, -0.92), [x1, y1] = place(CRATE + 0.81, FLOOR + 0.02, -0.92), k = frames.images.bg[0].width / (W + 2 * SIDE);
    ctx.drawImage(frames.images.bg[0], (x0 + SIDE) * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k, x0, y0, x1 - x0, y1 - y0);
  }

  // Улов вылетает из воды и подлетает на леске к ящику. Холодильник тяжёлый: летит выше, встаёт на причал и открывается
  flying(ctx, tip) {
    const { t, fridge, item } = this.fly; this.held = null;
    if (!fridge) {
      if (t > DROP) return;
      const p = soft(t / HANG), [x, y] = place(BITE[0] + (TOP[0] - BITE[0]) * p, BITE[1] - 0.6 + (TOP[1] - BITE[1]) * p + 1.1 * Math.sin(Math.PI * p)), size = 2.6 * (0.92 - 0.4 * soft((t - 0.3) / 0.6)) * unit(-1.5), swing = 0.7 * (1 - p) + 0.25 * Math.sin(t * 9) * p;
      this.held = [x, y - size * 0.3]; ctx.save(); shore(ctx, -H); this.sprite(ctx, frames.images.item[item], [x, y], size, swing); ctx.restore();                 // выходит из-под воды
      return;
    }
    if (t > FRIDGE.land && ending.ready) {
      const open = (t - FRIDGE.open) / 0.75, dust = (t - FRIDGE.land) / 0.6;
      ending.draw(ctx, "door", open < 1 ? clamp(open) * 11 : 12 + ((t - FRIDGE.open) * 10) % 8, DOOR);
      if (dust < 1) for (let i = 0; i < 12; i += 1) { const side = i % 2 ? 1 : -1, [x, y] = place(side * (0.95 + (0.3 + 0.12 * i) * dust ** 0.5), FLOOR + 0.12 + 0.25 * dust * ((i * 0.37) % 1), -1); ctx.fillStyle = "#fff6e8"; ctx.globalAlpha = 1 - dust; ctx.beginPath(); ctx.arc(x, y, (7 + (i * 5) % 9) * (1 - 0.4 * dust), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      return;
    }
    const p = soft(t / FRIDGE.hang), fall = clamp((t - FRIDGE.drop) / (FRIDGE.land - FRIDGE.drop)) ** 2, stand = FLOOR + 0.1 + 1.7, x = BITE[0] + (0.05 - BITE[0]) * p, z = -1.6 + (stand + 0.7 + 1.6) * p + 0.5 * Math.sin(Math.PI * p) - 0.7 * fall, size = 4.2 * unit(-0.5), at = place(x, z, -0.5);
    this.held = [at[0], at[1] - size * 0.38];
    ctx.save(); shore(ctx, -H); this.sprite(ctx, frames.images.fr[0], at, size, 0.5 * (1 - p) + 0.08 * Math.sin(t * 8) * (1 - fall)); ctx.restore();
  }

  // Рыбки плавают туда и обратно. Вот их он и не может поймать
  fishes(ctx) {
    for (const [item, x, z, swim, speed, size] of [[7, -1.6, -1.5, 2.2, 0.35, 0.62], [8, 4.4, -2.7, 1.3, 0.5, 0.42], [9, -4.6, -2.5, 1.2, 0.42, 0.4]]) {
      const a = this.time * speed + item, turn = Math.max(-1, Math.min(1, Math.cos(a) * 6)), s = 2.6 * size * unit(-1.5), [sx, sy] = place(x + swim * Math.sin(a), z + 0.12 * Math.sin(a * 3.1));
      ctx.save(); ctx.translate(sx, sy); ctx.scale(turn || 0.01, 1); ctx.rotate(0.06 * Math.sin(this.time * 7 + item)); ctx.globalAlpha = 0.94; ctx.drawImage(frames.images.item[item], -s / 2, -s / 2, s, s); ctx.restore();
    }
  }

  // Мысль героя: он хочет рыбу. Видна, пока ничего не поймал
  dream(ctx, alpha) {
    if (alpha < 0.02) return;
    const y = 4 * Math.sin(this.time * 2); ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = "#fffdf6"; ctx.beginPath();
    for (const [x, z, r] of [[-2.52, 2.35, 7], [-2.3, 2.55, 12], [-1.72, 2.95, 44], [-1.25, 3.0, 50], [-0.78, 2.94, 42], [-1.45, 3.28, 38], [-1.02, 3.24, 38], [-1.05, 2.64, 40], [-1.5, 2.62, 38]]) { const [px, py] = place(x, z, -1); ctx.moveTo(px, py + y); ctx.arc(px, py + y, r, 0, 7); }
    ctx.fill();
    const [px, py] = place(-1.25, 2.93, -1); this.sprite(ctx, frames.images.item[7], [px, py + y], 132); ctx.restore();
  }
}
