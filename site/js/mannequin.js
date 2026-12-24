// Человечек и рисованная кисть, которые показывают упражнение. Из одного числа p (0 исходное положение, 1 цель) получаем все суставы.
// Этот же расчёт изображает человека в режиме без камеры и в тестах, поэтому он отделён от рисования.

import { DEG, FINGERS, HAND, JOINTS } from "./geometry.js";

const BODY = { trunk: 1, thigh: 0.86, shank: 0.84, foot: 0.3, upperArm: 0.55, forearm: 0.5, head: 0.42 };

// Длины в «туловищах», человек смотрит вправо, y вниз. slip это ошибки: { lean, hipLift, knee, heel } в градусах.
export function mannequinPose(exercise, p, slip = {}) {
  const go = (from, deg, length) => ({ x: from.x + Math.cos(deg / DEG) * length, y: from.y + Math.sin(deg / DEG) * length });
  const footOf = (ankle, deg) => ({ heel: go(ankle, deg + 125, 0.09), toe: go(ankle, deg + 12, BODY.foot) });   // deg: куда смотрит носок
  const j = {};
  if (exercise === "seated") {
    j.hip = { x: 0, y: 0 };
    const thigh = -(slip.hipLift || 0), bend = 90 - 86 * p;
    j.knee = go(j.hip, thigh, BODY.thigh); j.ankle = go(j.knee, thigh + bend, BODY.shank);
    Object.assign(j, footOf(j.ankle, thigh + bend - 90));
    j.shoulder = go(j.hip, -92 - (slip.lean || 0), BODY.trunk); j.head = go(j.shoulder, -86 - (slip.lean || 0), BODY.head);
    j.farKnee = { x: BODY.thigh, y: 0 }; j.farAnkle = { x: BODY.thigh - 0.08, y: BODY.shank };
    j.elbow = go(j.shoulder, 104, BODY.upperArm); j.wrist = go(j.elbow, 72, BODY.forearm);
  } else if (exercise === "raise") {
    j.hip = { x: 0, y: 0 };
    const lift = -45 * p, knee = slip.knee || 0;
    j.knee = go(j.hip, lift - knee / 2, BODY.thigh); j.ankle = go(j.knee, lift + knee / 2, BODY.shank);
    Object.assign(j, footOf(j.ankle, lift + knee / 2 - 86));
    j.shoulder = { x: -BODY.trunk, y: 0.02 }; j.head = go(j.shoulder, 184, BODY.head);
    j.farKnee = go(j.hip, -48, BODY.thigh); j.farAnkle = { x: j.farKnee.x + 0.42, y: 0.04 };
    j.elbow = go(j.shoulder, 6, BODY.upperArm); j.wrist = go(j.elbow, 2, BODY.forearm);
  } else if (exercise === "arm_side") return frontPose(p, slip, go);
  else if (exercise === "arm_back") {
    const lean = 2 + (slip.lean || 0), down = 90 + 4;                                     // 90 рука висит, больше: отведена назад
    j.ankle = { x: 0, y: 0 }; Object.assign(j, footOf(j.ankle, 0)); j.knee = go(j.ankle, -88, BODY.shank); j.hip = go(j.knee, -91, BODY.thigh);
    j.shoulder = go(j.hip, -90 + lean, BODY.trunk); j.head = go(j.shoulder, -88 + lean * 0.6, BODY.head); j.nose = { x: j.head.x + 0.2, y: j.head.y };
    j.elbow = go(j.shoulder, down + 42 * p, BODY.upperArm); j.wrist = go(j.elbow, down + 42 * p - 8 - (slip.elbow || 0), BODY.forearm);
    j.farKnee = { x: j.knee.x + 0.05, y: j.knee.y }; j.farAnkle = { x: 0.12, y: 0 };
    j.farElbow = go(j.shoulder, 84, BODY.upperArm); j.farWrist = go(j.farElbow, 78, BODY.forearm);
  } else {
    const bend = 6 + 72 * p, shin = bend * 0.4, heel = slip.heel || 0;
    const toe = { x: BODY.foot, y: 0.06 };
    j.ankle = heel ? go(toe, 180 + 12 + heel, BODY.foot) : { x: 0, y: 0 };
    j.toe = toe; j.heel = heel ? go(toe, 180 + heel, BODY.foot + 0.05) : { x: -0.05, y: 0.07 };
    j.knee = go(j.ankle, -90 + shin, BODY.shank); j.hip = go(j.knee, -90 - (bend - shin), BODY.thigh);
    const lean = 2 + bend * 0.42 + (slip.lean || 0);
    j.shoulder = go(j.hip, -90 + lean, BODY.trunk); j.head = go(j.shoulder, -90 + lean * 0.6, BODY.head);
    j.farKnee = { x: j.knee.x + 0.05, y: j.knee.y }; j.farAnkle = { x: j.ankle.x + 0.05, y: j.ankle.y };
    j.elbow = go(j.shoulder, 80 - 62 * p, BODY.upperArm); j.wrist = go(j.elbow, 74 - 72 * p, BODY.forearm);
  }
  j.farToe = { x: j.farAnkle.x + BODY.foot, y: j.farAnkle.y + 0.06 };
  return j;
}

// Вид спереди. Рабочая рука справа на рисунке, таз в начале координат
function frontPose(p, slip, go) {
  const lean = slip.lean || 0, up = slip.shrug || 0, neck = go({ x: 0, y: 0 }, -90 - lean, BODY.trunk), across = -lean;
  const j = { hip: { x: 0.17, y: 0 }, farHip: { x: -0.17, y: 0 }, neck, front: true };
  j.shoulder = go(neck, across - up, 0.34); j.farShoulder = go(neck, 180 + across - up, 0.34);
  const arm = 84 - 84 * p;                                                                 // 90 висит вниз, 0 в сторону
  j.elbow = go(j.shoulder, arm, BODY.upperArm); j.wrist = go(j.elbow, arm + 4 + (slip.elbow || 0), BODY.forearm);
  j.farElbow = go(j.farShoulder, 97, BODY.upperArm); j.farWrist = go(j.farElbow, 91, BODY.forearm);
  j.head = go(neck, -90 - lean, BODY.head); j.nose = j.head;
  for (const [near, m] of [["", 1], ["far", -1]]) {
    const name = (n) => (near ? near + n[0].toUpperCase() + n.slice(1) : n);
    j[name("knee")] = { x: 0.2 * m, y: BODY.thigh }; j[name("ankle")] = { x: 0.21 * m, y: BODY.thigh + BODY.shank }; j[name("toe")] = { x: 0.3 * m, y: BODY.thigh + BODY.shank + 0.08 }; j[name("heel")] = j[name("ankle")];
    j[name("ear")] = go(j.head, (m > 0 ? 0 : 180) + across, 0.2);
  }
  return j;
}

// ---------- кисть ----------
// Кисть ладонью к зрителю, большой палец справа. Длина ладони 1, y вниз, z от зрителя. Возвращает 21 точку.
const PALM = [[0, 0, 0], [0.26, -0.2, -0.05], [0.52, -0.46, -0.08], [0.74, -0.68, -0.1], [0.9, -0.88, -0.1]];
const FINGER = {                                                                           // основание, направление в градусах и длины трёх частей
  index: [0.33, -0.95, 9, [0.45, 0.28, 0.22]], middle: [0.05, -1, 1, [0.5, 0.32, 0.23]], ring: [-0.2, -0.93, -7, [0.46, 0.3, 0.22]], pinky: [-0.42, -0.79, -17, [0.36, 0.22, 0.2]],
};
export function handPose(exercise, p, { part = 0, finger = 0, tilt = 0, wrong = 0 } = {}) {
  const points = PALM.map(([x, y, z]) => ({ x, y, z })), fist = exercise === "fist";
  const place = (name, bend) => {
    const [x, y, side, lengths] = FINGER[name]; let at = { x, y, z: 0 }, sum = 0;
    HAND[name].forEach((index, i) => {
      points[index] = at; if (i === 3) return;
      sum += bend[i] / DEG;
      const flat = Math.cos(sum) * lengths[i];
      at = { x: at.x + Math.sin(side / DEG) * flat, y: at.y - Math.cos(side / DEG) * flat, z: at.z - Math.sin(sum) * lengths[i] };
    });
  };
  const target = FINGERS[wrong > 0.5 ? (part + 1) % 4 : part];
  for (const name of FINGERS) {
    const q = fist ? p * (name === "index" ? 1 - finger : 1) : name === target ? p : 0;
    place(name, fist ? [4 + 78 * q, 4 + 96 * q, 4 + 56 * q] : [5 + 50 * q, 5 + 52 * q, 4 + 16 * q]);
  }
  const end = fist ? { x: 0.02, y: -0.72, z: -0.5 } : { ...points[HAND[target][3]], z: points[HAND[target][3]].z - 0.06 };   // куда идёт большой палец
  const from = { ...points[4] };
  for (const [index, share] of [[2, 0.2], [3, 0.62], [4, 1]]) for (const axis of ["x", "y", "z"]) points[index][axis] += (end[axis] - from[axis]) * share * p;
  const a = tilt / DEG;
  return points.map((q) => ({ x: q.x * Math.cos(a) - q.y * Math.sin(a), y: q.x * Math.sin(a) + q.y * Math.cos(a), z: q.z }));
}

// Те же суставы в виде 33 точек, как их отдаёт MediaPipe. Нужны режиму без камеры и тестам.
export function mannequinPoints(exercise, p, side = "right", slip = {}, width = 640, height = 480) {
  if (exercise === "fist" || exercise === "pinch") return handPoints(exercise, p, side, slip, width, height);
  const j = mannequinPose(exercise, p, slip), mirror = (side === "left") !== Boolean(j.front) ? -1 : 1;    // рабочая сторона ближе к камере: при левой человек смотрит влево. Лицом к камере правая рука на снимке слева
  const scale = height * 0.24, center = { seated: [0.2, 0], raise: [0.2, -0.3], squat: [0, -1.3], arm_side: [0.2, 0.3], arm_back: [0, -1.4] }[exercise];
  const put = (q, shift = 0) => ({
    x: 0.5 + ((q.x - center[0]) * mirror * scale) / width + shift, y: 0.52 + ((q.y - center[1]) * scale) / height, z: 0, visibility: 0.95,
  });
  const points = Array.from({ length: 33 }, () => put(j.head));
  const near = JOINTS[side], far = JOINTS[side === "left" ? "right" : "left"];
  for (const name of Object.keys(near)) points[near[name]] = put(j[name] || j.head);
  if (j.nose) points[0] = put(j.nose);
  const farBody = { ear: j.farEar || j.head, shoulder: j.farShoulder || j.shoulder, elbow: j.farElbow || j.elbow, wrist: j.farWrist || j.wrist, hip: j.farHip || j.hip, knee: j.farKnee, ankle: j.farAnkle, heel: j.farAnkle, toe: j.farToe };
  for (const name of Object.keys(far)) points[far[name]] = put(farBody[name], 0.004);
  return points;
}

// 21 точка кисти, как их отдаёт MediaPipe. Камера снимает не зеркально: у правой руки ладонью к ней большой палец справа
function handPoints(exercise, p, side, slip, width, height) {
  const size = height * 0.3, m = side === "left" ? -1 : 1;
  return handPose(exercise, p, slip).map((q) => ({ x: 0.5 + (q.x * m * size) / width, y: 0.82 + (q.y * size) / height, z: (q.z * size) / width, visibility: 1 }));
}
