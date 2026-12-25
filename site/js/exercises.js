// Упражнения: что измеряем, как встать, какие ошибки ловим и что при этом говорим.
//
// area, body         раздел приложения и что должна видеть камера (bodies.js)
// measure(a, part)   главное число упражнения. От него зависят повторы и игра. unit: в чём оно измеряется
// ready(a)           человек принял исходное положение. pose: как это написать в списке
// enough             необязательно: значение, при котором движение точно сделано, строже личной цели не требуем
// astray(a, part)    необязательно: человек начал движение, которого не видно по главному числу
// minRange, cap      самое маленькое движение, которое считаем, и самая высокая цель, которую ставим
// errors             ошибки. test(a, rest, top, part) сравнивает углы сейчас, в исходном положении и в пробном повторе.
//                    Повтор с ошибкой не засчитывается. soft: по правилу только совет, повтор засчитывается
//                    unsure: камера видит эту ошибку плохо, поэтому всегда только совет, даже если уверена модель
//                    Если test нет, эту ошибку замечает только наша модель после повтора
//                    parts: какие точки подсветить на картинке с камеры
// causes             как ответы нашей модели называются среди ошибок
// detect             настройки тренера, которые для этого упражнения другие, чем в config.js
// Пределы для ноги: открытый проект CoRehab (limits.json), ослаблены из-за дрожания точек. Голень в приседе: 33 градуса
// из нашего блокнота rules_vs_model.ipynb (данные REHAB24-6). Касание пальцев и кулак подобраны
// по точкам с открытых фотографий рук (HaGRID и ещё три набора), пределы для руки поставили сами. Врач эти числа не проверял.
import { FINGERS } from "./geometry.js";
import { words } from "./i18n.js";

// Плечо само немного идёт вверх вместе с рукой. Сколько именно, видно по пробному повтору, лишнее считаем ошибкой
const extraShrug = (a, rest, top) => a.shrug - rest.shrug - (top.shrug - rest.shrug) * ((a.arm - rest.arm) / Math.max(1, top.arm - rest.arm));
const otherTouch = (a, part) => nearest(a, part) < 45 && a[`to_${FINGERS[part]}`] > 55;      // большой палец встретился не с тем пальцем
const nearest = (a, skip) => Math.min(...FINGERS.filter((f) => f !== FINGERS[skip]).map((f) => a[`to_${f}`]));

export const EXERCISES = words({
  seated: {
    id: "seated", area: "knee", body: "leg", name: "Разгибание сидя", unit: "°",
    lying: false, oneSide: true, minRange: 25, cap: 200,
    measure: (a) => 180 - a.knee,
    ready: (a) => a.knee > 40 && Math.abs(a.thigh) < 40 && Math.abs(a.trunk) < 35, pose: "Сидишь, колено согнуто",
    place: "Сядь на стул боком к камере", placeMore: "Стопа на полу, колено согнуто. Рабочая нога ближе к камере.",
    up: "Выпрями ногу", hold: "Держи", back: "Опусти ногу", down: "Плавно опусти",
    trial: "Плавно выпрями ногу, как удобно, и замри", story: "Поднимаешь ногу, и птица набирает высоту",
    short: "Чуть выше", fast: "Поднимай плавнее", drop: "Опускай медленнее",
    errors: {
      lean_back: { say: "Не отклоняй спину", name: "отклонил спину", parts: ["shoulder", "hip"], test: (a, rest) => rest.trunk - a.trunk > 12 },
      hip_lift: { say: "Прижми бедро к стулу", name: "оторвал бедро", parts: ["hip", "knee"], test: (a, rest) => a.thigh - rest.thigh > 14 },
    },
  },
  raise: {
    id: "raise", area: "knee", body: "leg", name: "Подъём прямой ноги", unit: "°",
    lying: true, oneSide: true, minRange: 15, cap: 45,
    measure: (a) => a.leg,
    ready: (a) => Math.abs(a.trunk) > 60 && a.leg < 20 && a.knee < 35, pose: "Лежишь, нога вытянута",
    place: "Ляг на спину боком к камере", placeMore: "Дальнюю ногу согни, ближнюю вытяни. Камеру поставь низко.",
    up: "Подними прямую ногу", hold: "Держи", back: "Опусти ногу", down: "Плавно опусти",
    trial: "Подними прямую ногу до колена другой ноги и замри", story: "Поднимаешь ногу, и мост пропускает корабль",
    short: "Чуть выше", fast: "Поднимай плавнее", drop: "Опускай медленнее",
    errors: {
      knee_bend: { say: "Выпрями колено", name: "согнул колено", parts: ["hip", "knee", "ankle"], test: (a, rest) => a.knee > 22 && a.knee - rest.knee > 14 },
      too_high: { soft: true, say: "Так высоко не нужно", name: "поднял слишком высоко", parts: ["hip", "knee", "ankle"], test: (a) => a.leg > 68 },
    },
  },
  squat: {
    id: "squat", area: "knee", body: "leg", name: "Приседание", unit: "°",
    lying: false, oneSide: false, minRange: 25, cap: 75,
    measure: (a) => a.knee,
    ready: (a) => a.knee < 32 && Math.abs(a.trunk) < 30 && a.thigh < -45, pose: "Стоишь прямо",
    place: "Встань боком к камере", placeMore: "Стопы на ширине плеч. Рядом стул или стена, чтобы держаться.",
    up: "Присядь", hold: "Задержись", back: "Встань прямо", down: "Плавно встань",
    trial: "Присядь неглубоко, как удобно, и замри", story: "Приседаешь, и лягушка готовится к прыжку",
    short: "Чуть ниже", fast: "Приседай плавнее", drop: "Вставай плавнее",
    errors: {
      lean_forward: { say: "Спину держи ровнее", name: "наклонился вперёд", parts: ["shoulder", "hip"], test: (a) => a.trunk > 55 },
      heels_up: { say: "Пятки на полу", name: "оторвал пятки", parts: ["heel", "toe"], test: (a, rest) => a.foot - rest.foot > 18 },
      knee_forward: { soft: true, say: "Отведи таз чуть назад", name: "колено ушло вперёд", parts: ["knee", "ankle"], test: (a, rest) => a.shin - rest.shin > 33 },
      too_deep: { soft: true, say: "Так глубоко не нужно", parts: ["hip", "knee", "ankle"], test: (a) => a.knee > 110 },
    },
    causes: { trunk: "lean_forward", shin: "knee_forward" },
  },

  arm_side: {
    id: "arm_side", area: "shoulder", body: "armFront", name: "Рука в сторону", unit: "°",
    oneSide: true, minRange: 25, cap: 90,
    measure: (a) => a.arm,
    ready: (a) => a.arm < 30 && a.elbow < 50 && Math.abs(a.trunk) < 15, pose: "Стоишь прямо, рука опущена",
    place: "Встань лицом к камере", placeMore: "Руки опущены. В кадре видны голова, руки и таз, сбоку есть место для руки.",
    up: "Подними прямую руку в сторону", hold: "Держи", back: "Опусти руку", down: "Плавно опусти",
    trial: "Плавно подними руку в сторону, как удобно, не выше плеча, и замри", story: "Поднимаешь руку, и яхта ставит парус",
    short: "Чуть выше", fast: "Поднимай плавнее", drop: "Опускай медленнее",
    errors: {
      lean_away: { say: "Не наклоняй корпус", name: "наклонил корпус", parts: ["shoulder", "hip", "other_shoulder", "other_hip"], test: (a, rest) => Math.abs(a.trunk - rest.trunk) > 11 },
      elbow_bend: { say: "Выпрями локоть", name: "согнул локоть", parts: ["shoulder", "elbow", "wrist"], test: (a, rest) => a.elbow > 40 && a.elbow - rest.elbow > 20 },
      shrug: { soft: true, unsure: true, say: "Опусти плечо от уха", name: "поднял плечо к уху", parts: ["shoulder", "other_shoulder"], test: (a, rest, top) => extraShrug(a, rest, top) > 8 },
      too_high: { soft: true, say: "Выше плеча не нужно", name: "поднял выше плеча", parts: ["shoulder", "elbow"], test: (a) => a.arm > 115 },
      head_tilt: { say: "Держи голову ровно", name: "наклонил голову", parts: ["shoulder", "other_shoulder"] },
      reach: { say: "Веди руку в сторону, не вперёд", name: "увёл руку вперёд", parts: ["shoulder", "elbow", "wrist"] },
    },
    causes: { trunk: "lean_away", elbow: "elbow_bend", shrug: "shrug", head: "head_tilt", reach: "reach" },
  },
  arm_back: {
    id: "arm_back", area: "shoulder", body: "armSide", name: "Рука назад", unit: "°",
    oneSide: true, minRange: 15, cap: 50,
    measure: (a) => a.arm,
    ready: (a) => Math.abs(a.arm) < 25 && a.elbow < 50 && Math.abs(a.trunk) < 20, pose: "Стоишь прямо, рука опущена",
    place: "Встань боком к камере", placeMore: "Рабочая рука ближе к камере и опущена. В кадре видны голова и таз.",
    up: "Отведи прямую руку назад", hold: "Держи", back: "Верни руку", down: "Плавно верни",
    trial: "Плавно отведи руку назад, как удобно, и замри", story: "Отводишь руку назад, и лук натягивается",
    short: "Чуть дальше назад", fast: "Отводи плавнее", drop: "Возвращай медленнее",
    errors: {
      lean_forward: { say: "Не наклоняйся вперёд", name: "наклонился вперёд", parts: ["shoulder", "hip"], test: (a, rest) => a.trunk - rest.trunk > 12 },
      elbow_bend: { say: "Выпрями локоть", name: "согнул локоть", parts: ["shoulder", "elbow", "wrist"], test: (a, rest) => a.elbow > 40 && a.elbow - rest.elbow > 20 },
      shrug: { unsure: true, say: "Опусти плечо от уха", name: "поднял плечо к уху", parts: ["shoulder", "ear"] },
      reach: { say: "Веди руку назад, не вбок", name: "увёл руку вбок", parts: ["shoulder", "elbow", "wrist"] },
      turn: { say: "Не поворачивай корпус", name: "повернул корпус", parts: ["shoulder", "hip"] },
    },
    causes: { trunk: "lean_forward", elbow: "elbow_bend", shrug: "shrug", reach: "reach", width: "turn" },
  },

  fist: {
    id: "fist", area: "hand", body: "hand", name: "Кулак", unit: "°",
    oneSide: true, minRange: 70, cap: 230,
    measure: (a) => a.fist,
    ready: (a) => a.fist < 65, pose: "Ладонь раскрыта",
    place: "Покажи камере раскрытую ладонь", placeMore: "Пальцы вверх, до камеры примерно полметра. Локоть можно поставить на стол.",
    up: "Сожми кулак", hold: "Держи", back: "Раскрой ладонь", down: "Раскрой ладонь",
    trial: "Сожми кулак, как удобно, и замри", story: "Сжимаешь кулак, и из лимона течёт сок",
    short: "Сожми чуть сильнее", fast: "Сжимай плавнее", drop: "Раскрывай плавнее",
    // Между повторами ладонь должна раскрыться. На 120 видео (doi 10.17632/49h9dcwx5v.1) с пределом 35° тренер поймал 42 из 58 неполных раскрытий и ни одного из 60 полных.
    // Кто не может раскрыть её и в начале, сравнивается с собой: прибавка 10° выбрана на глаз
    opened: (a, first) => a.fist <= Math.max(35, first.fist + 10),
    errors: {
      half_open: { soft: true, say: "Раскрывай ладонь до конца", name: "не раскрыл ладонь до конца" },          // без test: её ищет _checkOpen в coach.js
      finger_out: { say: "Согни все пальцы", name: "не согнул один палец", parts: [6, 7, 8, 10, 11, 12, 14, 15, 16, 18, 19, 20], test: (a, rest, top) => a.fist > top.fist * 0.55 && a.lag - top.lag > 55 },
      wrist_tilt: { say: "Держи кисть ровно", name: "наклонил кисть", parts: [0, 5, 9, 13, 17], test: (a, rest) => Math.abs(a.tilt - rest.tilt) > 32 },
    },
    detect: { stillSpread: 25, fastSeconds: 0.2, dropSeconds: 0.12 },
  },
  // Один повтор это касание одного пальца. Пальцы идут по кругу: parts говорит, чья сейчас очередь
  pinch: {
    id: "pinch", area: "hand", body: "hand", name: "Касания пальцев", unit: "%",
    oneSide: true, minRange: 30, cap: 200, enough: 55,                       // кончики ближе 45% длины ладони: это касание (подобрано по фото 2500 касаний)
    parts: [{ up: "Большой палец к указательному" }, { up: "Большой палец к среднему" }, { up: "Большой палец к безымянному" }, { up: "Большой палец к мизинцу" }],
    measure: (a, part) => 100 - a[`to_${FINGERS[part]}`],                    // 100 значит, что кончики пальцев сошлись
    astray: otherTouch,                                                      // двигается, но не туда: главное число этого не показывает
    ready: (a) => a.fist < 90 && a.to_index > 50, pose: "Ладонь раскрыта",
    place: "Покажи камере раскрытую ладонь", placeMore: "Пальцы вверх, до камеры примерно полметра. Локоть можно поставить на стол.",
    up: "Коснись пальцем", hold: "Держи", back: "Раскрой ладонь", down: "Раскрой ладонь",
    trial: "Коснись большим пальцем кончика указательного и замри", story: "Касаешься пальца, и птенец поёт свою ноту",
    short: "Сведи кончики ближе", fast: "Двигай пальцами плавнее", drop: "Раскрывай плавнее",
    errors: {
      other_finger: { say: "Это другой палец", name: "коснулся не того пальца", parts: [3, 4], test: (a, rest, top, part) => otherTouch(a, part) },
      whole_fist: { say: "Сгибай один палец, а не весь кулак", name: "сжал кулак вместо касания", parts: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], test: (a) => a.fist > 130 },
      wrist_tilt: { say: "Держи кисть ровно", name: "наклонил кисть", parts: [0, 5, 9, 13, 17], test: (a, rest) => Math.abs(a.tilt - rest.tilt) > 32 },
    },
    detect: { stillSpread: 14, start: 0.4, fastSeconds: 0.12, dropSeconds: 0.08 },
  },
});

// Разделы приложения. side: какое поле человека хранит его рабочую сторону, нога и рука могут быть разными
export const AREAS = words({
  knee: {
    name: "Колено", order: ["seated", "raise", "squat"], side: "leg", sides: { left: "левая нога", right: "правая нога", both: "обе ноги" },
    train: "Какую ногу тренируем", options: [["left", "Левая"], ["right", "Правая"], ["both", "Обе"]],
    now: "Как колено сейчас?", after: "Как колено теперь?", tired: "пусть колено отдохнёт", later: "Колену тоже нужно время. Возвращайся завтра.",
    doctor: "Если боль не проходит несколько дней, колено опухло или на ногу трудно наступить, покажи его врачу.", show: "покажи колено врачу",
    skip: "squat", light: "половина повторов и без приседаний", heavy: "Приседания сегодня лучше пропустить: колену уже больно.",
  },
  shoulder: {
    name: "Плечо", order: ["arm_side", "arm_back"], side: "arm", sides: { left: "левая рука", right: "правая рука", both: "обе руки" },
    train: "Какую руку тренируем", options: [["left", "Левая"], ["right", "Правая"], ["both", "Обе"]],
    now: "Как плечо сейчас?", after: "Как плечо теперь?", tired: "пусть плечо отдохнёт", later: "Плечу тоже нужно время. Возвращайся завтра.",
    doctor: "Если боль не проходит несколько дней, плечо опухло или руку трудно поднять, покажи его врачу.", show: "покажи плечо врачу",
    light: "половина повторов", isNew: true,
  },
  hand: {
    name: "Пальцы", order: ["fist", "pinch"], side: "arm", sides: { left: "левая рука|кисть", right: "правая рука|кисть", both: "обе руки|кисть" },
    train: "Какую руку тренируем|кисть", options: [["left", "Левая"], ["right", "Правая"], ["both", "Обе"]],
    now: "Как кисть сейчас?", after: "Как кисть теперь?", tired: "пусть кисть отдохнёт", later: "Пальцам тоже нужно время. Возвращайся завтра.",
    doctor: "Если боль не проходит несколько дней, кисть опухла или палец не сгибается, покажи её врачу.", show: "покажи кисть врачу",
    light: "половина повторов", isNew: true,
  },
});
export const ORDER = Object.values(AREAS).flatMap((area) => area.order);
export const areaOf = (exercise) => AREAS[EXERCISES[exercise].area];
export const sideName = (exercise, side) => areaOf(exercise).sides[side];

// Что делать сейчас: в касаниях это зависит от того, чья очередь
export const upText = (exercise, part) => (exercise.parts ? exercise.parts[part].up : exercise.up);

// Ошибки, которые видны только после повтора, одинаковы для всех упражнений
const TEMPO_NAMES = words({ fast: "слишком быстро начал", drop: "слишком быстро вернулся" });
export function errorName(exercise, key) { return TEMPO_NAMES[key] || (EXERCISES[exercise].errors[key] || {}).name || key; }
