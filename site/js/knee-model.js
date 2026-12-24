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
  const SET = {"levels": [0.4, 0.5, 0.6, 0.7, 0.8], "parts": ["bottom", "there", "back"], "first": 3, "exercises": {"squat": {"other": ["trunk", "shin"], "main": "knee", "usual": [[0.44068, 55.602609, -26.727202, 0.993396], [-4.84654, 53.315714, -27.129551, 5.595409]], "weights": [0.033617, 0.024265, 0.037222, 0.051468, 0.068249, 0.083944], "bias": -0.699348, "limit": -0.2217, "sure": 1.0986, "people": 41, "reps": 867}, "arm_side": {"other": ["trunk", "elbow", "shrug", "head", "reach", "width"], "main": "arm", "usual": [[-1.370872, -2.015741, 2.460662, -0.94525], [9.180857, 8.035767, -11.094146, 5.381607], [43.249944, 14.201849, -33.008339, 12.283819], [2.12028, 2.004276, -9.518647, 5.773075], [103.710635, 2.628022, -10.980727, 7.229205], [67.167882, 6.570055, -7.042325, 1.3965]], "weights": [-0.036526, 0.036542, -0.086433, 0.025758, 0.012837, 0.038965, -0.095375, -0.200392, 0.006136, 0.071946, 0.039723, 0.058043, -0.024293, -0.069412, -0.053797, -0.001162, -0.023482, 0.159388], "bias": -0.976744, "limit": -0.1319, "sure": 0.8473, "people": 5, "reps": 501}, "arm_back": {"other": ["trunk", "elbow", "shrug", "head", "reach", "width"], "main": "arm_behind", "usual": [[-3.310622, 6.81396, -14.549122, 14.045064], [15.348799, -26.644129, 58.114016, -62.005438], [42.285726, -31.959613, 100.616833, -118.13387], [39.369436, -1.372195, -8.379881, 37.203394], [91.94855, 59.93417, -177.139051, 149.13088], [16.186283, -35.087245, 77.429491, -42.316909]], "weights": [0.050151, 0.195002, 0.094142, 0.03212, 0.037309, 0.038404, 0.170158, -0.263505, -0.4229, 0.016886, -0.008608, 0.058563, 0.044392, -0.151423, -0.041815, 0.173764, 0.085966, -0.106361], "bias": -1.971131, "limit": -0.1417, "sure": 0.8473, "people": 5, "reps": 303}}};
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
