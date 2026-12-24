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
  const SET = {"levels": [0.4, 0.5, 0.6, 0.7, 0.8], "parts": ["bottom", "there", "back"], "first": 3, "exercises": {"squat": {"other": ["trunk", "shin"], "main": "knee", "usual": [[2.693094, 36.338243, 1.297161, -10.063572], [-5.297841, 57.837081, -34.476884, 8.729799]], "weights": [0.035935, 0.033914, 0.0342, 0.041905, 0.051825, 0.067637], "bias": -0.689937, "limit": -0.205, "sure": 0.8473, "people": 36, "reps": 594}, "arm_side": {"other": ["trunk", "elbow", "shrug", "head", "reach", "width"], "main": "arm", "usual": [[-1.543653, -1.835762, 2.284788, -0.858468], [0.564792, 39.328167, -43.289732, 15.325053], [36.322897, 32.26095, -49.080967, 16.974944], [5.625635, -9.585173, 1.7446, 2.421152], [93.833436, 33.669687, -43.59632, 17.929269], [60.097752, 25.720153, -24.826836, 6.764253]], "weights": [0.006435, 0.028781, -0.42731, 0.041026, 0.098417, 0.062893, 0.08222, -0.609873, 0.300916, 0.21742, -0.081336, 0.058927, 0.202292, -0.190632, -0.121755, -0.307576, -0.211983, 0.606099], "bias": -1.956867, "limit": 0.0191, "sure": 0.8473, "people": 5, "reps": 501}, "arm_back": {"other": ["trunk", "elbow", "shrug", "head", "reach", "width"], "main": "arm_behind", "usual": [[-3.310622, 6.81396, -14.549122, 14.045064], [15.348799, -26.644129, 58.114016, -62.005438], [42.285726, -31.959613, 100.616833, -118.13387], [39.369436, -1.372195, -8.379881, 37.203394], [91.94855, 59.93417, -177.139051, 149.13088], [16.186283, -35.087245, 77.429491, -42.316909]], "weights": [0.050151, 0.195002, 0.094142, 0.03212, 0.037309, 0.038404, 0.170158, -0.263505, -0.4229, 0.016886, -0.008608, 0.058563, 0.044392, -0.151423, -0.041815, 0.173764, 0.085966, -0.106361], "bias": -1.971131, "limit": -0.1417, "sure": 0.8473, "people": 5, "reps": 303}}};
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
