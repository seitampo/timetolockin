// Наша обученная модель. Считает то же самое, что ml/features.py и ml/model.py, только в браузере.
// Файл site/js/knee-model.js собирает ml/export.py, руками его не меняем. Объяснение идеи: ml/README.md.
//
//   const judge = KneeModel.start("squat");             // один раз в начале упражнения, null если модели нет
//   judge.look({ points, face, rest })                  // после каждого повтора
//   -> { ready: false }                                 // первый повтор: образец, с ним сравниваем остальные
//   -> { ready: true, score, wrong, sure, cause }       // wrong: похоже на ошибку, дать совет. sure: уверена, можно не засчитать повтор
//                                                        cause: "trunk" или "shin", какой угол повлиял сильнее
//
// points: суставы кадр за кадром { shoulder, hip, knee, ankle }, у каждого x и y в пикселях, y вниз
// face: 1 смотрит вправо, -1 влево. rest: главный угол в исходном положении

export const KneeModel = (() => {
  const SET = {"levels": [0.4, 0.5, 0.6, 0.7, 0.8], "parts": ["bottom", "there", "back"], "first": 3, "exercises": {"squat": {"other": ["trunk", "shin"], "main": "knee", "usual": [[2.693094, 36.338243, 1.297161, -10.063572], [-5.297841, 57.837081, -34.476884, 8.729799]], "weights": [0.035935, 0.033914, 0.0342, 0.041905, 0.051825, 0.067637], "bias": -0.689937, "limit": -0.205, "sure": 0.8473, "people": 36, "reps": 594}}};
  const DEG = 180 / Math.PI, average = (list) => list.reduce((a, b) => a + b, 0) / list.length;

  function bodyAngles(j, face) {
    const v = (a, b) => ({ x: (b.x - a.x) * face, y: a.y - b.y });           // отрезок a-b: x вперёд, y вверх
    const slope = (p) => Math.atan2(p.x, p.y) * DEG, level = (p) => Math.atan2(p.y, p.x) * DEG;
    const up = v(j.knee, j.hip), low = v(j.knee, j.ankle);
    const cos = (up.x * low.x + up.y * low.y) / (Math.hypot(up.x, up.y) * Math.hypot(low.x, low.y) + 1e-9);
    const bend = 180 - Math.acos(Math.max(-1, Math.min(1, cos))) * DEG;
    return { knee: bend, extend: 180 - bend, trunk: slope(v(j.hip, j.shoulder)), shin: slope(v(j.ankle, j.knee)),
             thigh: level(v(j.hip, j.knee)), leg: level(v(j.hip, j.ankle)) };
  }

  // Дробный номер кадра, где движение проходит уровень: первый раз (туда) или последний (обратно)
  function crossing(progress, level, first) {
    const i = first ? progress.findIndex((p) => p >= level) : progress.findLastIndex((p) => p >= level);
    const j = first ? i - 1 : i + 1;
    return j < 0 || j >= progress.length ? i : i + (j - i) * (progress[i] - level) / (progress[i] - progress[j]);
  }

  // Насколько каждый угол больше обычного для этой глубины: внизу, по пути туда и обратно
  function describe(points, face, rest, model) {
    const angles = points.map((joints) => bodyAngles(joints, face)), main = angles.map((a) => a[model.main]);
    const top = Math.max(...main), progress = main.map((m) => (m - rest) / (top - rest));
    const numbers = [];
    model.other.forEach((name, k) => {
      const c = model.usual[k];
      const extra = angles.map((a, i) => { const x = main[i] / 100; return a[name] - (c[0] + c[1] * x + c[2] * x ** 2 + c[3] * x ** 3); });
      const at = (position) => { const i = Math.floor(position), next = Math.min(i + 1, extra.length - 1); return extra[i] + (extra[next] - extra[i]) * (position - i); };
      numbers.push(average(extra.filter((_, i) => progress[i] >= 0.9)));
      for (const first of [true, false]) numbers.push(average(SET.levels.map((level) => at(crossing(progress, level, first)))));
    });
    return numbers;
  }

  function start(exercise) {
    const model = SET.exercises && SET.exercises[exercise];
    if (!model) return null;
    const own = [];                                                           // первые хорошие повторы человека
    return {
      look({ points, face, rest }) {
        const numbers = describe(points, face, rest, model);
        if (!own.length) { own.push(numbers); return { ready: false }; }
        const push = numbers.map((n, i) => (n - average(own.map((o) => o[i]))) * model.weights[i]);   // вклад каждого числа
        const score = push.reduce((a, b) => a + b, model.bias), wrong = score >= model.limit;
        if (!wrong && own.length < SET.first) own.push(numbers);
        const parts = SET.parts.length, byAngle = model.other.map((_, k) => push.slice(k * parts, (k + 1) * parts).reduce((a, b) => a + b, 0));
        return { ready: true, score, wrong, sure: score >= model.sure, cause: model.other[byAngle.indexOf(Math.max(...byAngle))] };
      },
      forget() { own.length = 0; },                                           // камеру или человека сменили
    };
  }
  return { start, describe, settings: SET };
})();
