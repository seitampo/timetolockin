// «Оркестр», касания пальцев. У каждого пальца своя клавиша. Коснулся, и герой прыгает на неё, клавиша звучит, а в окошке над ней просыпается музыкант.
// Кто проснулся, играет дальше, и к концу круга звучит весь оркестр. На втором круге музыкант под пальцем играет соло. Ошибся: музыка замолкает, пока человек не начнёт заново.
import { t } from "../js/i18n.js";
import { Sound } from "../js/voice.js";
import { Confetti, Frames, H, SCALE, W, cover, dim, fading, loading, near, pace, reach } from "./frames.js";
import { AT, GEO, SHEETS } from "./band-data.js";
import { Dresser } from "./wear.js";

const COUNT = { idle: 12, duck: 10, leap: 10, hold: 12, err: 10, joy: 16 };
const frames = new Frames({ bandbg: 1, bandall: SHEETS }, new Dresser("band"), [], COUNT);
const SIDE = 160;                                                        // фон шире сцены на столько с каждой стороны
const { stand, keys, down: SINK, feet, wins, bulbs, unit } = GEO, FLOOR = keys[0][1], MIDDLE = W / 2;
const COLORS = ["#ff4b5c", "#ffc21c", "#33bd62", "#3485f2"], POSES = 11, BULBS = bulbs[0].length, INNER = 1.175 * unit * 25 / 26.11;      // INNER: радиус окошка внутри рамы
const TEMPO = 1.85;                                                      // ударов в секунду
const clamp = (v) => Math.max(0, Math.min(1, v)), soft = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, v) => a + (b - a) * v, two = (i) => String(i).padStart(2, "0");

// ---------- музыка: восемь шагов в такте, четыре такта по кругу ----------
const CHORDS = [[262, 330, 392], [349, 440, 523], [392, 494, 587], [262, 330, 392]], BASS = [131, 175, 196, 131];
const TUNE = [784, 0, 659, 0, 784, 0, 1047, 0, 880, 0, 698, 880, 1047, 0, 880, 0, 784, 0, 988, 0, 1175, 0, 988, 784, 1047, 0, 784, 659, 523, 0, 0, 0];
const PART = [
  (step, loud, delay) => { if (step % 4 === 0) Sound.note(84, 0.2, 0.2 * loud, delay, "sine"); else if (step % 4 === 2) { Sound.note(176, 0.1, 0.06 * loud, delay, "triangle"); Sound.hiss(0.1, 0.035 * loud, delay, 1800); } },
  (step, loud, delay) => Sound.hiss(step % 2 ? 0.05 : 0.09, (step % 2 ? 0.022 : 0.04) * loud, delay, 6500),
  (step, loud, delay) => { const bar = step >> 3; if (step % 4 === 2) for (const f of CHORDS[bar]) Sound.note(f, 0.2, 0.016 * loud, delay, "sawtooth"); if (step % 4 === 0) Sound.note(BASS[bar], 0.26, 0.05 * loud, delay, "triangle"); },
  (step, loud, delay) => { if (TUNE[step]) { Sound.note(TUNE[step], 0.3, 0.03 * loud, delay, "triangle"); Sound.note(TUNE[step], 0.26, 0.009 * loud, delay, "square"); } },
];
// Где музыкант между двумя крайними позами: медведь бьёт в каждый удар, утка трясёт вдвое чаще, лягушка и слон качаются плавно
const SWAY = [(b) => Math.cos(Math.PI * b), (b) => Math.cos(2 * Math.PI * b), (b) => Math.cos(Math.PI * b), (b) => Math.sin(Math.PI * b)];

export class OrchestraGame {
  static fetch() { return frames.fetch(); }
  static load() { return frames.load(); }
  static free() { frames.free(); }
  constructor() {
    this.time = 0; this.beat = 0; this.arm = 0; this.sad = 0; this.camera = 0.5; this.x = MIDDLE; this.lift = 0; this.at = null; this.jump = null; this.squash = 0; this.finish = 0; this.steps = 0; this.left = -9;
    this.press = [0, 0, 0, 0]; this.glow = [0, 0, 0, 0]; this.awake = [-1, -1, -1, -1]; this.notes = []; this.rings = []; this.confetti = new Confetti(); frames.load();
  }

  ownPrep = true;                                                        // подготовку показываем сами, поверх сцены
  get ratio() { return pace.ratio; }
  get ready() { frames.load(); return frames.ready; }
  get story() { return t`Касаешься пальца, и в окошке просыпается музыкант`; }
  finale = 6400;
  // Сколько секунд герой летит до нужной клавиши: на столько позже звучит её нота
  get flight() { const key = this.goal ?? 0; return this.stays(key) ? 0 : this.span(key); }
  // Палец на миг разошёлся и снова сошёлся: герой уже на этой клавише и просто нажимает ещё раз
  stays(key) { return this.at === key && this.time - this.left < 1; }
  span(key) { return 0.24 + 0.05 * this.far(key); }
  far(key) { return (Math.abs(keys[key][0] - this.x) / (keys[1][0] - keys[0][0])); }

  onEvent() {}                                                            // всё нужное видно по самому тренеру

  draw(ctx, w, h, dt, coach) {
    frames.load(); if (!frames.ready) { loading(ctx, w, h); return; }
    pace.tick(dt); this.time += dt;
    // Левая рука на экране зеркальна правой, поэтому указательный у неё справа
    const slot = (part) => (coach?.side === "left" ? 3 - part : part), works = coach?.phase === "work", done = coach?.phase === "done", party = !coach || (done && !coach.enough), bad = Boolean(coach?.mistake);
    const attempt = works && !bad && coach.attempt, held = Boolean(attempt && (coach.step === "hold" || attempt.hit)), key = works ? slot(coach.part) : null; this.goal = key;
    this.arm = near(this.arm, held || party ? 0 : reach(coach, this.time), dt, 14); this.sad = near(this.sad, bad ? 1 : 0, dt, 9);
    this.finish = done ? this.finish + dt : party ? 9 : 0;

    if (held && !this.held && !this.stays(key)) this.leap(key);
    if (this.held && !held) this.left = this.time;
    this.held = held; if (party && !this.jump) this.dance(dt);
    this.fly(dt);
    const pressed = this.jump ? null : held ? key : party && this.rest > 0 ? this.at : null;
    for (let i = 0; i < 4; i += 1) this.press[i] = near(this.press[i], pressed === i ? 1 : 0, dt, 34);
    this.squash = Math.max(0, this.squash - dt * 5);

    // Кто проснулся. Решает счёт тренера, поэтому после паузы и ошибки никто не засыпает
    let playing = 0;
    for (let part = 0; part < 4; part += 1) {
      const i = slot(part), up = party || (coach && (coach.repsDone > part || (attempt && attempt.hit && coach.part === part))); if (up) playing += 1;
      if (up && this.awake[i] < 0) { this.awake[i] = coach && !party ? 0 : 9; if (coach) this.burst(i, 6, false); } else if (up) this.awake[i] += dt; else this.awake[i] = -1;
      this.glow[i] = near(this.glow[i], up ? 1 : 0, dt, 12);
    }
    this.solo = held && coach.repsDone >= 4 && !this.jump ? key : null;
    if (dt > 0 && !bad && !(works && coach.problem)) this.music(dt, party, Boolean(coach) && playing > 0);

    ctx.save();
    const narrow = clamp((1.5 - w / h) / 0.4), spot = key === null || this.far(key) > 1.2 ? (key === null || held ? this.x : keys[key][0]) : (keys[key][0] + this.x) / 2;      // узкий экран: картинка едет за героем и нужной клавишей
    this.camera = near(this.camera, spot / W, dt, 4); cover(ctx, w, h, mix(0.5, this.camera, narrow), SIDE);
    frames.draw(ctx, "bandbg", 0, [-SIDE, 0, W + 2 * SIDE, H]);
    for (let i = 0; i < 4; i += 1) this.window(ctx, i, works && i === key && !(attempt && attempt.hit), held && !this.jump ? coach.holdProgress : 0);
    for (let i = 0; i < 4; i += 1) this.key(ctx, i, works && i === key && !held && !bad);
    if (works && !held && !bad) this.beam(ctx, key);
    this.ring(ctx, dt); this.shadow(ctx); this.fall(ctx, dt, true); this.hero(ctx, held, party); this.fall(ctx, dt, false);
    if (party && this.finish > 0.4) this.confetti.draw(ctx, dt);
    ctx.restore();
    dim(ctx, w, h, this.sad);
  }

  sprite(ctx, name, alpha = 1) {
    if (alpha < 0.01) return; const [sheet, sx, sy, sw, sh, x, y] = AT[name], was = ctx.globalAlpha; ctx.globalAlpha = was * alpha;
    ctx.drawImage(frames.images.bandall[sheet], sx * SCALE, sy * SCALE, sw * SCALE, sh * SCALE, x / 2, y / 2, sw / 2, sh / 2); ctx.globalAlpha = was;
  }

  // ---------- герой ----------
  leap(key) { const far = this.far(key); this.jump = { from: this.x, to: keys[key][0], key, v: 0, span: this.span(key), high: 74 + 30 * far, flip: far > 2.5 ? Math.sign(keys[key][0] - this.x) : 0 }; }
  fly(dt) {
    const { jump } = this; if (!jump) return;
    jump.v = Math.min(1, jump.v + dt / jump.span); this.x = mix(jump.from, jump.to, jump.v); this.lift = 4 * jump.high * jump.v * (1 - jump.v);
    if (jump.v < 1) return;
    this.jump = null; this.at = jump.key; this.lift = 0; this.squash = 1; this.rest = 1; this.rings.push({ key: jump.key, v: 0 }); this.burst(jump.key, 4, true);
  }
  // Финал: герой скачет по клавишам, и каждая звучит
  dance(dt) {
    this.rest = (this.rest ?? 0) - dt * TEMPO / 2; if (this.rest > 0 || this.finish < 0.5) return;
    const path = [1, 2, 3, 2, 1, 0]; let next = path[this.steps % path.length]; if (next === this.at) next = path[(this.steps += 1) % path.length]; this.steps += 1; this.leap(next);
  }
  hero(ctx, held, party) {
    const { x, jump } = this, sink = this.at === null || jump ? 0 : SINK * this.press[this.at], was = ctx.globalAlpha, alpha = fading(this.sad), show = (name, pose) => frames.cut(ctx, name, Math.round(pose)), sway = (name, v) => show(name, (v + 1) / 2 * (COUNT[name] - 1));
    ctx.save(); ctx.translate(x - stand[0], sink - this.lift);
    if (jump && jump.flip) { ctx.translate(stand[0], stand[1] - 120); ctx.rotate(jump.flip * 2 * Math.PI * soft(jump.v * 1.25 - 0.12)); ctx.translate(-stand[0], 120 - stand[1]); }
    ctx.globalAlpha = was * alpha;
    if (alpha > 0.01) {
      if (jump) show("leap", jump.v * 9); else if (this.squash > 0) show("duck", 9 * Math.sin(Math.PI * Math.min(1, 0.25 + this.squash * 0.75)) * (0.35 + 0.65 * this.squash));
      else if (held) sway("hold", Math.sin(Math.PI * this.beat)); else if (party) sway("joy", Math.sin(Math.PI * this.beat)); else if (this.arm > 0.04) show("duck", this.arm * 9); else frames.round(ctx, "idle", (this.time * 6) % COUNT.idle);
    }
    ctx.globalAlpha = was * this.sad; if (this.sad > 0.02) sway("err", Math.sin(this.time * 7)); ctx.globalAlpha = was; ctx.restore();
  }
  shadow(ctx) {
    const high = clamp(this.lift / 170), r = 62 + 14 * high, sink = this.at === null || this.jump ? 0 : SINK * this.press[this.at]; ctx.save(); ctx.translate(this.x + 5 + 10 * high, FLOOR - 1 + sink); ctx.scale(1, 0.24);
    const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r); g.addColorStop(0, `rgba(48,18,84,${0.5 - 0.3 * high})`); g.addColorStop(1, "rgba(48,18,84,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore();
  }

  // ---------- клавиши ----------
  key(ctx, i, wanted) {
    if (wanted) this.sprite(ctx, `up${two(i)}`, 0.55 + 0.45 * Math.sin(this.time * 5));
    this.sprite(ctx, `down${two(i)}`, this.press[i]);
    if (!wanted) return;                                                 // чья очередь: по светлому кругу клавиши расходятся кольца
    for (const shift of [0, 0.5]) { const v = (this.time * 0.8 + shift) % 1; this.circle(ctx, i, 0.4 + 1.0 * v, (1 - v) * Math.min(1, v * 6), 8); }
  }
  // Луч из окошка на клавишу: чья очередь, видно издалека
  beam(ctx, i) {
    const [x] = keys[i], top = feet[i][0], y = feet[i][1] + 26, wide = 78, bottom = FLOOR + 1, light = ctx.createLinearGradient(0, y, 0, bottom); ctx.save(); ctx.globalAlpha *= 0.8 + 0.2 * Math.sin(this.time * 5);
    light.addColorStop(0, "rgba(255,246,214,0.1)"); light.addColorStop(1, "rgba(255,246,214,0.5)"); ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(top - 34, y); ctx.lineTo(top + 34, y); ctx.lineTo(x + wide, bottom); ctx.ellipse(x, bottom, wide, wide * 0.34, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  circle(ctx, i, size, alpha, line) {
    const r = 68 * size; ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(keys[i][0], FLOOR + 1); ctx.scale(1, 0.34); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = line * 1.6; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.restore();
  }
  ring(ctx, dt) { this.rings = this.rings.filter((one) => (one.v += dt * 2.4) < 1); for (const { key, v } of this.rings) this.circle(ctx, key, 0.6 + 1.3 * soft(v), 1 - v, 9 * (1 - v) + 2); }

  // ---------- окошки ----------
  // target: на это окошко сейчас работает человек, лампочки по кругу показывают, сколько осталось держать
  window(ctx, i, target, held) {
    const name = `win${two(i)}`, [cx, cy] = wins[i], glow = this.glow[i], age = this.awake[i];
    if (!target && glow > 0.98) this.sprite(ctx, name);
    else {
      if (glow > 0.01) { ctx.save(); this.hole(ctx, cx, cy); ctx.clip(); this.sprite(ctx, name, glow); ctx.restore(); }
      const lit = target ? Math.round(held * BULBS) : age >= 0 ? BULBS : 0, chase = target && !held ? Math.floor(this.time * 9) % BULBS : -1;
      if (lit || chase >= 0) { ctx.save(); ctx.beginPath(); bulbs[i].forEach(([x, y], n) => { if (n < lit || n === chase || (chase >= 0 && n === (chase + 7) % BULBS)) { ctx.moveTo(x + 8, y); ctx.arc(x, y, 8, 0, 7); } }); ctx.clip(); this.sprite(ctx, name); ctx.restore(); }
    }
    ctx.save(); this.hole(ctx, cx, cy); ctx.clip(); this.player(ctx, i, age); ctx.restore();
    if (age < 0) this.dream(ctx, i);
  }
  hole(ctx, x, y) { ctx.beginPath(); ctx.moveTo(x - INNER, feet[i0(x)][1] + 14); ctx.lineTo(x - INNER, y); ctx.arc(x, y, INNER, Math.PI, 0); ctx.lineTo(x + INNER, feet[i0(x)][1] + 14); ctx.closePath(); }
  player(ctx, i, age) {
    const [x, y] = feet[i], loud = this.solo === i, awake = age > 0.14, b = this.beat; let sx = 1, sy = 1, up = 0;
    if (!awake) { const v = age < 0 ? 0.012 * Math.sin(this.time * 2 + i * 1.7) : -0.16 * (age / 0.14); sy = 1 + v; sx = 1 - v * 0.6; }        // спит и дышит, потом приседает и вскакивает
    else { const v = age - 0.14, pop = 0.24 * Math.exp(-5 * v) * Math.cos(17 * v); sy = 1 + pop; sx = 1 - 0.6 * pop; up = 34 * Math.max(0, Math.sin(Math.min(Math.PI, v * 9))) + (loud || this.finish ? 9 * Math.abs(Math.sin(Math.PI * b)) : 0); }
    ctx.fillStyle = `rgba(60,24,90,${0.26 - up * 0.003})`; ctx.beginPath(); ctx.ellipse(x + 3, y + 1, 48, 8, 0, 0, 7); ctx.fill();
    ctx.translate(x, y - up); ctx.scale(sx, sy); ctx.translate(-x, -y); this.sprite(ctx, awake ? `play${i}${two(Math.round((SWAY[i](b) + 1) / 2 * (POSES - 1)))}` : `nap${i}00`);
  }
  dream(ctx, i) {
    const [x, y] = feet[i]; ctx.save(); ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
    for (let n = 0; n < 2; n += 1) { const v = (this.time * 0.34 + i * 0.23 + n * 0.5) % 1; ctx.globalAlpha = 0.9 * Math.min(1, v * 5) * (1 - v); ctx.font = `700 ${Math.round(13 + 13 * v)}px "Golos Text", system-ui, sans-serif`; ctx.fillText("Z", x + 34 + 20 * v + 4 * Math.sin(v * 9), y - 112 - 34 * v); }
    ctx.restore();
  }

  // ---------- ноты ----------
  // low: ноты взлетают с клавиши по бокам от героя и позади него, иначе вырываются из окошка над музыкантом
  burst(i, count, low) { for (let n = 0; n < count; n += 1) { const side = n - (count - 1) / 2; this.notes.push({ i, low, age: -n * 0.05, x: low ? keys[i][0] + Math.sign(side) * 52 : feet[i][0], y: low ? FLOOR - 26 : feet[i][1] - 156, way: side * (low ? 34 : 44), high: (low ? 120 : 50) + (n * 37) % 50, two: n % 3 === 0, size: 0.5 + ((n * 7) % 4) * 0.06 }); } }
  fall(ctx, dt, behind) {
    if (behind) this.notes = this.notes.filter((note) => (note.age += dt) < 1.3);
    for (const { i, age, x, y, way, high, two: pair, size, low } of this.notes) {
      if (age < 0 || Boolean(low) !== behind) continue; const v = age / 1.3, name = `note${two(i + (pair ? 4 : 0))}`, [, , , sw, sh, px, py] = AT[name], cx = (px + sw / 2) / 2, cy = (py + sh / 2) / 2;
      ctx.save(); ctx.translate(x + way * (1 - (1 - v) ** 3) * 1.5, y - high * (1 - (1 - v) ** 2)); ctx.rotate(0.25 * Math.sin(age * 6 + way)); const k = size * 1.5 * soft(v * 7); ctx.scale(k, k); ctx.translate(-cx, -cy); this.sprite(ctx, name, clamp((1 - v) * 3)); ctx.restore();
    }
  }

  // Рисунок и звук идут по одному счёту. Звук заказываем чуть вперёд, чтобы ритм не зависел от частоты кадров
  music(dt, party, heard) {
    const before = Math.floor(this.beat * 2); this.beat += dt * TEMPO; const now = Math.floor(this.beat * 2); if (now === before) return;
    const delay = Math.max(0, 0.1 - (this.beat * 2 - now) / (2 * TEMPO)), step = now % 32;
    for (let i = 0; i < 4; i += 1) {
      if (this.awake[i] < 0.14) continue; if (heard) PART[i](step, party ? 1.5 : this.solo === i ? 1.7 : 0.7, delay);
      if ((party || this.solo === i) && step % 4 === i % 4) this.notes.push({ i, age: 0, x: feet[i][0] + 30, y: feet[i][1] - 128, way: ((now * 29) % 80) - 40, high: 84, two: now % 3 === 0, size: 0.46 });
    }
  }
}
const i0 = (x) => wins.findIndex((one) => one[0] === x);
export const PARTS = frames;                                             // для проверок
