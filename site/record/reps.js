// Что снимаем и как находим повторы. Здесь нет камеры и кнопок, поэтому файл легко проверить тестами.
import { JOINTS, angleAt, median } from "../js/geometry.js";

// angle: угол в какой точке считаем (три сустава). Ошибки выполняют только здоровые люди.
export const EXERCISES = {
  seated_knee_extension: {
    name: "Разгибание ноги сидя", angle: ["hip", "knee", "ankle"],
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
    name: "Подъём прямой ноги лёжа", angle: ["shoulder", "hip", "ankle"],
    place: "Ляг на спину боком к камере. Дальнюю ногу согни. Камеру поставь низко, чтобы было видно от головы до стопы.",
    tasks: {
      correct: ["Правильно", "Подними прямую ногу до колена другой ноги и плавно опусти", 10],
      knee_bend: ["Согнул колено", "Поднимай ногу, но согни её в колене", 5],
      jerk: ["Рывком", "Подними ногу быстро, но не изо всех сил", 5],
      drop: ["Быстро опустил", "Подними плавно, а вниз опусти быстро. Не бей пяткой об пол", 5],
    },
  },
  squat: {
    name: "Приседание", angle: ["hip", "knee", "ankle"],
    place: "Встань боком к камере. В кадре видно всё тело от головы до стоп.",
    tasks: {
      correct: ["Правильно", "Присядь до удобной глубины и плавно встань", 10],
      short: ["Слишком мелко", "Присядь совсем немного", 5],
      lean_forward: ["Наклонился вперёд", "Приседай и сильно наклоняй спину вперёд", 5],
      heels_up: ["Оторвал пятки", "Приседай и поднимай пятки. Держись рукой за опору", 5],
    },
  },
};

// Угол выбранного упражнения по 33 точкам. width и height нужны, потому что кадр не квадратный.
export function exerciseAngle(points, exercise, side, width, height) {
  const [a, b, c] = EXERCISES[exercise].angle.map((name) => {
    const p = points[JOINTS[side][name]];
    return { x: p.x * width, y: p.y * height };
  });
  return angleAt(a, b, c);
}

// Возвращает null, если запись хорошая, иначе что именно исправить.
export function framingProblem(points, side) {
  if (!points) return "Не вижу человека";
  const names = { shoulder: "плечо", hip: "бедро", knee: "колено", ankle: "щиколотку", toe: "стопу" };
  for (const name of Object.keys(names)) {
    const p = points[JOINTS[side][name]];
    if (p.x < 0.04 || p.x > 0.96 || p.y < 0.04 || p.y > 0.96) return `У края кадра: ${{ shoulder: "плечо", hip: "бедро", knee: "колено", ankle: "щиколотка", toe: "стопа" }[name]}. Отодвинь камеру`;
    if (p.visibility < 0.5) return `Плохо вижу ${names[name]}. Проверь свет и что эта нога ближе к камере`;
  }
  return null;
}

// Считает повторы: насколько угол ушёл от спокойного положения. Ушёл дальше upper и вернулся ближе lower = повтор.
export class RepCounter {
  constructor({ upper = 18, lower = 9, minSeconds = 0.5 } = {}) {
    Object.assign(this, { upper, lower, minSeconds });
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
      if (time - this.calm[0][0] >= 0.95 && Math.max(...values) - Math.min(...values) < 6) {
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
