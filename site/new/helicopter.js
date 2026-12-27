// «Спасатель», рука в сторону. Поднимаешь руку, и вертолёт взлетает к крыше. Держишь: кот прыгает герою на ладонь, идёт по руке и садится в кабину.
// Чем больше повторов, тем больше котов, последние трое сидят у героя на голове. Ошибся: вертолёт качает, и кот возвращается на крышу.
import { t } from "../js/i18n.js";
import { TV } from "../js/device.js";
import { Confetti, Frames, H, SCALE, W, cover, dim, fading, loading, near, pace, reach } from "./frames.js";
import { AT, GEO, SHEETS } from "./heli-data.js";
import { Dresser } from "./wear.js";

const frames = new Frames({ helibg: 1, helicat: SHEETS }, new Dresser("heli"), [], { up: 36, hold: 24, idle: 12, err: 16, joy: 24 });
const SIDE = 160;                                                        // фон шире сцены на столько с каждой стороны
const { skid, low, top, hand, shoulder, seats, size, wait, cat: FEET, pad, body } = GEO;
const HEADS = 3, INSIDE = seats.length - HEADS;                          // последние места это голова героя, остальные в кабине и на хвосте
const clamp = (v) => Math.max(0, Math.min(1, v)), soft = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, v) => a + (b - a) * v;
const toward = (value, goal, step) => value + Math.max(-step, Math.min(step, goal - value));
const JUMP = 0.1, ARM = 0.38, LEAP = 0.72;                               // доли удержания: присел, прыгнул на ладонь, идёт по руке, прыгает на своё место
const CHIMNEY = 4;                                                       // это место в очереди на трубе, туда и оттуда кот прыгает

// Какой кот и куда садится. Голова всегда достаётся последним, сколько бы ни было повторов. Котов больше, чем мест: первые спрыгнут на площадку (seat null)
export function crew(total) {
  return Array.from({ length: total }, (_, i) => {
    const left = total - 1 - i; if (left < HEADS) return { seat: seats.length - 1 - left, coat: seats.length - 1 - left };
    const first = Math.max(0, total - HEADS - INSIDE), seat = i - first; return seat < 0 ? { seat: null, coat: (i * 3 + 1) % seats.length } : { seat, coat: seat };
  });
}
// Место в очереди. Дальше последнего коты стоят за краем картинки и подходят, когда очередь двигается
const spot = (i) => { const last = wait.length - 1; return i <= last ? wait[i] : [wait[last][0] + (i - last) * (wait[last][0] - wait[last - 1][0]), wait[last][1]]; };

export class HelicopterGame {
  static fetch() { return frames.fetch(); }
  static load() { return frames.load(); }
  static free() { frames.free(); }
  constructor() { this.time = 0; this.arm = 0; this.lift = 0; this.sad = 0; this.cross = 0; this.dip = 0; this.fall = 0; this.moved = 0; this.hearts = []; this.landed = 0; this.confetti = new Confetti(); this.world = {}; frames.load(); }

  ownPrep = true;
  get ratio() { return pace.ratio; }
  get ready() { frames.load(); return frames.ready; }
  get story() { return t`Поднимаешь руку, и вертолёт летит за котом`; }
  finale = 6200;

  onEvent(event) {
    if (event.type === "rep") { this.cross = 0; this.moved = 1; }        // кот уже на своём месте, очередь подходит
  }

  draw(ctx, w, h, dt, coach) {
    const flip = coach?.side === "left"; if (frames.dresser && coach) frames.dresser.mirror = flip;      // левую руку показываем зеркально: вертолёт летит в ту сторону, куда человек поднимает руку
    frames.load(); if (!frames.ready) { loading(ctx, w, h); return; }
    this.time += dt; pace.tick(dt);
    const works = coach?.phase === "work", attempt = works && !coach.mistake && coach.attempt, tight = attempt && (coach.step === "hold" || attempt.hit), done = coach?.phase === "done";
    const total = coach?.targetReps || 8, saved = coach ? coach.repsDone : 3, cats = crew(total);
    this.arm = near(this.arm, tight && coach.step === "hold" ? 1 : reach(coach, this.time), dt, 12);
    this.lift = near(this.lift, soft(this.arm), dt, 6);
    const before = this.cross; this.cross = toward(before, attempt && (attempt.hit || coach.step !== "back") ? coach.holdProgress || 0 : 0, dt * 2.2);      // рука на миг опустилась: тренер время помнит, и кот не убегает
    if (before < 0.97 && this.cross >= 0.97) { this.love = 1; this.fall += 95; }
    this.sad = near(this.sad, coach?.mistake ? 1 : 0, dt, 9); this.moved = toward(this.moved, 0, dt / 0.9);
    this.fall += (-this.dip * 180 - this.fall * 11) * dt; this.dip += this.fall * dt;                        // кот запрыгнул, и вертолёт чуть просел
    this.landed = done && saved > 0 && this.lift < 0.06 ? this.landed + dt : 0;

    ctx.save();
    const focus = 0.573;
    cover(ctx, w, h, flip ? 1 - focus : focus, SIDE); if (flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    frames.draw(ctx, "helibg", 0, [-SIDE, 0, W + 2 * SIDE, H]);
    this.clouds(ctx);
    this.shadow(ctx);
    const next = saved < total && !done ? cats[saved] : null, crossing = next && this.cross > 0.001;
    this.ground(ctx, cats, saved);
    this.ship(ctx, cats, saved, next, tight, dt);
    this.queue(ctx, cats, saved, crossing);                             // коты ближе к нам, чем лопасти: винт крутится у них за спиной
    if (crossing && this.cross < 1) this.rider(ctx, next);
    this.love_(ctx, dt, next ?? cats[saved - 1]);
    if (this.landed > 0.25 && !coach.enough) this.confetti.draw(ctx, dt);
    ctx.restore();
    dim(ctx, w, h, this.sad);
  }

  // Картинка с листа. Без at она встаёт туда, где её сняли
  sprite(ctx, name, alpha = 1) {
    const [sheet, sx, sy, sw, sh, x, y] = AT[name], was = ctx.globalAlpha; ctx.globalAlpha = was * alpha;
    ctx.drawImage(frames.images.helicat[sheet], sx * SCALE, sy * SCALE, sw * SCALE, sh * SCALE, x / 2, y / 2, sw / 2, sh / 2); ctx.globalAlpha = was;
  }
  // Кадры по кругу. blend смешивает соседние: годится там, где они почти одинаковы
  loop(ctx, name, count, position, blend = false) {
    const p = ((position % count) + count) % count, i = Math.floor(p), key = (n) => name + String(n % count).padStart(2, "0"); this.sprite(ctx, key(i)); if (blend && p - i > 0.03) this.sprite(ctx, key(i + 1), p - i);
  }
  // Кот стоит лапами в точке x, y. turned: идёт вправо
  cat(ctx, kind, coat, position, [x, y], { scale = 1, turned = false, angle = 0, squash = 0 } = {}) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale((turned ? -1 : 1) * scale * (1 + squash * 0.6), scale * (1 - squash)); ctx.translate(-FEET[0], -FEET[1]);
    if (kind === "jump") this.sprite(ctx, `jump${coat}00`); else this.loop(ctx, kind + coat, kind === "walk" ? 12 : 8, position, kind === "wait"); ctx.restore();
  }

  clouds(ctx) {
    const span = W + 2 * SIDE + 500;
    for (const [name, x, y, speed] of [["cloud00", 150, 26, 5], ["cloud01", 760, 18, 7], ["cloud02", 1180, 58, 4]]) {
      const [, , , sw, , px, py] = AT[name], at = ((x + this.time * speed + SIDE + 250) % span) - SIDE - 250; ctx.save(); ctx.translate(at - px / 2 - (sw / 4), y - py / 2); this.sprite(ctx, name); ctx.restore();
    }
  }

  // Мягкая тень на площадке: чем выше вертолёт, тем она шире и бледнее
  shadow(ctx) {
    const { lift } = this; ctx.save(); ctx.translate(pad[0] + 8 + 26 * lift, pad[1] - 1 - 3 * lift); ctx.scale(1, 0.15);
    const r = 150 + 40 * lift, g = ctx.createRadialGradient(0, 0, r * 0.25 * (1 - lift), 0, 0, r); g.addColorStop(0, `rgba(62,34,84,${0.5 - 0.34 * lift})`); g.addColorStop(1, "rgba(62,34,84,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore();
  }

  // Очередь на крыше. Кота забрали, и остальные подходят на одно место
  queue(ctx, cats, saved, taken) {
    for (let i = Math.min(cats.length - 1, saved + wait.length + 1); i >= saved + (taken ? 1 : 0); i -= 1) {
      const place = i - saved + soft(this.moved), from = Math.ceil(place - 1e-6), part = from - place, a = spot(from), b = spot(from - 1 < 0 ? 0 : from - 1), { coat } = cats[i];
      if (part < 0.001) {
        const first = i === saved, near_ = first ? soft((this.lift - 0.45) * 2.5) : 0, hop = first && !this.moved ? Math.abs(Math.sin(this.time * 7)) * 5 * near_ : 0;          // первый кот видит вертолёт и подпрыгивает
        this.patch(ctx, a[0], a[1], 1 - hop / 12, from === CHIMNEY ? 13 : 27); this.cat(ctx, "wait", coat, this.time * 4.2 + i * 2.3, [a[0], a[1] - hop]);
      } else if (from === CHIMNEY || from - 1 === CHIMNEY) {
        const x = mix(a[0], b[0], part), y = mix(a[1], b[1], part) - 58 * 4 * part * (1 - part); this.cat(ctx, "jump", coat, 0, [x, y], { angle: 0.7 * (0.5 - part) });
      } else { const x = mix(a[0], b[0], part); this.patch(ctx, x, a[1], 1); this.cat(ctx, "walk", coat, (a[0] - x) / 5, [x, a[1]]); }
    }
  }
  patch(ctx, x, y, alpha, wide = 27) { ctx.save(); ctx.globalAlpha *= 0.28 * alpha; ctx.fillStyle = "#1b2a66"; ctx.beginPath(); ctx.ellipse(x + wide / 9, y + 1, wide, wide / 6, 0, 0, 7); ctx.fill(); ctx.restore(); }

  // Котов больше, чем мест: первые уже дома, на площадке. Последний из них как раз спрыгивает из кабины
  ground(ctx, cats, saved) {
    cats.slice(0, saved).forEach(({ seat, coat }, i) => {
      if (seat !== null) return; const home = [176 + (i % 6) * 50 - (i > 5 ? 22 : 0), pad[1] + (i > 5 ? 20 : -8)], v = i === saved - 1 ? 1 - this.moved : 1;
      if (v < 1) { const from = this.at(seats[0]); this.cat(ctx, "jump", coat, 0, [mix(from[0], home[0], v), mix(from[1], home[1], v) - 240 * v * (1 - v)], { turned: true, angle: -0.55 * (0.5 - v) }); return; }
      this.patch(ctx, ...home, 1); this.cat(ctx, "wait", coat, this.time * 4 + i * 3, home, { scale: 0.95 + (i > 5 ? 0.08 : 0) });
    });
  }

  // Всё, что летит вместе. Снято на высоте skid, отсюда сдвиг
  get high() { return mix(low[1], top[1], this.lift) - skid[1] + this.dip + this.lift * 3.5 * Math.sin(this.time * 2.3); }
  get tilt() { return this.sad * (0.07 + 0.09 * Math.sin(this.time * 7)) + 0.012 * this.lift * Math.sin(this.time * 1.7) + 0.0016 * this.dip; }
  fly(ctx) { ctx.translate(body[0], body[1] + this.high); ctx.rotate(this.tilt); ctx.translate(-body[0], -body[1]); }
  at([x, y]) { const c = Math.cos(this.tilt), s = Math.sin(this.tilt), dx = x - body[0], dy = y - body[1]; return [body[0] + dx * c - dy * s, body[1] + this.high + dx * s + dy * c]; }

  ship(ctx, cats, saved, next, tight, dt) {
    const on = cats.slice(0, saved).concat(next && this.cross >= 1 ? [next] : []).map(({ seat }) => seat).filter((seat) => seat !== null), glad = this.landed > 0.1;
    const sit = (from, to) => { for (const seat of on) if (seat >= from && seat < to) this.loop(ctx, `seat${seat}`, 8, this.time * (glad ? 9 : 4.4) + seat * 1.9, true); };
    this.spin = (this.spin ?? 0) + (glad ? 5 : 14 + 22 * this.lift) * dt;
    ctx.save(); this.fly(ctx); if (glad) { const jump = Math.abs(Math.sin(this.landed * 5)) * 0.012; ctx.translate(0, low[1]); ctx.scale(1 + jump, 1 - jump * 1.6); ctx.translate(0, -low[1]); }
    this.loop(ctx, "hull", 1, 0); this.loop(ctx, "tail", 6, this.spin * 1.3);
    sit(0, INSIDE); if (next?.seat === null && this.cross >= 1) this.cat(ctx, "wait", next.coat, this.time * 4, seats[0], { scale: size[0] }); this.hero(ctx, tight, glad); sit(INSIDE, seats.length);
    ctx.translate(0, 3); this.loop(ctx, "rotor", 8, this.spin); ctx.restore();
  }
  hero(ctx, tight, glad) {
    if (glad) { frames.round(ctx, "joy", this.landed * 24); return; }
    const was = ctx.globalAlpha, alpha = fading(this.sad); ctx.globalAlpha = was * alpha;
    if (alpha > 0.01) { if (tight && this.arm > 0.985) frames.round(ctx, "hold", this.time * 20 % 24); else if (this.arm < 0.012) frames.round(ctx, "idle", this.time * 6 % 12); else frames.cut(ctx, "up", Math.round(clamp(this.arm) * 35)); }
    ctx.globalAlpha = was * this.sad; if (this.sad > 0.02) frames.round(ctx, "err", this.time * 22 % 16); ctx.globalAlpha = was;
  }

  // Кот переходит в кабину. this.cross: какая часть пути пройдена. Идёт назад: вертолёт качнуло, кот прыгает обратно на крышу
  rider(ctx, { seat, coat }) {
    const p = this.cross, home = wait[0], palm = this.at(hand), chest = this.at([mix(hand[0], shoulder[0], 0.5), mix(hand[1], shoulder[1], 0.5) + 8]), turned = this.sad > 0.2 || this.back === true; this.back = this.seen > p; this.seen = p;
    const fly = (a, b, v, height, from = 1, to = 1) => this.cat(ctx, "jump", coat, 0, [mix(a[0], b[0], v), mix(a[1], b[1], v) - height * 4 * v * (1 - v)], { scale: mix(from, to, v), turned, angle: (turned ? -1 : 1) * 0.55 * (0.5 - v) });
    if (p < JUMP) this.cat(ctx, "wait", coat, 0, home, { squash: 0.16 * Math.sin(Math.PI * Math.min(1, p / JUMP)) });
    else if (p < ARM) fly(home, palm, (p - JUMP) / (ARM - JUMP), 46, 1, 0.92);
    else if (p < LEAP) { const v = (p - ARM) / (LEAP - ARM), [x, y] = [mix(palm[0], chest[0], v), mix(palm[1], chest[1], v)]; this.cat(ctx, "walk", coat, (turned ? -1 : 1) * v * 14, [x, y], { scale: 0.92, turned }); }
    else { const goal = this.at(seat === null ? seats[0] : seats[seat]), v = (p - LEAP) / (1 - LEAP); fly(chest, goal, v, seat === null || seat < INSIDE ? 95 : 60, 0.92, size[seat ?? 0]); }
  }

  // Кот на месте: вокруг него поднимаются сердечки
  love_(ctx, dt, last) {
    if (this.love && last) { const [x, y] = this.at(last.seat === null ? seats[0] : seats[last.seat]); for (let i = 0; i < 5; i += 1) this.hearts.push({ x: x + (i - 2) * 15, y: y - 58 - (i % 2) * 14, t: -i * 0.07, s: 6 + (i * 5) % 5 }); }
    this.love = 0; if (this.landed && Math.floor(this.landed * 3) !== Math.floor((this.landed - dt) * 3)) this.hearts.push({ x: 560 + (this.landed * 397) % 230, y: 330, t: 0, s: 9 });
    this.hearts = this.hearts.filter((one) => (one.t += dt) < 1.2);
    for (const { x, y, t: age, s } of this.hearts) {
      if (age < 0) continue; const k = s * soft(age * 6), up = y - 52 * age; ctx.save(); ctx.translate(x + 5 * Math.sin(age * 6 + x), up); ctx.scale(k, k); ctx.globalAlpha = clamp((1.2 - age) * 2.5); ctx.fillStyle = "#ff4f7b"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 0.35;
      ctx.beginPath(); ctx.moveTo(0, 0.95); ctx.bezierCurveTo(-1.7, -0.15, -0.95, -1.35, 0, -0.45); ctx.bezierCurveTo(0.95, -1.35, 1.7, -0.15, 0, 0.95); ctx.stroke(); ctx.fill(); ctx.restore();
    }
  }
}
export const PARTS = frames;                                             // для проверок
