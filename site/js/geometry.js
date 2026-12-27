// Геометрия: из точек MediaPipe получаем углы тела и кисти. Здесь нет камеры и рисования.
// Ось x направлена вправо, ось y вниз, как в любой картинке. Все углы в градусах.

// Номера точек MediaPipe для каждой стороны тела
export const JOINTS = {
  left: { ear: 7, shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, heel: 29, toe: 31 },
  right: { ear: 8, shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28, heel: 30, toe: 32 },
};
export const DEG = 180 / Math.PI;
// Номера точек кисти: у каждого пальца четыре точки от основания до кончика, 0 это запястье
export const HAND = { thumb: [1, 2, 3, 4], index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };
export const FINGERS = ["index", "middle", "ring", "pinky"];

// Угол в точке b между отрезками b-a и b-c. Прямая нога это примерно 180.
export function angleAt(a, b, c) {
  const deg = Math.abs(Math.atan2(a.y - b.y, a.x - b.x) - Math.atan2(c.y - b.y, c.x - b.x)) * DEG;
  return deg > 180 ? 360 - deg : deg;
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function median(values) {
  const sorted = [...values].sort((x, y) => x - y);
  return sorted[Math.floor(sorted.length / 2)];
}

// Суставы одной стороны в пикселях. Кадр не квадратный, поэтому доли надо умножить на его размеры.
export function sideJoints(points, side, width, height) {
  const joints = {};
  for (const [name, index] of Object.entries(JOINTS[side])) {
    const p = points[index];
    joints[name] = { x: p.x * width, y: p.y * height, visibility: p.visibility };
  }
  return joints;
}

// Куда человек смотрит: 1 вправо, -1 влево. Лёжа вместо взгляда берём направление от головы к ногам.
export function facing(joints, lying) {
  if (lying) return joints.ankle.x >= joints.shoulder.x ? 1 : -1;
  const foot = joints.toe.x - joints.heel.x, thigh = joints.knee.x - joints.hip.x;
  return foot + thigh * 0.5 >= 0 ? 1 : -1;
}

// Какая сторона тела ближе к камере, если человек сидит, стоит или лежит на спине боком к ней.
export const nearSide = (face) => (face > 0 ? "right" : "left");

// Все углы, по которым тренер судит о движении
export function bodyAngles(j, face) {
  return {
    knee: 180 - angleAt(j.hip, j.knee, j.ankle),                                  // сгиб колена: 0 прямая нога
    trunk: Math.atan2((j.shoulder.x - j.hip.x) * face, j.hip.y - j.shoulder.y) * DEG,   // наклон спины: + вперёд, - назад
    thigh: Math.atan2(j.hip.y - j.knee.y, (j.knee.x - j.hip.x) * face) * DEG,     // бедро: 0 горизонтально, + колено выше таза
    leg: Math.atan2(j.hip.y - j.ankle.y, (j.ankle.x - j.hip.x) * face) * DEG,     // вся нога: 0 лежит, 90 смотрит вверх
    shin: Math.atan2((j.knee.x - j.ankle.x) * face, j.ankle.y - j.knee.y) * DEG,  // голень: 0 вертикально, + колено впереди стопы
    foot: Math.atan2(j.toe.y - j.heel.y, (j.toe.x - j.heel.x) * face) * DEG,      // стопа: + пятка выше носка
  };
}

// Для упражнений рукой нужны обе стороны тела: по второй видно, наклонил ли человек корпус и поднял ли плечо
export function armJoints(points, side, width, height) {
  const near = sideJoints(points, side, width, height), far = sideJoints(points, side === "left" ? "right" : "left", width, height);
  return { ...near, other_shoulder: far.shoulder, other_hip: far.hip, other_ear: far.ear, other_elbow: far.elbow, other_wrist: far.wrist, nose: { x: points[0].x * width, y: points[0].y * height, visibility: points[0].visibility } };
}
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// Спереди: out это 1, если рабочая рука на картинке справа от тела, -1 если слева
export function armAnglesFront(j, out) {
  const neck = middle(j.shoulder, j.other_shoulder), pelvis = middle(j.hip, j.other_hip);
  const lean = Math.atan2((neck.x - pelvis.x) * -out, pelvis.y - neck.y) * DEG;
  return {
    arm: Math.atan2((j.elbow.x - j.shoulder.x) * out, j.elbow.y - j.shoulder.y) * DEG,      // рука: 0 висит вниз, 90 в сторону на уровне плеча
    elbow: 180 - angleAt(j.shoulder, j.elbow, j.wrist),                                     // сгиб локтя: 0 прямая рука
    trunk: lean,                                                                            // наклон корпуса: + в сторону от рабочей руки
    shrug: Math.atan2(j.other_shoulder.y - j.shoulder.y, Math.abs(j.other_shoulder.x - j.shoulder.x)) * DEG - lean,   // + рабочее плечо выше второго
  };
}
// Другая рука поднята в сторону и прямая. Согнутая это скорее рука на поясе
export const otherArmUp = (j, out) => Math.atan2((j.other_shoulder.x - j.other_elbow.x) * out, j.other_elbow.y - j.other_shoulder.y) * DEG > 45 && 180 - angleAt(j.other_shoulder, j.other_elbow, j.other_wrist) < 60;
// Сбоку: face это 1, если человек смотрит вправо, -1 если влево
export function armAnglesSide(j, face) {
  return {
    arm: Math.atan2((j.shoulder.x - j.elbow.x) * face, j.elbow.y - j.shoulder.y) * DEG,     // рука: 0 висит вниз, + отведена назад
    elbow: 180 - angleAt(j.shoulder, j.elbow, j.wrist),
    trunk: Math.atan2((j.shoulder.x - j.hip.x) * face, j.hip.y - j.shoulder.y) * DEG,       // наклон спины: + вперёд
  };
}

// Точки кисти в пикселях. z это глубина: без неё не видно, что пальцы согнуты на камеру
export const handJoints = (points, width, height) => points.map((p) => ({ x: p.x * width, y: p.y * height, z: p.z * width }));
const length3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
function bendAt(a, b, c) {                                                                  // насколько цепочка a-b-c согнута в точке b
  const u = [b.x - a.x, b.y - a.y, b.z - a.z], v = [c.x - b.x, c.y - b.y, c.z - b.z];
  const cos = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.max(1e-9, Math.hypot(...u) * Math.hypot(...v));
  return Math.acos(Math.max(-1, Math.min(1, cos))) * DEG;
}
export function handAngles(j) {
  const palm = length3(j[0], j[9]), bends = {}, gaps = {};
  for (const name of FINGERS) {
    const [base, mid, end, tip] = HAND[name].map((i) => j[i]);
    bends[name] = bendAt(j[0], base, mid) + bendAt(base, mid, end) + bendAt(mid, end, tip);  // сгиб пальца: сумма по трём суставам, 0 прямой
    gaps[`to_${name}`] = (100 * length3(j[4], tip)) / Math.max(1e-9, palm);                  // от большого пальца до этого, в процентах длины ладони
  }
  const all = Object.values(bends), fist = all.reduce((a, b) => a + b, 0) / 4;
  return { fist, lag: fist - Math.min(...all), tilt: Math.atan2(j[9].x - j[0].x, j[0].y - j[9].y) * DEG, ...gaps };   // lag: насколько самый прямой палец отстал; tilt: наклон кисти на картинке
}

// Насколько человек повёрнут к камере лицом: ширина плеч, делённая на длину спины
export function frontness(points, joints, width, height) {
  const l = points[11], r = points[12];
  const shoulders = Math.hypot((l.x - r.x) * width, (l.y - r.y) * height);
  return shoulders / Math.max(1, distance(joints.shoulder, joints.hip));
}
