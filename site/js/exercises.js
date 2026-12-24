// Три упражнения: что измеряем, как сесть, какие ошибки ловим и что при этом говорим.
//
// measure(angles)   главный угол упражнения. От него зависят повторы и игра
// ready(angles)     человек принял исходное положение
// minRange, cap     самое маленькое движение, которое считаем (градусы), и самая высокая цель, которую ставим
// errors            ошибки. test(a, rest) сравнивает углы сейчас и в исходном положении.
//                   Повтор с ошибкой не засчитывается. soft: только совет, повтор засчитывается
//                   parts: какие суставы подсветить на картинке с камеры
// Пределы: открытый проект CoRehab (limits.json), ослаблены из-за дрожания точек. Голень в приседе: 33 градуса
// из нашего блокнота rules_vs_model.ipynb (данные REHAB24-6). Врач эти числа не проверял.

export const EXERCISES = {
  seated: {
    id: "seated", name: "Разгибание сидя", short: "Сидя", game: "Полёт", unit: "Разгибание колена",
    lying: false, oneLeg: true, minRange: 25, cap: 200,
    measure: (a) => 180 - a.knee,
    ready: (a) => a.knee > 40 && Math.abs(a.thigh) < 40 && Math.abs(a.trunk) < 35,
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
    id: "raise", name: "Подъём прямой ноги", short: "Лёжа", game: "Мост", unit: "Высота подъёма ноги",
    lying: true, oneLeg: true, minRange: 15, cap: 45,
    measure: (a) => a.leg,
    ready: (a) => Math.abs(a.trunk) > 60 && a.leg < 20 && a.knee < 35,
    place: "Ляг на спину боком к камере", placeMore: "Дальнюю ногу согни, ближнюю вытяни. Камеру поставь низко.",
    up: "Подними прямую ногу", hold: "Держи", back: "Опусти ногу", down: "Плавно опусти",
    trial: "Подними прямую ногу до колена другой ноги и замри", story: "Поднимаешь ногу, и мост пропускает корабль",
    short: "Чуть выше", fast: "Поднимай плавнее", drop: "Опускай медленнее",
    errors: {
      knee_bend: { say: "Выпрями колено", name: "согнул колено", parts: ["hip", "knee", "ankle"], test: (a, rest) => a.knee > 22 && a.knee - rest.knee > 14 },
      too_high: { soft: true, say: "Так высоко не нужно", name: "поднял слишком высоко", parts: ["hip", "ankle"], test: (a) => a.leg > 68 },
    },
  },
  squat: {
    id: "squat", name: "Приседание", short: "Стоя", game: "Прыжок", unit: "Глубина приседа",
    lying: false, oneLeg: false, minRange: 25, cap: 75,
    measure: (a) => a.knee,
    ready: (a) => a.knee < 32 && Math.abs(a.trunk) < 30 && a.thigh < -45,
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
    causes: { trunk: "lean_forward", shin: "knee_forward" },        // как ответы нашей модели называются среди ошибок
  },
};
export const ORDER = ["seated", "raise", "squat"];

// Ошибки, которые видны только после повтора, одинаковы для всех упражнений
const TEMPO_NAMES = { fast: "слишком быстро начал", drop: "слишком быстро вернулся" };
export function errorName(exercise, key) { return TEMPO_NAMES[key] || (EXERCISES[exercise].errors[key] || {}).name || key; }
