// Геометрия: из 33 точек MediaPipe получаем углы тела. Здесь нет камеры и рисования.
// Ось x направлена вправо, ось y вниз, как в любой картинке. Все углы в градусах.

// Номера точек MediaPipe для каждой стороны тела
export const JOINTS = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27, heel: 29, toe: 31 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28, heel: 30, toe: 32 },
};
export const DEG = 180 / Math.PI;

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

// Насколько человек повёрнут к камере лицом: ширина плеч, делённая на длину спины
export function frontness(points, joints, width, height) {
  const l = points[11], r = points[12];
  const shoulders = Math.hypot((l.x - r.x) * width, (l.y - r.y) * height);
  return shoulders / Math.max(1, distance(joints.shoulder, joints.hip));
}
