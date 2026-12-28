// «Рогатка», рука назад. Отводишь руку, рогатка натягивается, и на навесе одна за другой загораются лампочки. Продержал, пока горят все: мяч летит и сбивает банку.
// Последний мяч сбивает всё, что осталось, и герой получает кубок. Ошибся: резинка провисает, лампочки гаснут, игра ждёт.
import { t } from "../js/i18n.js";
import { Confetti, Frames, H, SCALE, W, cover, dim, fading, loading, near, pace, reach } from "./frames.js";
import { AT, HAND, SHEETS } from "./sling-data.js";
import { Dresser } from "./wear.js";

const POSES = { idle: 6, pull: 26, hold: 6, yes: 8, err: 6, joy: 12 }, TURN = 4;       // joy: первые четыре кадра герой поворачивается к нам, дальше пляшет по кругу
const frames = new Frames({ slingbg: 1, slingset: SHEETS }, new Dresser("sling"), [], POSES);
const SIDE = 160;                                                        // фон шире сцены на столько с каждой стороны
const clamp = (v) => Math.max(0, Math.min(1, v)), soft = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, v) => a + (b - a) * v, blend = (a, b, v) => a.map((x, i) => mix(x, b[i], v));
const toward = (value, goal, step) => value + Math.max(-step, Math.min(step, goal - value));

// Точка мира Blender на картинке: x вправо, y в глубину, z вверх. Камера и числа те же, что в tools/scenes/sling.py
const unit = (y) => W * 50 / 36 / (24 + y), place = (x, y, z) => [W / 2 + x * unit(y), 193.33 + (5.4 - z) * unit(y)];
const STALL = 5.15, DEEP = 1.4, TOP = 1.43, CAN = 0.98, STEP = 0.99;     // тир: середина, глубина пирамиды, прилавок, высота банки, шаг между банками
const LIE = [[1.15, -1.55], [2.35, -2.45], [3.65, -1.45], [4.75, -2.6], [1.05, -3.45], [6.75, -1.1], [5.45, -1.45], [3.55, -3.55], [6.9, -2.65], [5.95, -3.6]];      // где банка лежит на земле
export const CANS = [3, 2, 1, 0].flatMap((last, row) => Array.from({ length: last + 1 }, (_, i) => ({ row, x: STALL + (i - last / 2) * STEP, z: TOP + row * 0.985 + CAN / 2, color: (row * 2 + i) % 5 })));
const ROLL = place(3.2, DEEP, 4), BALL = place(-2.4, -0.8, 1.7), LAMP = place(STALL - 0.35, 0.1, 5.97);       // где предмет стоял, когда его снимали
const TIPS = [[-0.83, -1.26, 1.85], [-1.67, -0.34, 1.85]].map((p) => place(...p)), REST = place(-1.12, -0.8, 1.42), FORK = place(-1.25, -0.8, 1.85), COUNTER = place(0, 2.37, TOP)[1];
const CRATE = [[-0.6, -0.2, 0.72], [0.05, -0.22, 0.74], [0.64, -0.18, 0.72], [-0.34, 0.22, 0.8], [0.36, 0.24, 0.8], [-0.24, -0.02, 1.22], [0.4, -0.02, 1.22]].map(([x, y, z]) => place(x - 7.25, y + 1.7, z)), COLORS = [4, 1, 2, 3], SMALL = unit(1.7) / unit(-0.8);
const FLIGHT = 0.36, FALL = 0.95, LAND = 0.72, YES = 0.85, HOP = 0.5, STAND = 1.5, CUP = 0.75;      // секунды: мяч летит, банка падает (LAND доля до земли), герой радуется, новый мяч прыгает в руку, перерыв перед новой пирамидой, падает кубок

// Какие банки падают от каждого попадания. Обычно по одной, а последнее сбивает всё, что осталось. Повторов больше девяти: пирамид несколько
const ORDER = [9, 7, 8, 4, 5, 6, 0, 1, 2, 3];
export function rounds(total) { const n = Math.ceil(total / 9); return Array.from({ length: n }, (_, i) => Math.floor((total + i) / n)); }
// Что лежит на земле после shots попаданий. fresh: сбитую целиком пирамиду уже поставили заново
export function fallen(total, shots, fresh = false) {
  let left = shots; const list = rounds(total);
  for (const [i, size] of list.entries()) { if (left < size) return ORDER.slice(0, left); if (left === size && (i === list.length - 1 || !fresh)) return ORDER; left -= size; }
  return ORDER;
}

export class SlingshotGame {
  static fetch() { return frames.fetch(); }
  static load() { return frames.load(); }
  static free() { frames.free(); }
  constructor() { Object.assign(this, { time: 0, arm: 0, sad: 0, lamps: 0, shots: null, hits: 0, since: 9, yes: null, snap: 9, end: 0, shake: 0, ball: { mode: "hand", t: 0 }, cans: CANS.map(() => ({ v: 0, wait: 0 })), confetti: new Confetti(), world: {} }); frames.load(); }

  ownPrep = true;
  get ratio() { return pace.ratio; }
  get ready() { frames.load(); return frames.ready; }
  get story() { return t`Отводишь руку назад, и рогатка натягивается`; }
  finale = 6400;
  onEvent() {}                                                           // всё нужное видно по самому тренеру

  draw(ctx, w, h, dt, coach) {
    const flip = coach?.side === "left"; if (frames.dresser && coach) frames.dresser.mirror = flip;      // человек стоит другим боком: вся сцена зеркально
    frames.load(); if (!frames.ready) { loading(ctx, w, h); return; }
    this.time += dt; pace.tick(dt); this.step(dt, coach);
    ctx.save(); this.camera(ctx, w, h, dt, flip);
    frames.draw(ctx, "slingbg", 0, [-SIDE, 0, W + 2 * SIDE, H]);
    this.lights(ctx); this.tower(ctx); this.ground(ctx); this.crate(ctx); this.shadow(ctx); this.cup(ctx);
    this.hero(ctx); this.sling(ctx); this.flying(ctx); this.burst(ctx);
    if (this.won > CUP + 0.2) this.confetti.draw(ctx, dt);
    ctx.restore();
    dim(ctx, w, h, this.sad);
  }

  // На широком экране видно всё сразу. На узком смотрим на героя, а после выстрела на банки
  camera(ctx, w, h, dt, flip) {
    const wide = Math.min(W + 2 * SIDE, w * H / h), away = this.ball.mode === "fly" || this.since < 1.25 || (this.over && this.won === 0), goal = this.won > 0 ? 0.255 : away ? 0.785 : 0.32; this.look = this.look === undefined ? goal : near(this.look, goal, dt, away ? 9 : 4);
    const focus = mix(0.5, this.look, clamp((1150 - wide) / 400)); cover(ctx, w, h, flip ? 1 - focus : focus, SIDE); if (flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  }

  step(dt, coach) {
    const works = coach?.phase === "work", attempt = works && !coach.mistake && coach.attempt, done = coach?.phase === "done", total = this.total = coach?.targetReps || this.total || 8, fired = Boolean(attempt && attempt.hit), shots = (coach ? coach.repsDone : this.shots ?? 3) + (fired ? 1 : 0), { ball } = this;
    if (this.shots === null) { this.shots = this.hits = shots; for (const i of fallen(total, shots, true)) this.cans[i].v = 1; if (shots >= total) ball.mode = "none"; }
    this.tight = attempt && !fired && coach.step === "hold"; this.over = done;

    if (shots > this.shots) { this.from = this.grip; this.shots = shots; this.aim = this.target(); Object.assign(ball, { mode: "fly", t: 0, color: this.color(shots - 1), x: this.from[6], y: this.from[7] }); this.yes = 0; this.snap = 0; }
    if (shots < this.shots) { this.shots = shots; this.hits = Math.min(this.hits, shots); if (ball.mode === "fly") ball.mode = "none"; }       // повтор не засчитан: банка прыгает на место
    this.since += dt; this.snap += dt; this.shake = near(this.shake, 0, dt, 5);
    if (this.yes !== null && (this.yes += dt / YES) >= 1) this.yes = null;

    ball.t += dt;
    if (ball.mode === "fly" && ball.t >= FLIGHT) { this.hits = this.shots; this.since = 0; this.shake = 1; ball.mode = "drop"; ball.t = 0; let n = 0; for (const i of fallen(total, this.hits)) if (!this.cans[i].v) this.cans[i].wait = 0.055 * n++; }
    if (ball.mode === "drop" && ball.t > 0.6) ball.mode = "none";
    if (ball.mode === "none" && !fired && !done && this.yes === null && shots < total && this.since > 0.6) { ball.mode = "hop"; ball.t = 0; ball.color = this.color(shots); }
    if (ball.mode === "hop" && ball.t >= HOP) ball.mode = "hand";
    if (done && ball.mode !== "drop" && ball.mode !== "none" && ball.mode !== "fly" && ball.mode !== "back") { ball.mode = "back"; ball.t = 0; this.snap = 0; this.from = this.grip; }      // попытки кончились раньше: мяч возвращается в ящик
    const down = fallen(total, this.hits, !fired && this.since > STAND);
    this.cans.forEach((can, i) => { if (can.wait > 0) can.wait -= dt; else can.v = toward(can.v, down.includes(i) ? 1 : 0, dt / FALL); });

    const armed = ball.mode === "hand" || ball.mode === "hop"; this.arm = near(this.arm, !armed || done ? 0 : this.tight ? 1 : reach(coach, this.time), dt, 12);
    const charge = done ? (this.hits ? 10 : 0) : fired || this.since < 0.9 ? 10 : attempt ? 3 * this.arm + 7 * soft(this.tight ? coach.holdProgress : 0) : coach && !coach.mistake && works ? 0 : coach?.mistake ? 0 : 3 * this.arm; this.lamps = near(this.lamps, charge, dt, charge < this.lamps ? 7 : 14);
    this.sad = near(this.sad, coach?.mistake ? 1 : 0, dt, 9);
    this.end = done && this.hits > 0 && ball.mode !== "fly" && this.since > 0.7 && this.yes === null ? this.end + dt : 0; this.won = this.end && !coach.enough ? this.end : 0;
  }
  color(n) { return COLORS[n % COLORS.length]; }
  // Куда летит мяч: в банку, которая упадёт, а последний в середину оставшихся
  target() {
    const was = fallen(this.total, this.shots - 1, true), next = fallen(this.total, this.shots).filter((i) => !was.includes(i)), mean = (key) => next.reduce((sum, i) => sum + CANS[i][key], 0) / next.length, [x, y] = place(next.length > 1 ? mean("x") - 0.9 : mean("x"), DEEP, mean("z")); return [x - 26, y - 4];
  }

  // Картинка с листа. Без сдвига она встаёт туда, где её сняли
  sprite(ctx, name, alpha = 1) {
    if (alpha < 0.01 || !AT[name]) return; const [sheet, sx, sy, sw, sh, x, y, k = 1] = AT[name], was = ctx.globalAlpha; ctx.globalAlpha = was * alpha;
    ctx.drawImage(frames.images.slingset[sheet], sx * SCALE, sy * SCALE, sw * SCALE, sh * SCALE, x / 2, y / 2, sw * k / 2, sh * k / 2); ctx.globalAlpha = was;
  }
  // Предмет, снятый в точке from, рисуем в точке to
  put(ctx, name, from, to, { scale = 1, angle = 0, alpha = 1 } = {}) { ctx.save(); ctx.translate(to[0], to[1]); ctx.rotate(angle); ctx.scale(scale, scale); ctx.translate(-from[0], -from[1]); this.sprite(ctx, name, alpha); ctx.restore(); }

  // Лампочки: сколько горит, столько и набрал. Попал: бегут по кругу
  lights(ctx) {
    const party = (this.since < 0.9 && this.hits > 0) || this.end > 0;
    for (let i = 0; i < 10; i += 1) {
      const on = clamp(this.lamps - i) * (party ? 0.35 + 0.65 * clamp(1.4 * Math.sin(this.time * 13 - i * 1.26) + 0.5) : 1); if (on < 0.02) continue;
      const x = LAMP[0] + (i - 4) * 0.7 * unit(0.1), y = LAMP[1]; this.put(ctx, "lamp00", LAMP, [x, y], { alpha: Math.min(1, on * 1.5) });
      ctx.save(); ctx.globalCompositeOperation = "lighter"; const glow = ctx.createRadialGradient(x, y, 4, x, y, 30); glow.addColorStop(0, `rgba(255,196,70,${0.5 * on})`); glow.addColorStop(1, "rgba(255,170,40,0)"); ctx.fillStyle = glow; ctx.fillRect(x - 30, y - 30, 60, 60); ctx.restore();
    }
  }

  // Банки, которые ещё стоят. За ними падает мяч
  tower(ctx) {
    const number = (i) => `0${i}`, up = this.cans.map((can, i) => i).filter((i) => this.cans[i].v < 0.02);
    for (const i of up) this.sprite(ctx, `cansh${number(i)}`);
    const { ball } = this;
    if (ball.mode === "drop") { const v = ball.t, x = this.aim[0] + 20 + 150 * v, y = this.aim[1] - 170 * v + 1100 * v * v; ctx.save(); ctx.beginPath(); ctx.rect(this.aim[0] - 60, 0, 300, COUNTER); ctx.clip(); this.put(ctx, `ball0${ball.color}`, BALL, [x, y], { scale: unit(2.1) / unit(-0.8), angle: 9 * v + 5 }); ctx.restore(); }
    for (const i of up) {
      const angle = this.shake * 0.05 * Math.sin(this.time * 34 + i * 2) * (CANS[i].row + 1) * 0.5; if (Math.abs(angle) < 0.002) { this.sprite(ctx, `can${number(i)}`); continue; }
      const foot = place(CANS[i].x, DEEP, CANS[i].z - CAN / 2); this.put(ctx, `can${number(i)}`, foot, foot, { angle });
    }
  }
  ground(ctx) { for (const i of LIE.map((_, k) => k).sort((a, b) => LIE[b][1] - LIE[a][1])) { const { v } = this.cans[i]; if (v > 0.9) this.sprite(ctx, `lie0${i}`, (v - 0.9) * 10); } }
  // Банка в воздухе: подпрыгнула, перелетела через прилавок, упала на землю и ещё раз подскочила. Обратно летит тем же путём
  flying(ctx) {
    this.cans.forEach(({ v }, i) => {
      if (v < 0.02 || v >= 1) return; const { x, z, color } = CANS[i], [lx, ly] = LIE[i], s = Math.min(1, v / LAND), after = Math.max(0, (v - LAND) / (1 - LAND)), deep = mix(DEEP, ly, s), high = mix(z, 0.47, s) + 4 * 1.0 * s * (1 - s) + 4 * 0.24 * after * (1 - after);
      this.put(ctx, `roll${String(color * 12 + (Math.floor(v * 17) + 11) % 12).padStart(2, "0")}`, ROLL, place(mix(x, lx, s), deep, high), { scale: unit(deep) / unit(DEEP), alpha: v > 0.9 ? 1 - (v - 0.9) * 10 : 1 });
    });
  }

  // Ящик с мячами. Верхние мячи прыгают в руку первыми. В конце ящик ускакал, на его месте будет кубок
  crate(ctx) {
    const used = this.shots + (["hand", "hop"].includes(this.ball.mode) ? 1 : 0), left = Math.min(CRATE.length, this.total - used), go = clamp(this.won / 0.6); if (go >= 1) return;
    ctx.save(); ctx.translate(-420 * go * go, -90 * Math.sin(Math.PI * go)); this.sprite(ctx, "crate00");
    for (let j = 0; j < left; j += 1) { if (j === left - 1 && this.ball.mode === "back" && this.ball.t < HOP) continue; this.put(ctx, `ball0${this.color(this.total - 1 - j)}`, BALL, CRATE[j], { scale: SMALL, angle: j * 1.3 }); }
    this.sprite(ctx, "crate01"); ctx.restore();
  }

  shadow(ctx) {
    const joy = soft(this.end * 4), p = this.yes !== null ? 3 * (1 - this.yes) ** 2 : this.arm * 3, i = Math.min(2, Math.floor(p)), jump = this.end * 11 > TURN ? 0.45 * Math.max(0, Math.sin(2 * Math.PI * (this.end * 11 - TURN) / (POSES.joy - TURN))) : 0;
    if (joy < 1) { this.sprite(ctx, `shade0${i}`, (1 - joy) * (1 - (p - i))); this.sprite(ctx, `shade0${i + 1}`, (1 - joy) * (p - i)); }
    this.sprite(ctx, "shade04", joy * (1 - jump));
  }
  cup(ctx) {
    if (this.won < 0.5) return; const v = clamp((this.won - 0.5) / (CUP - 0.3)), after = this.won - 0.5 - (CUP - 0.3), foot = place(-6.3, -0.4, 0), squash = after > 0 ? 0.13 * Math.exp(-after * 6) * Math.cos(after * 22) : -0.04;
    this.sprite(ctx, "cupsh00", v * v); ctx.save(); ctx.translate(foot[0], foot[1] - 560 * (1 - v * v)); ctx.scale(1 + squash * 0.7, 1 - squash); ctx.translate(-foot[0], -foot[1]); this.sprite(ctx, "cup00"); ctx.restore();
    if (after > 0) this.shine(ctx, after);
  }
  // Искорки на кубке
  shine(ctx, after) {
    for (const [x, y, shift] of [[84, 392, 0], [246, 362, 0.9], [205, 470, 1.7]]) {
      const v = ((after + shift) % 2.4) / 0.7; if (v > 1) continue; const r = 17 * Math.sin(Math.PI * v); ctx.save(); ctx.translate(x, y); ctx.rotate(v); ctx.fillStyle = "#fffdf0"; ctx.beginPath();
      for (let i = 0; i < 8; i += 1) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.22 : r; ctx.lineTo(q * Math.cos(a), q * Math.sin(a)); } ctx.fill(); ctx.restore();
    }
  }

  hero(ctx) {
    if (this.end > 0) { const i = this.end * 11; frames.cut(ctx, "joy", i < TURN ? Math.floor(i) : TURN + Math.floor(i - TURN) % (POSES.joy - TURN)); return; }
    const was = ctx.globalAlpha, alpha = fading(this.sad); ctx.globalAlpha = was * alpha;
    if (alpha > 0.01) {
      if (this.yes !== null) frames.cut(ctx, "yes", Math.min(POSES.yes - 1, Math.floor(this.yes * POSES.yes)));
      else if (this.tight && this.arm > 0.985) frames.round(ctx, "hold", this.time * 8 % POSES.hold);
      else if (this.arm < 0.012) this.calm(ctx);
      else frames.cut(ctx, "pull", this.pose);
    }
    ctx.globalAlpha = was * this.sad; if (this.sad > 0.02) frames.round(ctx, "err", this.time * 7 % POSES.err); ctx.globalAlpha = was;
  }
  // Стоит и ждёт. Кадр 4 моргает: его показываем коротко и с соседями не смешиваем, иначе глаза двоятся
  calm(ctx) {
    const p = this.time * 3 % POSES.idle, i = Math.floor(p); if (i !== 3 && i !== 4) { frames.round(ctx, "idle", p); return; }
    if (i === 4 && p < 4.45) { frames.cut(ctx, "idle", 4); return; }
    const was = ctx.globalAlpha, part = i === 4 ? 1 : p - 3; if (part < 1) frames.cut(ctx, "idle", 3); ctx.globalAlpha = was * part; frames.cut(ctx, "idle", 5); ctx.globalAlpha = was;
  }
  get pose() { return Math.round(clamp(this.arm) * (POSES.pull - 1)); }
  // Что в руке у героя на том кадре, который сейчас виден: кожанка, концы резинки, мяч
  get grip() {
    const round = (name, p) => { const list = HAND[name], i = Math.floor(p) % list.length; return blend(list[i], list[(i + 1) % list.length], p - Math.floor(p)); };
    const calm = this.tight && this.arm > 0.985 ? round("hold", this.time * 8 % POSES.hold) : this.arm < 0.012 ? round("idle", this.time * 3 % POSES.idle) : HAND.pull[this.pose]; return this.sad > 0.02 ? blend(calm, round("err", this.time * 7 % POSES.err), this.sad) : calm;
  }

  // Рогатка: дальняя резинка, кожанка, мяч, ближняя резинка и ближний рожок поверх всего
  sling(ctx) {
    const { ball } = this, held = ball.mode === "hand" || ball.mode === "hop", hung = [REST[0], REST[1], REST[0] + 3, REST[1] - 7, REST[0] - 3, REST[1] - 11, REST[0], REST[1]]; let hold, sag;
    if (held) { const v = ball.mode === "hop" ? soft(ball.t / HOP) : 1; hold = blend(hung, this.grip, v); sag = mix(12, 15 * (1 - clamp(this.arm * 2.2)) + this.sad * (34 + 5 * Math.sin(this.time * 17)), v); }
    else { const v = Math.exp(-this.snap * 6.5) * Math.cos(this.snap * 27); hold = blend(hung, this.from ?? hung, this.snap < 1.2 ? v : 0); sag = 12 * clamp(this.snap * 3); }        // отпустил: резинка щёлкнула вперёд и качается
    const [px, py, nx, ny, fx, fy] = hold, angle = Math.atan2(FORK[1] - py, FORK[0] - px), thick = 9 - 3 * clamp(this.arm);
    this.rubber(ctx, TIPS[1], [fx, fy], sag, thick * 0.92, 13);
    const spot = held ? angle : angle * 0.3; ctx.save(); ctx.translate(px, py); ctx.rotate(spot + 0.29); ctx.translate(-BALL[0], -BALL[1]); this.sprite(ctx, "pouch00"); ctx.restore();
    if (this.tight) { const g = ctx.createRadialGradient(hold[6], hold[7], 8, hold[6], hold[7], 62); g.addColorStop(0, `rgba(255,225,120,${0.75 * coachy(this.lamps)})`); g.addColorStop(1, "rgba(255,205,90,0)"); ctx.fillStyle = g; ctx.fillRect(hold[6] - 62, hold[7] - 62, 124, 124); }       // чем дольше держишь, тем ярче мяч
    this.shot(ctx, hold);
    this.rubber(ctx, TIPS[0], [nx, ny], sag, thick, 4);
    this.sprite(ctx, "horn00");
  }
  shot(ctx, hold) {
    const { ball } = this, name = `ball0${ball.color ?? (ball.color = this.color(this.shots))}`, draw = (to, options) => this.put(ctx, name, BALL, to, options);
    if (ball.mode === "hand") draw([hold[6], hold[7]]);
    if (ball.mode === "hop" || (ball.mode === "back" && ball.t < HOP)) {
      const v = ball.mode === "hop" ? ball.t / HOP : 1 - ball.t / HOP, n = Math.min(CRATE.length - 1, Math.max(0, this.total - this.shots - 1)), from = CRATE[n], to = ball.mode === "hop" ? this.grip : this.from; draw([mix(from[0], to[6], v), mix(from[1], to[7], v) - 4 * 95 * v * (1 - v)], { scale: mix(SMALL, 1, v), angle: -6 * (1 - v) });
    }
    if (ball.mode === "fly") {
      const v = clamp(ball.t / FLIGHT), first = 0.3, at = (q) => (q < first ? [mix(ball.x, FORK[0], q / first), mix(ball.y, FORK[1], q / first)] : [mix(FORK[0], this.aim[0], (q - first) / (1 - first)), mix(FORK[1], this.aim[1], (q - first) / (1 - first)) - 4 * 34 * ((q - first) / (1 - first)) * (1 - (q - first) / (1 - first))]);
      for (let i = 4; i >= 0; i -= 1) if (v - i * 0.055 >= 0) draw(at(v - i * 0.055), { scale: mix(1, unit(DEEP) / unit(-0.8), v) * (1 - i * 0.09), angle: v * 5, alpha: i ? 0.2 - i * 0.03 : 1 });
    }
  }
  // Резинка от рожка к руке. cut: сколько точек у рожка не рисуем, там она уходит за дерево
  rubber(ctx, tip, end, sag, wide, cut) {
    const dx = end[0] - tip[0], dy = end[1] - tip[1], long = Math.max(1, Math.hypot(dx, dy)), k = Math.min(0.6, cut / long), x = tip[0] + dx * k, y = tip[1] + dy * k; ctx.save(); ctx.lineCap = "round";
    for (const [color, width, shift] of [["#c98512", wide, 0], ["#ffc22b", wide * 0.74, -wide * 0.1], ["#ffe795", wide * 0.22, -wide * 0.24]]) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x, y + shift); ctx.quadraticCurveTo((x + end[0]) / 2, (y + end[1]) / 2 + sag * 2 + shift, end[0], end[1] + shift); ctx.stroke(); }
    ctx.restore();
  }

  burst(ctx) {
    if (this.since > 0.3 || !this.aim) return; const v = this.since / 0.3, big = this.hits >= this.total ? 1.5 : 1, [, , , sw, sh, x, y] = AT.burst00;
    this.put(ctx, "burst00", [(x + sw / 2) / 2, (y + sh / 2) / 2], [this.aim[0] + 14, this.aim[1]], { scale: big * (0.45 + 0.75 * Math.sqrt(v)), angle: 0.25 * v, alpha: 1 - v * v });
  }
}
const coachy = (lamps) => clamp((lamps - 3) / 7);
export const PARTS = frames;                                             // для проверок
