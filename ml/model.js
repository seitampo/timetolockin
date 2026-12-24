// Наша обученная модель. Считает то же самое, что ml/features.py и ml/model.py, только в браузере.
// Файл site/js/knee-model.js собирает ml/export.py, руками его не меняем. Объяснение идеи: ml/README.md.
//
//   const judge = KneeModel.start("squat");             // один раз в начале упражнения, null если модели нет
//   judge.look({ points, face, rest })                  // после каждого повтора
//   -> { ready: false }                                 // первый повтор: образец, с ним сравниваем остальные
//   -> { ready: true, score, wrong, sure, cause }       // wrong: похоже на ошибку, дать совет. sure: уверена, можно не засчитать повтор
//                                                        cause: что повлияло сильнее. Приседание: "trunk", "shin". Плечо: "trunk", "elbow",
//                                                        "shrug" плечо к уху, "head", "reach" рука ушла вперёд или вбок, "width" поворот корпуса
//
// points: суставы кадр за кадром { shoulder, hip, knee, ankle }, у каждого x и y в пикселях, y вниз
//         для плеча { shoulder, elbow, wrist, hip, ear, other_shoulder, other_hip, other_ear, nose }, other_ это нерабочая сторона
// face: 1 смотрит вправо, -1 влево. Для "arm_side": 1, если рабочее плечо на картинке правее другого, иначе -1
// rest: главный угол в исходном положении

export const KneeModel = (() => {
  const SET = /*WEIGHTS*/{};
  const DEG = 180 / Math.PI, average = (list) => list.reduce((a, b) => a + b, 0) / list.length;

  function bendAt(a, b, c) {                                                  // 0 это прямая рука или нога
    const u = { x: a.x - b.x, y: a.y - b.y }, v = { x: c.x - b.x, y: c.y - b.y };
    const cos = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) + 1e-9);
    return 180 - Math.acos(Math.max(-1, Math.min(1, cos))) * DEG;
  }

  // Упражнения для плеча. back: один процент длины спины в начале повтора
  const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const spine = (j) => { const a = middle(j.shoulder, j.other_shoulder), b = middle(j.hip, j.other_hip); return Math.hypot(a.x - b.x, a.y - b.y); };
  function armSignals(j, face, back) {
    const slope = (a, b) => Math.atan2((b.x - a.x) * face, a.y - b.y) * DEG;
    const chest = middle(j.shoulder, j.other_shoulder), pelvis = middle(j.hip, j.other_hip);
    const arm = Math.atan2((j.elbow.x - j.shoulder.x) * face, j.elbow.y - j.shoulder.y) * DEG;
    return { arm, arm_behind: -arm, trunk: slope(pelvis, chest), elbow: bendAt(j.shoulder, j.elbow, j.wrist),
             shrug: (j.shoulder.y - j.ear.y) / back, head: slope(chest, j.nose),
             reach: Math.hypot(j.wrist.x - j.shoulder.x, j.wrist.y - j.shoulder.y) / back,
             width: Math.abs(j.shoulder.x - j.other_shoulder.x) / back };
  }

  function bodyAngles(j, face, back) {
    if (j.other_shoulder) return armSignals(j, face, back);
    const v = (a, b) => ({ x: (b.x - a.x) * face, y: a.y - b.y });           // отрезок a-b: x вперёд, y вверх
    const slope = (p) => Math.atan2(p.x, p.y) * DEG, level = (p) => Math.atan2(p.y, p.x) * DEG;
    const bend = bendAt(j.hip, j.knee, j.ankle);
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
    const back = points[0].other_shoulder ? points.slice(0, 3).map(spine).sort((a, b) => a - b)[1] / 100 : 1;
    const angles = points.map((joints) => bodyAngles(joints, face, back)), main = angles.map((a) => a[model.main]);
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
