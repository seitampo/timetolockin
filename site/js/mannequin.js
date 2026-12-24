// Человечек, который показывает упражнение. Из одного числа p (0 исходное положение, 1 цель) получаем все суставы.
// Этот же расчёт изображает человека в режиме без камеры и в тестах, поэтому он отделён от рисования.

import { JOINTS, DEG } from "./geometry.js";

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

// Те же суставы в виде 33 точек, как их отдаёт MediaPipe. Нужны режиму без камеры и тестам.
export function mannequinPoints(exercise, p, side = "right", slip = {}, width = 640, height = 480) {
  const j = mannequinPose(exercise, p, slip), mirror = side === "left" ? -1 : 1;    // ближняя левая нога: человек смотрит влево
  const scale = height * 0.24, center = { seated: [0.2, 0], raise: [0.2, -0.3], squat: [0, -1.3] }[exercise];
  const put = (q, shift = 0) => ({
    x: 0.5 + ((q.x - center[0]) * mirror * scale) / width + shift, y: 0.52 + ((q.y - center[1]) * scale) / height, z: 0, visibility: 0.95,
  });
  const points = Array.from({ length: 33 }, () => put(j.head));
  const near = JOINTS[side], far = JOINTS[side === "left" ? "right" : "left"];
  for (const name of Object.keys(near)) points[near[name]] = put(j[name]);
  const farBody = { shoulder: j.shoulder, elbow: j.elbow, wrist: j.wrist, hip: j.hip, knee: j.farKnee, ankle: j.farAnkle, heel: j.farAnkle, toe: j.farToe };
  for (const name of Object.keys(far)) points[far[name]] = put(farBody[name], 0.004);
  return points;
}
