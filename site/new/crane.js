// «Переезд на кране», подъём прямой ноги. Поднимаешь ногу: кран поднимает вещь из кузова к окну. Держишь: герой ловит её и тянет к себе.
// Опустил: рывок, вещь въезжает в комнату, крюк идёт за следующей. После последней крюк цепляет за ключ самого героя, катает его и ставит на диван.
import { t } from "../js/i18n.js";
import { TV } from "../js/device.js";
import { AT, KEY } from "./crane-data.js";
import { Confetti, Frames, H, W, cover, dim, fading, loading, near, pace, reach } from "./frames.js";
import { Dresser, Outfit } from "./wear.js";

const LAST = { cheer: 12, snag: 8, fly: 16, sit: 10 };                   // концовка. Телевизору мало памяти, поэтому он готовит её только к последним повторам
const frames = new Frames({ cbg: 1, crane: 1, truck: 1, chook: 1, cshade: 1, hang: 8, load: 8, put: 8, shad: 8 }, new Dresser("crane"), [], { idle: 12, ready: 20, tug: 10, yank: 16, err: 8, ...(TV ? {} : LAST) });
const ending = TV ? new Frames({}, new Dresser("crane"), [], LAST) : frames;

// Точка мира Blender на картинке: x вправо, z вверх, y в глубину. Камера стоит в (-0.1, -24, 4.15)
const SIDE = 160;                                                       // фон шире сцены на столько с каждой стороны: окно браузера бывает очень широким
const unit = (y) => W / (0.72 * (24 + y));                               // сколько точек картинки в одной единице мира
const place = (x, z, y = 0) => [W / 2 + (x + 0.1) * unit(y), H / 2 - (z - 4.15) * unit(y)];
const FLOOR = 3.8, TIP = [-0.85, 8.55], BED = [1.24, 1.5], REACH = 1.93; // пол комнаты, конец стрелы, кузов (высота и глубина), край вещи у рук героя
// Вещи по порядку: половина ширины, насколько выше пола висит у окна, крюк над низом вещи, место в комнате [x, глубина, высота над полом]
const THINGS = [
  { half: 1.49, up: 0, top: 2.61, at: [5.0, 2.0, 0] }, { half: 0.46, up: 0.55, top: 1.6, at: [4.12, -0.15, 0] }, { half: 0.69, up: 0, top: 3.03, at: [7.05, 2.6, 0] }, { half: 0.46, up: 0, top: 3.2, at: [3.55, 2.9, 0] },
  { half: 0.82, up: 0, top: 3.18, at: [8.3, 2.5, 0] }, { half: 1.08, up: 0.5, top: 2.09, at: [7.55, 0.2, 0] }, { half: 0.34, up: 0.65, top: 1.2, at: [4.16, -0.15, 0.74] }, { half: 0.68, up: 0.25, top: 2.48, at: [6.05, -0.25, 0] },
];
const thing = (count) => count < THINGS.length ? count : 6;              // комната полна: дальше едут коробки, прямо в соседнюю комнату
const AWAY = [12, 0.6, 0];
const SLIDE = { from: 0.12, time: 0.55 }, YANK = 0.95;                   // секунды после повтора: вещь едет по комнате, рывок героя
const TRUCK = { gone: 0.6, back: 0.75, here: 1.6 };                      // машина уехала, показалась с новой вещью, встала под крюк
const RIDE = { swing: 0.95, catch: 1.75, drop: 4.55, sit: 5.0 };         // концовка: крюк летит к герою, зацепил, отпустил, герой на диване
// Как крюк катает героя: секунда, x, z
const PATH = [[1.75, null, null], [2.05, 2.4, 7.7], [2.5, 0.7, 7.3], [2.9, -0.85, 6.6], [3.3, -2.3, 7.0], [3.7, -0.85, 6.6], [4.1, 0.8, 7.35], [4.55, 3.1, 7.75]];
const mix = (a, b, p) => a + (b - a) * p, clamp = (p) => Math.max(0, Math.min(1, p)), soft = (p) => { p = clamp(p); return p * p * (3 - 2 * p); };
const working = (coach) => coach?.phase === "work";

// Плавная кривая через точки PATH (сплайн Эрмита): место крюка в секунду time
function along(path, time) {
  let i = 0; while (i < path.length - 2 && time > path[i + 1][0]) i += 1;
  const [a, b] = [path[i], path[i + 1]], long = b[0] - a[0], p = clamp((time - a[0]) / long), slope = (k, j) => k <= 0 || k >= path.length - 1 ? 0 : (path[k + 1][j] - path[k - 1][j]) / (path[k + 1][0] - path[k - 1][0]);
  return [1, 2].map((j) => (2 * p ** 3 - 3 * p * p + 1) * a[j] + (p ** 3 - 2 * p * p + p) * long * slope(i, j) + (3 * p * p - 2 * p ** 3) * b[j] + (p ** 3 - p * p) * long * slope(i + 1, j));
}

export class CraneGame {
  static fetch() { return Promise.all([frames.fetch(), ending.fetch()]); }
  static load() { return frames.load(); }
  static free() { frames.free(); ending.free(); }
  constructor() { this.time = 0; this.lift = 0; this.swing = 0; this.room = []; this.count = 0; this.haul = null; this.since = 9; this.sad = 0; this.slack = 0; this.end = null; this.focus = 0.55; this.confetti = new Confetti(); this.world = {}; this.hook = [TIP[0], 5]; frames.load(); }

  ownPrep = true;                                                        // подготовку показываем сами, поверх сцены
  get ratio() { return pace.ratio; }
  get ready() { frames.load(); return frames.ready; }
  get story() { return t`Поднимаешь ногу, и кран поднимает вещь к окну`; }
  finale = 7400;

  onEvent(event) {
    if (event.type === "rep") { this.settle(); this.haul = { item: thing(this.count), out: this.count >= THINGS.length, t: 0, x: this.x ?? TIP[0], lift: this.lift, swing: this.swing }; this.count += 1; this.since = 0; this.lift = this.swing = 0; }
    if (event.type === "done" && this.haul?.t === 0) this.end = 0;
  }
  // Вещь доехала и стоит в комнате
  settle() { if (this.haul && !this.haul.out) this.room.push(this.haul.item); this.haul = null; }

  draw(ctx, w, h, dt, coach) {
    if (!frames.ready) { frames.load(); loading(ctx, w, h); return; }
    this.time += dt; pace.tick(dt); this.since += dt; if (this.haul) this.haul.t += dt; if (this.end !== null) this.end += dt;
    if (working(coach) && coach.repsDone >= coach.targetReps - 2) ending.load();
    const works = working(coach), tight = works && (coach.step === "hold" || (coach.step === "back" && coach.attempt?.hit)), here = this.since > TRUCK.here && this.end === null;
    this.lift = near(this.lift, here ? tight ? 1 : reach(coach, this.time) : 0, dt, 10); this.swing = near(this.swing, tight && this.lift > 0.85 ? 1 : 0, dt, 7);
    this.sad = near(this.sad, coach?.mistake ? 1 : 0, dt, 9); this.slack = coach?.mistake ? Math.min(7, this.slack + dt * 22) : this.sad < 0.05 ? 0 : this.slack;
    const rides = this.end > RIDE.catch && ending.ready;

    ctx.save(); this.focus = near(this.focus, !rides ? w < h ? 0.567 : 0.55 : this.end > RIDE.drop ? 0.78 : 0.45, dt, 3); cover(ctx, w, h, this.focus, SIDE);
    frames.draw(ctx, "cbg", 0, [-SIDE, 0, W + 2 * SIDE, H]);
    this.truck(ctx); this.show(ctx, "crane");
    this.inside(ctx, rides);
    if (!rides) { this.cargo(ctx); this.hero(ctx, dt, tight); this.rope(ctx); }
    if (this.end > RIDE.sit) this.confetti.draw(ctx, dt);
    ctx.restore();
    dim(ctx, w, h, this.sad);
  }

  show(ctx, name, i = 0) { const image = frames.images[name][i], [x, y, w, h] = AT[name + String(i).padStart(2, "0")]; ctx.drawImage(image, x, y, w, h); }
  // Картинка, снятая с точкой from, рисуется так, чтобы эта точка попала в to
  move(ctx, name, i, from, to, k = 1, angle = 0) { ctx.save(); ctx.translate(...to); ctx.rotate(angle); ctx.scale(k, k); ctx.translate(-from[0], -from[1]); this.show(ctx, name, i); ctx.restore(); }

  // Машина отвозит пустой кузов и возвращается со следующей вещью
  truck(ctx) {
    const { since } = this, last = this.end !== null; if (last && since > TRUCK.gone) return;
    const away = since < TRUCK.gone ? (since / TRUCK.gone) ** 2 : since < TRUCK.back ? 1 : 1 - soft((since - TRUCK.back) / (TRUCK.here - TRUCK.back) * 0.5 + 0.5) * 2 + 1, go = clamp(away), step = go > 0 && go < 1;
    ctx.save(); ctx.translate(-14 * unit(BED[1]) * go, 0);
    const [sx, sy] = place(-1.45, 0.02, BED[1]); ctx.fillStyle = "#1c1a4a"; for (const k of [1, 0.94, 0.88]) { ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.ellipse(sx, sy, 205 * k, 17 * k, 0, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.translate(0, step ? Math.sin(this.time * 38) * 1.4 : 0); this.show(ctx, "truck");
    if (!last && since > TRUCK.back && this.lift < 0.01 && this.since < TRUCK.here + 0.15) this.show(ctx, "load", thing(this.count));
    else if (!last && since > TRUCK.here) { ctx.restore(); ctx.save(); this.cargo(ctx, true); }
    this.wall(ctx); ctx.restore();
  }
  // Ближний борт кузова поверх вещи
  wall(ctx) { const [x0, y0] = place(-2.78, 1.62, 0.5), [x1] = place(1.3, 1.62, 0.5); ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, H - y0); ctx.clip(); this.show(ctx, "truck"); ctx.restore(); }

  // Вещь на крюке. inside: она ещё ниже борта кузова, и рисует её машина
  cargo(ctx, inside = false) {
    const pulled = this.haul && this.haul.t < SLIDE.from ? this.haul : null; if (!pulled && (this.haul?.t < SLIDE.from + 0.3 || this.since < TRUCK.here || this.end !== null)) { if (!inside) this.empty(); return; }
    const item = pulled ? pulled.item : thing(this.count), { half, up, top } = THINGS[item], lift = pulled ? pulled.lift : this.lift, swing = pulled ? pulled.swing : this.swing;
    if ((lift < 0.12) !== inside) return;
    const depth = BED[1] * (1 - soft(lift * 4)), z = mix(BED[0], FLOOR + 0.1 + up, lift) - 0.35 * this.sad * lift, x = mix(TIP[0], REACH - half, swing) + (pulled ? pulled.t * 1.4 : 0) + 0.03 * swing * Math.sin(this.time * 9);
    const angle = 0.05 * Math.sin(this.time * 1.9) * clamp(lift * 4) * (1 - swing) - 0.1 * swing + 0.02 * swing * Math.sin(this.time * 13) + 0.12 * this.sad * Math.sin(this.time * 6), at = place(x, z + top, depth);
    this.x = x; this.hook = [x, z + top, depth]; this.move(ctx, "hang", item, place(TIP[0], 3 + top), at, unit(depth) / unit(0), angle);
  }
  // Крюк без вещи: возвращается под стрелу и опускается к машине
  empty() {
    const { since } = this, { half, up, top } = THINGS[this.haul?.item ?? thing(Math.max(0, this.count - 1))], from = [REACH - half, FLOOR + 0.1 + up + top];
    if (this.end !== null) {
      const [kx, ky] = this.key("cheer", this.time * 13), home = [TIP[0], 6.9], back = soft((since - 0.1) / 0.55), fly = soft((this.end - RIDE.swing) / (RIDE.catch - RIDE.swing)), arc = Math.sin(Math.PI * fly) * 0.35;
      this.hook = [mix(mix(from[0], home[0], back), kx, fly), mix(mix(from[1], home[1], back), ky, fly) - arc, 0]; return;
    }
    const down = BED[0] + THINGS[thing(this.count)].top, away = soft((since - 0.1) / 0.6), low = soft((since - 0.8) / (TRUCK.here - 0.8));
    this.hook = [mix(from[0], TIP[0], away) - 0.25 * Math.sin(Math.PI * clamp((since - 0.3) / 0.8)), mix(mix(from[1], 6.9, away), down, low), BED[1] * low];
  }
  // Где крюк держит ключ героя, в единицах мира. У заводного ключа крюк продет в правое кольцо
  key(name, i) { const list = KEY[name], [x, y] = list[Math.round(i) % list.length], ring = Outfit.now.key === "loop"; return [(x - W / 2) / unit(0) - 0.1 + (ring ? 0.36 : 0), 4.15 - (y - H / 2) / unit(0) - (ring ? 0.2 : 0.12)]; }

  // Два троса от стрелы и блок с крюком. Чем сильнее крюк отведён вбок, тем выше трос сходит с колеса стрелы
  rope(ctx) {
    const [x, z, y = 0] = this.hook, k = unit(y) / unit(0), dx = x - TIP[0], over = 0.34 * Math.abs(dx) / Math.hypot(dx, z + 0.93 - TIP[1]); ctx.strokeStyle = "#3b3f5c"; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.beginPath();
    for (const side of [-1, 1]) { ctx.moveTo(...place(TIP[0] + side * 0.1, TIP[1] - 0.12 + over)); ctx.lineTo(...place(x + side * 0.12, z + 0.93, y)); }
    ctx.stroke(); this.move(ctx, "chook", 0, place(TIP[0], 5), place(x, z, y), k);
  }

  // Комната: вещи от дальних к ближним, среди них едет новая, а в конце между ними на диване скачет герой
  inside(ctx, rides) {
    const list = this.room.map((item) => ({ item, y: THINGS[item].at[1] })), { haul } = this;
    if (haul?.t >= SLIDE.from) {
      const p = clamp((haul.t - SLIDE.from) / SLIDE.time), { at, half, up } = THINGS[haul.item], [x, y, z] = haul.out ? AWAY : at, go = 1 - (1 - p) ** 2, x0 = REACH - half + 0.2, fall = Math.max(0, up * (1 - (p * 3.2) ** 2)), hop = z ? 0.9 * Math.sin(Math.PI * p) : 0, after = haul.t - SLIDE.from - SLIDE.time;
      const deep = mix(0.1, y, go) + 1.2 * Math.sin(Math.PI * go) * (y < 1 ? 1 : 0), bump = after > 0 ? 0.1 * Math.abs(Math.sin(after * 15)) * Math.exp(-after * 8) : 0, slot = haul.out ? THINGS[haul.item].at : at;
      list.push({ item: haul.item, y: deep, to: place(mix(x0, x, go), FLOOR + z * go + fall + hop + bump, deep), from: place(slot[0], FLOOR + slot[2], slot[1]), k: unit(deep) / unit(slot[1]), lean: -0.09 * Math.sin(Math.PI * p), shade: haul.out ? 0 : soft((p - 0.6) / 0.4), dust: after > 0 && !haul.out ? after / 0.5 : 0 });
      if (after > 0.5) this.settle();
    }
    const sits = rides && this.end > RIDE.sit; if (sits) list.push({ hero: true, y: 1.6 });
    for (const one of list.sort((a, b) => b.y - a.y || a.item - b.item)) {
      if (!one.hero && (one.shade ?? 1) > 0) { ctx.globalAlpha = one.shade ?? 1; this.show(ctx, "shad", one.item); ctx.globalAlpha = 1; }
      if (one.hero) this.loop(ctx, ending, "sit", (this.end - RIDE.sit) * 13);
      else if (one.to) { this.move(ctx, "put", one.item, one.from, one.to, one.k, one.lean); if (one.dust > 0 && one.dust < 1) this.dust(ctx, one, one.dust); } else this.show(ctx, "put", one.item);
    }
    if (rides && !sits) this.ride(ctx);
    else if (sits) { const p = clamp((this.end - RIDE.sit) / 1.2), [, x, z] = PATH[PATH.length - 1]; this.hook = [mix(x, TIP[0], soft(p)), mix(z, 6.6, soft(p)), 0]; this.rope(ctx); }
  }
  dust(ctx, { item, to: [x, y], y: depth }, p) {
    ctx.fillStyle = "#fff6e8"; ctx.globalAlpha = 1 - p;
    for (let i = 0; i < 12; i += 1) { const side = i % 2 ? 1 : -1; ctx.beginPath(); ctx.arc(x + side * (THINGS[item].half + (0.1 + 0.05 * i) * p ** 0.5) * unit(depth), y - (4 + 16 * ((i * 0.37) % 1)) * p, (6 + (i * 5) % 8) * (1 - 0.4 * p), 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  // Крюк зацепил героя: вынес на улицу, качнул и вернул к дивану
  ride(ctx) {
    const { end } = this, name = end < RIDE.catch + 0.55 ? "snag" : "fly", i = (end - RIDE.catch) * 14, path = [[PATH[0][0], ...(this.caught ??= this.key("cheer", 0))], ...PATH.slice(1)], n = LAST[name];
    const hook = along(path, Math.min(end, RIDE.drop)), [ax] = along(path, Math.min(end, RIDE.drop) - 0.06), lean = Math.max(-0.5, Math.min(0.5, (hook[0] - ax) / 0.06 * 0.055)), free = clamp((end - RIDE.drop) / (RIDE.sit - RIDE.drop));
    const [kx, kz] = this.key(name, Math.floor(i) % n), sofa = [5.31, 7.55], at = free ? [mix(hook[0], sofa[0], free), mix(hook[1], sofa[1], free) + 0.7 * Math.sin(Math.PI * free)] : hook;
    this.hook = [...(free ? [mix(hook[0], hook[0] - 0.6, free), hook[1]] : hook), 0]; if (free) this.rope(ctx);
    const from = place(kx, kz), to = place(...at); ctx.save(); ctx.translate(...to); ctx.rotate(lean * (1 - free)); ctx.translate(-from[0], -from[1]); ending.cut(ctx, name, Math.floor(i) % n); ctx.restore();
    if (!free) this.rope(ctx);
  }

  // Позы по кругу. Соседние сменяются быстро и сдвинуты друг к другу по ключу героя: в прыжке он не двоится
  loop(ctx, from, name, position) {
    const n = from.clips[name], i = Math.floor(position), share = soft((position - i - 0.3) / 0.4), part = position - i, a = KEY[name]?.[i % n], b = KEY[name]?.[(i + 1) % n], [dx, dy] = a ? [b[0] - a[0], b[1] - a[1]] : [0, 0], was = ctx.globalAlpha;
    if (share < 1) from.cut(ctx, name, i % n, dx * part, dy * part);
    if (share > 0) { ctx.globalAlpha = was * share; from.cut(ctx, name, (i + 1) % n, dx * (part - 1), dy * (part - 1)); ctx.globalAlpha = was; }
  }
  hero(ctx, dt, tight) {
    const alpha = fading(this.sad), show = (name, position, { loop = false, from = frames, a = alpha } = {}) => { ctx.globalAlpha = a; if (loop) this.loop(ctx, from, name, position); else from.cut(ctx, name, Math.round(position)); ctx.globalAlpha = 1; };
    this.show(ctx, "cshade");
    if (this.end > YANK && ending.ready) return show("cheer", this.time * 13, { loop: true, from: ending });
    if (this.since < YANK) return show("yank", Math.min(15, this.since / YANK * 15));
    if (this.swing > 0.96 && tight) show("tug", this.time * 13, { loop: true });
    else if (this.lift < 0.03) show("idle", this.time * 8, { loop: true });
    else show("ready", Math.min(11, this.lift * 11) + 8 * this.swing);
    if (this.sad > 0.02) show("err", this.slack, { a: this.sad });
  }
}
