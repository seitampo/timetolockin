// Рисует две фигуры друг на друге: личный образец и только что сделанный повтор. Обе проходят одинаковые доли движения
// и замирают там, где разница важнее всего. Позы готовит judge.js.
const PARTS = {                                                             // какие линии выделить, если модель назвала причину
  lean_forward: [["chest", "pelvis"]], turn: [["shoulder", "other_shoulder"]], shrug: [["shoulder", "ear"]], elbow_bend: [["shoulder", "elbow"], ["elbow", "wrist"]], heels_up: [["heel", "toe"]],
};
const LINES = [["chest", "pelvis"], ["hip", "other_hip"], ["shoulder", "other_shoulder"], ["shoulder", "elbow"], ["elbow", "wrist"]], LEG_LINES = [["chest", "pelvis"], ["hip", "knee"], ["knee", "ankle"], ["ankle", "heel"], ["heel", "toe"], ["ankle", "toe"]];
const OWN = "#a9a5e6", NOW = "#c8f31d", WRONG = "#ff6a3d", GO = 1.1, STAY = 2.2;      // секунды: движение до нужного места и пауза на нём
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), still = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export class Compare {
  constructor(figure) { this.figure = figure; this.canvas = figure.querySelector("canvas"); this.answer = null; this.time = 0; }
  // mirror: 1 или -1, чтобы фигура смотрела туда же, куда человек на картинке с камеры
  show(answer, mirror) { this.answer = answer; this.mirror = mirror; this.time = 0; this.figure.hidden = false; this.draw(0); }
  hide() { this.answer = null; this.figure.hidden = true; }

  draw(dt) {
    if (!this.answer) return;
    this.time += dt;
    const { own, now, at, cause } = this.answer, share = still ? 1 : Math.min(1, this.time % (GO + STAY) / GO), place = share * at, ctx = this.canvas.getContext("2d"), size = this.canvas.width;
    ctx.clearRect(0, 0, size, size); ctx.lineCap = ctx.lineJoin = "round";
    this.body(ctx, pose(own, place), OWN, size * 0.05);
    this.body(ctx, pose(now, place), NOW, size * 0.026, share === 1 ? PARTS[cause] : []);
  }

  body(ctx, p, color, width, wrong = []) {
    const leg = Boolean(p.ankle), size = this.canvas.width, scale = size * (leg ? 0.27 : 0.4), at = ({ x, y }) => [size / 2 + x * scale * this.mirror, size * (leg ? 0.93 : 0.84) - y * scale];      // в приседании видно всё тело, поэтому мельче
    const points = { ...p, chest: leg ? p.shoulder : middle(p.shoulder, p.other_shoulder), pelvis: leg ? p.hip : middle(p.hip, p.other_hip) };
    const line = ([a, b], stroke, w) => { ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...at(points[a])); ctx.lineTo(...at(points[b])); ctx.stroke(); };
    for (const pair of leg ? LEG_LINES : LINES) line(pair, color, width);
    ctx.lineWidth = width * 0.8; ctx.beginPath(); ctx.arc(...at(leg ? p.ear : middle(p.ear, p.nose)), scale * 0.19, 0, 7); ctx.stroke();
    for (const pair of wrong) line(pair, WRONG, width * 1.7);
  }
}

// Поза между двумя соседними
function pose(path, place) {
  const i = Math.min(path.length - 2, Math.floor(place)), v = place - i;
  return Object.fromEntries(Object.entries(path[i]).map(([name, a]) => { const b = path[i + 1][name]; return [name, { x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v }]; }));
}
