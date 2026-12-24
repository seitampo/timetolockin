// Что снимаем и как находим повторы. Здесь нет камеры и кнопок, поэтому файл легко проверить тестами.
import { BODIES } from "../js/bodies.js";
import { angleAt, median } from "../js/geometry.js";

// body: что должна видеть камера (bodies.js). value(j, a): число, по которому находим повтор, j точки в пикселях, a углы.
// move: насколько оно должно измениться, чтобы это был повтор. Ошибки выполняют только здоровые люди.
const threePoints = (a, b, c) => (j) => angleAt(j[a], j[b], j[c]);
const OPEN_HAND = "Покажи камере раскрытую ладонь, пальцы вверх, примерно в полуметре.";
export const EXERCISES = {
  seated_knee_extension: {
    name: "Разгибание ноги сидя", body: "leg", value: threePoints("hip", "knee", "ankle"),
    place: "Сядь на стул боком к камере, стопа на полу. В кадре видны голова и стопа, даже когда нога прямая.",
    tasks: {
      correct: ["Правильно", "Плавно выпрями ногу, задержи на секунду и плавно опусти", 10],
      short: ["Не довёл", "Остановись, когда нога ещё заметно согнута", 5],
      jerk: ["Рывком", "Подними ногу быстро, но не изо всех сил", 5],
      lean_back: ["Отклонился назад", "Выпрямляй ногу и отклоняй спину назад", 5],
      hip_lift: ["Оторвал бедро", "Выпрямляй ногу и приподнимай бедро над стулом", 5],
    },
  },
  straight_leg_raise: {
    name: "Подъём прямой ноги лёжа", body: "leg", value: threePoints("shoulder", "hip", "ankle"),
    place: "Ляг на спину боком к камере. Дальнюю ногу согни. Камеру поставь низко, чтобы было видно от головы до стопы.",
    tasks: {
      correct: ["Правильно", "Подними прямую ногу до колена другой ноги и плавно опусти", 10],
      knee_bend: ["Согнул колено", "Поднимай ногу, но согни её в колене", 5],
      jerk: ["Рывком", "Подними ногу быстро, но не изо всех сил", 5],
      drop: ["Быстро опустил", "Подними плавно, а вниз опусти быстро. Не бей пяткой об пол", 5],
    },
  },
  squat: {
    name: "Приседание", body: "leg", value: threePoints("hip", "knee", "ankle"),
    place: "Встань боком к камере. В кадре видно всё тело от головы до стоп.",
    tasks: {
      correct: ["Правильно", "Присядь до удобной глубины и плавно встань", 10],
      short: ["Слишком мелко", "Присядь совсем немного", 5],
      lean_forward: ["Наклонился вперёд", "Приседай и сильно наклоняй спину вперёд", 5],
      heels_up: ["Оторвал пятки", "Приседай и поднимай пятки. Держись рукой за опору", 5],
    },
  },
  arm_side: {
    name: "Рука в сторону", body: "armFront", value: (j, a) => a.arm,
    place: "Встань лицом к камере, руки опущены. В кадре видны голова, обе руки и таз, сбоку есть место для руки.",
    tasks: {
      correct: ["Правильно", "Подними прямую руку в сторону до уровня плеча и плавно опусти", 10],
      elbow_bend: ["Согнул локоть", "Поднимай руку и согни её в локте", 5],
      shrug: ["Плечо к уху", "Поднимай руку и тяни плечо к уху", 5],
      lean_away: ["Наклонил корпус", "Поднимай руку и наклоняйся в другую сторону", 5],
      reach: ["Рука вперёд", "Поднимай руку не вбок, а наискосок вперёд", 5],
    },
  },
  arm_back: {
    name: "Рука назад", body: "armSide", value: (j, a) => a.arm, move: 12,
    place: "Встань боком к камере, рабочая рука ближе к ней и опущена. В кадре видны голова и таз.",
    tasks: {
      correct: ["Правильно", "Отведи прямую руку назад и плавно верни", 10],
      elbow_bend: ["Согнул локоть", "Отводи руку назад и согни её в локте", 5],
      lean_forward: ["Наклонился вперёд", "Отводи руку назад и наклоняйся вперёд", 5],
      turn: ["Повернул корпус", "Отводи руку назад и поворачивай за ней корпус", 5],
    },
  },
  fist: {
    name: "Кулак", body: "hand", value: (j, a) => a.fist, move: 70, place: OPEN_HAND,
    tasks: {
      correct: ["Правильно", "Сожми кулак, задержи на секунду и раскрой ладонь", 10],
      half: ["Не до конца", "Согни пальцы только наполовину", 5],
      finger_out: ["Палец остался прямым", "Сожми кулак, но один палец не сгибай. Каждый раз другой", 8],
      wrist_tilt: ["Наклонил кисть", "Сжимай кулак и наклоняй кисть вбок", 5],
    },
  },
  pinch: {
    name: "Касания пальцев", body: "hand", move: 45, place: OPEN_HAND,
    value: (j, a) => Math.min(a.to_index, a.to_middle, a.to_ring, a.to_pinky),
    tasks: {
      correct: ["Правильно", "Касайся большим пальцем по очереди: указательный, средний, безымянный, мизинец. Между касаниями раскрывай ладонь", 12],
      no_touch: ["Не дотянулся", "То же самое, но не доводи пальцы до касания", 8],
      side_touch: ["Коснулся сбоку", "Касайся не кончика, а середины пальца", 8],
    },
  },
};

// Число, по которому находим повторы. width и height нужны, потому что кадр не квадратный.
export function exerciseValue(points, exercise, side, width, height) {
  const { body, value } = EXERCISES[exercise], { joints, face, angles } = BODIES[body], j = joints(points, side, width, height);
  return value(j, angles(j, face(j)));
}

// Возвращает null, если запись хорошая, иначе что именно исправить.
const NAMES = {                                          // как назвать точку: «у края кадра: ...» и «плохо вижу ...»
  shoulder: ["плечо", "плечо"], hip: ["таз", "таз"], knee: ["колено", "колено"], ankle: ["щиколотка", "щиколотку"], heel: ["пятка", "пятку"], toe: ["стопа", "стопу"],
  elbow: ["локоть", "локоть"], wrist: ["кисть", "кисть"], other_shoulder: ["второе плечо", "второе плечо"], other_hip: ["таз", "таз"],
};
export function framingProblem(points, exercise, side, width = 640, height = 480) {
  const body = BODIES[EXERCISES[exercise].body], hand = body.kind === "hand";
  if (!points) return hand ? "Не вижу руку" : "Не вижу человека";
  const j = body.joints(points, side, width, height);
  for (const name of body.need) {
    if (j[name].x < width * 0.04 || j[name].x > width * 0.96 || j[name].y < height * 0.04 || j[name].y > height * 0.96) return hand ? "Кисть у края кадра. Отодвинь руку" : `У края кадра: ${NAMES[name][0]}. Отодвинь камеру`;
    if (body.sure.includes(name) && j[name].visibility < 0.5) return `Плохо вижу ${NAMES[name][1]}. Проверь свет и что эта сторона ближе к камере`;
  }
  return null;
}

// Считает повторы: насколько угол ушёл от спокойного положения. Ушёл дальше upper и вернулся ближе lower = повтор.
export class RepCounter {
  constructor({ upper = 18, lower = upper / 2, calm = upper / 3, minSeconds = 0.5 } = {}) {
    Object.assign(this, { upper, lower, spread: calm, minSeconds });
    this.rest = null; this.calm = []; this.reps = [];
    this.lastCalm = null; this.start = null; this.angle = null;
  }

  // time в секундах, angle в градусах или null. Возвращает true, когда закончился повтор.
  update(time, angle) {
    if (angle === null) return false;
    this.angle = this.angle === null ? angle : this.angle + (angle - this.angle) * 0.6;    // лёгкое сглаживание
    if (this.rest === null) {                              // первую секунду человек сидит спокойно
      this.calm.push([time, this.angle]);
      while (time - this.calm[0][0] > 1.05) this.calm.shift();
      const values = this.calm.map((x) => x[1]);
      if (time - this.calm[0][0] >= 0.95 && Math.max(...values) - Math.min(...values) < this.spread) {
        this.rest = median(values); this.lastCalm = time;
      }
      return false;
    }
    const away = Math.abs(this.angle - this.rest);
    if (this.start === null) {
      if (away < this.lower) this.lastCalm = time;
      else if (away > this.upper) this.start = this.lastCalm;
    } else if (away < this.lower) {
      const rep = { start: this.start, end: time };
      this.start = null; this.lastCalm = time;
      if (rep.end - rep.start >= this.minSeconds) { this.reps.push(rep); return true; }
    }
    return false;
  }
}
