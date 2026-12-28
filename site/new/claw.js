// «Автомат с игрушками», кулак. Сжал кулак: клешня-перчатка сжимается и берёт игрушку. Держишь: она везёт её к жёлобу.
// Раскрыл ладонь: клешня отпускает, игрушка выкатывается из лотка и прыгает в тележку. В последнем шаре сидит маленький герой.
import { t } from "../js/i18n.js";
import { Confetti, Frames, H, W, cover, dim, loading, near, pace, reach } from "./frames.js";
import { Dresser } from "./wear.js";

const POSES = { idle: 12, grip: 10, hold: 8, joy: 14, err: 6, fin: 12 }, TOYS = [0, 1, 2, 4, 5, 6, 7, 8, 9, 3], GOLD = -1;       // сначала семь плюшевых, потом шары с призами
const frames = new Frames({ kbg: 1, kclaw: 13, kfing: 13, ktoy: TOYS.length, kgold: 1, kcar: 1, kcord: 1, knear: 1 }, new Dresser("claw"), [], POSES);
// Точка мира Blender на картинке: x вправо, z вверх, y в глубину. Камера стоит в (0.3, -25, 4)
const unit = (y) => W * 54.4 / 36 / (25 + y), place = (x, z, y = -0.6) => [W / 2 + (x - 0.3) * unit(y), H / 2 - (z - 4) * unit(y)];
const area = (x0, x1, z0, z1, y) => { const [left, top] = place(x0, z1, y), [right, bottom] = place(x1, z0, y); return [left, top, right - left, bottom - top]; };
const clamp = (v) => Math.max(0, Math.min(1, v)), soft = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, mix = (a, b, v) => a + (b - a) * v;
const bounce = (after, size) => (after > 0 ? size * Math.abs(Math.sin(after * 13)) * Math.exp(-after * 6) : 0);

const SIDE = 160;                                                       // фон шире сцены на столько с каждой стороны: окно браузера бывает очень широким
const NEST = 3.35, CHUTE = -0.35, LOW = 4.12, HIGH = 5.42, HANG = 1;    // где клешня берёт игрушку, где отпускает, на какой высоте ездит и насколько ниже неё висит игрушка
const GLASS = area(-1.2, 5.8, 1.95, 6.9, -0.6), TRAY = area(-1.1, 0.4, 0.4, 1.5, -1.7), WALL = area(-6.8, -4.7, 1.92, 2.41, -1.225);       // витрина, окно лотка, передняя стенка тележки
const HERO = -3.15, CART = -5.75, STAND = 1.36, SLOTS = [[-0.62, 1.1], [0.02, 1.08], [0.64, 1.1], [-0.32, 1.52], [0.34, 1.52], [-0.66, 1.72], [0.02, 1.94], [0.68, 1.72]];        // места в тележке, снизу вверх
const OPEN = 0.1, FLOOR = 0.5, ROLL = 0.62, HOP = 0.95, LAND = 1.65, NEXT = 0.55;                // секунды после повтора: клешня раскрылась, игрушка упала, выкатилась, прыгнула, приземлилась, в куче показалась следующая

export class ClawGame {
  static fetch() { return frames.fetch(); }
  static load() { return frames.load(); }
  static free() { frames.free(); }
  constructor() { this.time = 0; this.close = 0; this.trip = 0; this.sway = 0; this.got = false; this.fly = null; this.slip = null; this.cart = []; this.next = 0; this.fresh = 1; this.joy = null; this.sad = 0; this.end = null; this.confetti = new Confetti(); this.world = {}; frames.load(); }

  ownPrep = true;                                                        // подготовку показываем сами, поверх сцены
  get ratio() { return pace.ratio; }
  get ready() { frames.load(); return frames.ready; }
  get story() { return t`Сжал кулак, и клешня взяла игрушку`; }
  finale = 5600;

  onEvent(event) {
    if (event.type === "rep") { this.land(); this.fly = { item: this.item, t: 0, x: this.at[0], z: this.at[1] }; this.got = false; this.slip = null; this.fresh = -NEXT; this.next += 1; this.joy = null; }
    if (event.type === "done" && this.fly) this.end = 0;
  }
  land() { if (this.fly && this.fly.item !== GOLD) { this.cart.push(this.fly.item); this.cart = this.cart.slice(-SLOTS.length); } this.fly = null; }

  // Клешня едет сначала вверх, потом к жёлобу. trip: 0 над игрушкой, 1 над жёлобом
  get at() { return [mix(NEST, CHUTE, soft((this.trip - 0.2) / 0.75)), mix(LOW, HIGH, soft(this.trip / 0.4))]; }

  draw(ctx, w, h, dt, coach) {
    if (!frames.ready) { frames.load(); loading(ctx, w, h); return; }
    this.time += dt; pace.tick(dt); this.step(dt, coach);
    ctx.save(); this.camera(ctx, w, h);
    frames.draw(ctx, "kbg", 0, [-SIDE, 0, W + 2 * SIDE, H]);
    this.machine(ctx); this.trolley(ctx); this.tray(ctx);
    const gold = this.fly?.item === GOLD && this.fly.t > HOP;
    this.shadow(ctx);
    if (gold && this.fly.t > LAND) this.rays(ctx);
    this.hero(ctx, dt);
    if (gold) this.prize(ctx); else this.hop(ctx);
    if (this.end !== null && this.end > LAND) this.confetti.draw(ctx, dt);
    ctx.restore();
    dim(ctx, w, h, this.sad);
  }

  // На широком экране видно всё сразу. На узком едем за клешнёй, а потом за игрушкой к герою. В конце герой с шаром крупно
  camera(ctx, w, h) {
    const wide = Math.min(W + 2 * SIDE, w * H / h), action = this.fly && this.fly.t > FLOOR && !this.tight ? 0.27 : place(this.at[0], 0)[0] / W; this.look = this.look === undefined ? action : near(this.look, action, this.dt, 4);
    cover(ctx, w, h, mix(0.5, this.look, clamp((1150 - wide) / 400)), SIDE);
    const close = this.fly?.item === GOLD ? soft((this.fly.t - HOP) / 1.2) : 0; if (!close) return;
    const [x, y] = place(HERO, 2.1, -1.3), k = 1 + 0.6 * close; ctx.translate(mix(x, wide > 1150 ? 560 : x, close), mix(y, 425, close)); ctx.scale(k, k); ctx.translate(-x, -y);
  }

  step(dt, coach) {
    this.dt = dt;
    const works = coach?.phase === "work", hit = works && coach.step === "back" && coach.attempt?.hit; this.tight = works && !coach.mistake && (coach.step === "hold" || hit);
    if (!this.got) this.item = works && coach.repsDone >= coach.targetReps - 1 ? GOLD : TOYS[this.next % TOYS.length];       // последним всегда золотой шар
    if (this.fly) { this.fly.t += dt; if (this.end === null && this.fly.t > LAND + 0.6) this.land(); }
    if (this.end !== null) this.end += dt;
    this.fresh = Math.min(1, this.fresh + dt * 2.2); this.sad = near(this.sad, coach?.mistake ? 1 : 0, dt, 9);

    const was = this.trip, away = !this.got && this.trip > 0;
    if (this.got && !this.tight) { const [x, z] = this.at; this.slip = { x, z, t: 0 }; this.got = false; }                 // не удержал: игрушка падает обратно в кучу
    if (this.slip && (this.slip.t += dt / 0.55) > 1) this.slip = null;
    if (this.tight && this.trip === 0 && this.fresh === 1 && !this.slip && this.close > 0.9) this.got = true;
    if (this.got) this.trip = near(this.trip, hit ? 1 : 0.02 + 0.98 * coach.holdProgress, dt, 9);
    else if (!this.fly || this.fly.t > 0.3) this.trip = Math.max(0, this.trip - dt * (this.tight ? 2.6 : 1.4));
    const goal = this.tight ? 1 : away || (this.fly && this.fly.t < 0.4) || this.end !== null ? 0 : reach(coach, this.time);         // пока клешня едет назад, она раскрыта
    this.close = near(this.close, goal, dt, away || this.fly ? 16 : 12);
    const speed = dt > 0 ? (this.trip - was) / dt : 0; this.sway = near(this.sway, Math.max(-0.16, Math.min(0.16, speed * 0.16)), dt, 5);
  }

  // Предмет висит в клешне, картинка снята вместе с пустым местом вокруг. x, z: где центр предмета
  thing(ctx, item, [x, y], size = 1, angle = 0) {
    const [name, i, left, top, wide] = item === GOLD ? ["kgold", 0, 1, 1, 2] : ["ktoy", item, 1.3, 1.35, 2.6], u = unit(-0.6) * size, tall = item === GOLD ? 2 : 2.55;
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    if (item === GOLD) { const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.69 * u); glow.addColorStop(0, "#fffbe6"); glow.addColorStop(1, "#ffe08ad0"); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 0.69 * u, 0, 7); ctx.fill(); }       // светлая подложка: без неё маленького героя за стеклом не видно
    frames.draw(ctx, name, i, [-left * u, -top * u, wide * u, tall * u]); ctx.restore();
  }

  // Всё, что за стеклом
  machine(ctx) {
    const [x, z] = this.at, u = unit(-0.6), [cx, cy] = place(x, z), [, rail] = place(x, 6.3), swing = this.sway + 0.012 * Math.sin(this.time * 1.7) * soft(this.trip * 3), [nx, nz] = place(NEST, LOW - HANG), held = () => this.thing(ctx, this.item, [cx, cy + HANG * u]);
    ctx.save(); ctx.beginPath(); ctx.rect(...GLASS); ctx.clip();
    if (!this.got && this.fresh > 0 && !this.slip && this.end === null) this.thing(ctx, this.item, [nx, nz + 1.3 * u * (1 - soft(this.fresh)) - bounce(this.fresh - 0.75, 9)]);       // следующая вылезает из кучи
    if (this.slip) { const p = this.slip.t, [sx, sy] = place(mix(this.slip.x, NEST, p), mix(this.slip.z, LOW, p * p) - HANG); this.thing(ctx, this.item, [sx, sy], 1, 2 * Math.PI * soft(p) * (this.slip.x < NEST - 0.4 ? 1 : 0)); }
    if (this.fly && this.fly.t < FLOOR + 0.1) { const p = clamp((this.fly.t - OPEN) / (FLOOR - OPEN)), [fx, fy] = place(this.fly.x, this.fly.z - HANG - 4 * p * p); this.thing(ctx, this.fly.item, [fx, fy], 1, 0.25 * p); }

    frames.draw(ctx, "kcar", 0, area(x - 0.7, x + 0.7, 6.25, 6.87, -0.6));
    ctx.save(); ctx.beginPath(); ctx.rect(cx - 90, rail, 180, H); ctx.clip(); ctx.translate(cx, rail); ctx.rotate(swing); ctx.translate(-cx, -rail);
    frames.draw(ctx, "kcord", 0, area(x - 0.2, x + 0.2, z + 1.08, z + 3.18, -0.6)); ctx.restore();
    ctx.save(); ctx.translate(cx, rail); ctx.rotate(swing); ctx.translate(-cx, -rail);
    const box = area(x - 1.75, x + 1.75, z - 2.05, z + 1.18, -0.6), fist = this.close * 12;
    frames.draw(ctx, "kclaw", fist, box); if (this.got) held();
    frames.draw(ctx, "kfing", fist, box); ctx.restore();
    ctx.restore();
    frames.draw(ctx, "knear", 0);                                         // ближний ряд кучи закрывает низ
  }

  // Игрушка выкатывается в окно лотка
  tray(ctx) {
    if (!this.fly || this.fly.t < FLOOR || this.fly.t > HOP) return;
    const p = clamp((this.fly.t - FLOOR) / (ROLL - FLOOR)), [x, y, w, h] = TRAY; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    this.thing(ctx, this.fly.item, [x + w / 2, y + h * (0.5 - 1.1 * (1 - p * p)) - bounce(this.fly.t - ROLL, 10)], this.size(0), 0.3 * (1 - p)); ctx.restore();
  }
  size(p) { return mix(0.78, this.fly?.item === GOLD ? 1.05 : 0.62, soft(p)); }

  // Прыжок из лотка в тележку, над головой героя
  hop(ctx) {
    if (!this.fly || this.fly.t < HOP || this.fly.t > LAND) return;
    const p = (this.fly.t - HOP) / (LAND - HOP), [x0, y0] = [TRAY[0] + TRAY[2] / 2, TRAY[1] + TRAY[3] / 2], [sx, sz] = SLOTS[Math.min(this.cart.length, SLOTS.length - 1)], [x1, y1] = place(CART + sx, STAND + sz, -0.6);
    this.thing(ctx, this.fly.item, [mix(x0, x1, p), mix(y0, y1, p) - 4 * 235 * p * (1 - p)], this.size(p), -2 * Math.PI * soft(p));
  }

  // Тележка: дальние игрушки, ближние и передняя стенка из той же картинки фона
  trolley(ctx) {
    const list = this.cart.map((item, i) => ({ item, i, up: 0 })); if (this.fly && this.fly.item !== GOLD && this.fly.t > LAND) list.push({ item: this.fly.item, i: Math.min(this.cart.length, SLOTS.length - 1), up: bounce(this.fly.t - LAND, 16) });
    if (!list.length) return;
    for (const { item, i, up } of list.sort((a, b) => SLOTS[b.i][1] - SLOTS[a.i][1])) { const [x, z] = SLOTS[i], [px, py] = place(CART + x, STAND + z, -0.6); this.thing(ctx, item, [px, py - up], 0.62, x * 0.22); }
    const [x, y, w, h] = WALL, image = frames.images.kbg[0], k = image.width / (W + 2 * SIDE); ctx.drawImage(image, (x + SIDE) * k, y * k, w * k, h * k, x, y, w, h);
  }

  // Золотой шар прыгает герою в руки, и герой пляшет с ним
  get arms() { return place(HERO, 1.4 + (this.fly.t > LAND ? 0.3 * Math.max(0, Math.sin(2 * Math.PI * this.dance / POSES.fin)) : 0), -2.1); }
  prize(ctx) {
    const p = clamp((this.fly.t - HOP) / (LAND - HOP)), [x0, y0] = [TRAY[0] + TRAY[2] / 2, TRAY[1] + TRAY[3] / 2], [x1, y1] = this.arms;
    this.thing(ctx, GOLD, [mix(x0, x1, p), mix(y0, y1, p) - 4 * 170 * p * (1 - p)], this.size(p), -2 * Math.PI * soft(p));
  }
  rays(ctx) {
    ctx.save(); ctx.translate(...place(HERO, 2.3, -2.1)); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = soft((this.fly.t - LAND) * 2.5); ctx.rotate(this.time * 0.35);
    const light = ctx.createLinearGradient(0, 0, 0, -330); light.addColorStop(0.15, "#ffd76a70"); light.addColorStop(1, "#ffd76a00"); ctx.fillStyle = light;
    for (let i = 0; i < 12; i += 1) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-44, -330); ctx.lineTo(44, -330); ctx.lineTo(8, 0); ctx.fill(); }
    ctx.restore();
  }
  // Тень под ботинками: когда герой прыгает, она светлеет
  shadow(ctx) {
    const up = this.joy !== null && this.joy < 9 ? Math.max(0, Math.sin(2 * Math.PI * clamp(((this.joy % 1) - 0.12) / 0.76))) * ((this.joy % 1) < 0.55 ? 1 : 0) : 0, u = unit(-1.3);
    for (const side of [-0.33, 0.33]) { const [x, y] = place(HERO + side, 0.05 + side * 0.1, -1.35); ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.24); const spot = ctx.createRadialGradient(0, 0, 0, 0, 0, u * 0.62); spot.addColorStop(0, `rgba(12,6,48,${0.75 - 0.5 * up})`); spot.addColorStop(1, "rgba(12,6,48,0)"); ctx.fillStyle = spot; ctx.fillRect(-u, -u, 2 * u, 2 * u); ctx.restore(); }
  }
  get dance() { return Math.round((this.fly.t - LAND) * 13) % POSES.fin; }

  hero(ctx, dt) {
    const show = (name, i) => frames.cut(ctx, name, Math.max(0, Math.min(POSES[name] - 1, Math.round(i)))), gold = this.fly?.item === GOLD;
    if (this.fly && this.fly.t > ROLL && this.joy === null && !(gold && this.end !== null)) this.joy = 0;
    if (gold && this.end !== null && this.fly.t > LAND) return show("fin", this.dance);
    if (gold && this.end !== null && this.fly.t > HOP) return show("joy", 4 * clamp((this.fly.t - HOP) / 0.4));
    if (this.joy !== null) { this.joy += dt / 1.15; if (this.end !== null || (this.joy < 1 && this.close < 0.5)) return show("joy", (this.joy % 1) * 13); if (this.joy >= 1 || this.close >= 0.5) this.joy = 9; }
    if (this.sad > 0.02) return show("err", this.sad * 5);
    if (this.tight && this.close > 0.95) return show("hold", (this.time * 11) % (POSES.hold - 0.5));      // ключ крутится, поэтому соседние позы не смешиваем
    if (this.close < 0.03) return frames.round(ctx, "idle", this.time * 7);
    return show("grip", this.close * 9);
  }
}
