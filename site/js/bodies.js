// Что именно должна видеть камера. Нога, рука и кисть описаны одинаково, поэтому тренеру всё равно, чем двигают.
//
// kind       какая модель MediaPipe нужна: "pose" 33 точки тела, "hand" 21 точка кисти
// joints     нужные точки в пикселях
// face       куда человек повёрнут: 1 или -1
// angles     углы, по которым судит тренер
// need       точки, которые не должны выходить за край кадра; sure: из них модель должна быть уверена в этих
// turned     null, если человек повёрнут правильно, иначе что не так
// swapped    человек поднял не ту руку: нужную проверяет тренер, здесь только другая
// bones      какие линии рисовать поверх картинки
// seen, view что написать в списке «готов к началу»; sides: там же, какую руку показать, если камера умеет их различать
import { FINGERS, HAND, armAnglesFront, armAnglesSide, armJoints, bodyAngles, distance, facing, frontness, handAngles, handJoints, nearSide, otherArmUp, sideJoints } from "./geometry.js";
import { words } from "./i18n.js";

const chain = (...names) => names.slice(1).map((name, i) => [names[i], name]);
const FRONT = 0.5;            // плечи не уже половины длины спины: человек стоит лицом к камере
const SMALL = 0.09;           // ладонь короче 9% кадра: рука слишком далеко
const EDGE_ON = 0.35;         // основания пальцев собрались в линию: ладонь повёрнута ребром

const sideways = (j, face, { points, width, height, set, oneSide, leg }) =>
  frontness(points, j, width, height) >= set.sideView ? "front" : oneSide && nearSide(face) !== leg ? "otherSide" : null;

export const BODIES = words({
  leg: {
    kind: "pose", bones: chain("shoulder", "hip", "knee", "ankle", "heel", "toe"),
    need: ["shoulder", "hip", "knee", "ankle", "heel", "toe"], sure: ["shoulder", "hip", "knee", "ankle"],
    joints: sideJoints, face: facing, angles: bodyAngles, turned: sideways,
    seen: "Вижу тебя от плеч до стоп", view: "Ты боком к камере", other: "Развернись: к камере нужна другая нога",
  },
  armFront: {
    kind: "pose", bones: [...chain("other_hip", "other_shoulder", "shoulder", "elbow", "wrist"), ["shoulder", "hip"], ["hip", "other_hip"]],
    need: ["shoulder", "elbow", "wrist", "hip", "other_shoulder", "other_hip"], sure: ["shoulder", "elbow", "wrist", "hip"],
    joints: armJoints, face: (j) => (j.shoulder.x >= j.other_shoulder.x ? 1 : -1), angles: armAnglesFront, swapped: otherArmUp,
    turned: (j, face, { points, width, height }) => (frontness(points, j, width, height) < FRONT ? "sideways" : null),
    seen: "Вижу плечи, руки и таз", view: "Ты лицом к камере",
  },
  armSide: {
    kind: "pose", bones: [...chain("hip", "shoulder", "elbow", "wrist"), ["shoulder", "ear"]],
    need: ["shoulder", "elbow", "wrist", "hip"], sure: ["shoulder", "elbow", "hip"],
    joints: armJoints, face: (j) => (j.nose.x * 2 >= j.ear.x + j.other_ear.x ? 1 : -1), angles: armAnglesSide, turned: sideways,
    seen: "Вижу голову, руку и таз", view: "Ты боком к камере", other: "Развернись: к камере нужна другая рука",
  },
  hand: {
    kind: "hand", bones: [...["thumb", ...FINGERS].flatMap((f) => chain(0, ...HAND[f])), [5, 9], [9, 13], [13, 17]],
    need: [0, 4, 5, 8, 12, 16, 17, 20], sure: [],
    joints: (points, side, width, height) => handJoints(points, width, height), face: () => 1, angles: handAngles,
    turned: (j, face, { width, height }) => {
      const palm = distance(j[0], j[9]);
      return palm < SMALL * Math.min(width, height) ? "far" : distance(j[5], j[17]) < EDGE_ON * palm ? "edgeOn" : null;
    },
    seen: "Вижу всю кисть", view: "Ладонь смотрит в камеру", sides: { left: "Нужна левая рука", right: "Нужна правая рука" },
  },
});
