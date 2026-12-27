// Переписывает css/app.css для старых браузеров телевизоров (Chrome 57 и новее). Правило за правилом, без вложенности.
// Чего старый браузер не знает: :is() и inset (до 88), min() и clamp() (до 79), отступы gap между flex-элементами (до 84), translate и scale (до 104), rgb(1 2 3 / .5) (до 65).
const split = (text, mark = ",") => {                                     // делит по запятой, но не внутри скобок
  const parts = [""]; let depth = 0;
  for (const c of text) { if (c === "(") depth += 1; if (c === ")") depth -= 1; if (c === mark && !depth) parts.push(""); else parts[parts.length - 1] += c; }
  return parts.map((p) => p.trim()).filter(Boolean);
};
const inside = (text, open) => { let depth = 0; for (let i = open; i < text.length; i += 1) { if (text[i] === "(") depth += 1; if (text[i] === ")" && !(depth -= 1)) return i; } return text.length; };

// «a :is(b, c) d» это два селектора: «a b d» и «a c d»
export function openIs(selector) {
  const at = selector.indexOf(":is(");
  if (at < 0) return [selector];
  const end = inside(selector, at + 3);
  return split(selector.slice(at + 4, end)).flatMap((one) => openIs(selector.slice(0, at) + one + selector.slice(end + 1)));
}
// Из min(100%, 27rem) и clamp(13px, 1.1vw, 44px) берём одно подходящее значение
export function plain(value) {
  const found = value.match(/\b(min|max|clamp)\(/);
  if (!found) return value;
  const open = found.index + found[0].length - 1, end = inside(value, open), args = split(value.slice(open + 1, end)), one = found[1] === "clamp" ? args[1] : args.find((a) => !/^[\d.]+(%|px)$/.test(a)) || args[0];
  return plain(value.slice(0, found.index) + one + value.slice(end + 1));
}
const box = (value, [top, right, bottom, left]) => { const [a, b = a, c = a, d = b] = split(value, " "); return [[top, a], [right, b], [bottom, c], [left, d]]; };

function declaration([name, value]) {
  value = value.replace(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/g, "rgba($1, $2, $3, $4)").replace(/((?:currentColor|transparent|var\([^)]*\)|#[0-9a-f]+)) ([\d.]+(?:%|rem)?) ([\d.]+(?:%|rem)?)(?=[,)])/g, "$1 $2, $1 $3");
  if (name === "inset") return box(value, ["top", "right", "bottom", "left"]);
  if (name === "padding-inline") return [["padding-left", value], ["padding-right", value]];
  if (name === "border-block") return [["border-top", value], ["border-bottom", value]];
  if (name === "translate") return [["transform", `translate(${split(value, " ").join(", ")})`]];
  if (name === "scale") return [["transform", `scale(${split(value, " ").join(", ")})`]];
  if (name === "rotate") return [["transform", `rotate(${value})`]];
  if (name === "appearance") return [["-webkit-appearance", value], [name, value]];
  if (name === "transition") return [[name, value.replace(/\b(translate|scale|rotate) /g, "transform ")]];
  if (name === "gap") return [["grid-gap", value], [name, value]];
  if (/\b(min|max|clamp)\(/.test(value)) return [[name, plain(value)], [name, value]];
  return [[name, value]];
}

export function oldCss(css) {
  const flex = new Map();                                                  // селектор -> направление
  const made = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/([^{};]+)\{([^{}]*)\}/g, (rule, head, body) => {
    const selector = head.trim();
    if (selector.startsWith("@") || /^(from|to|[\d.]+%)/.test(selector)) return `${selector} { ${split(body, ";").map((d) => declaration([d.slice(0, d.indexOf(":")).trim(), d.slice(d.indexOf(":") + 1).trim()]).map((p) => p.join(": ")).join("; ")).join("; ")} }`;
    const list = split(selector).flatMap(openIs), pairs = split(body, ";").map((d) => [d.slice(0, d.indexOf(":")).trim(), d.slice(d.indexOf(":") + 1).trim()]), own = Object.fromEntries(pairs);
    if (own.display === "grid" && own["place-items"] === "center" && !own.gap) pairs.push(["display", "flex"], ["align-items", "center"], ["justify-content", "center"]);   // кнопку со значком старый браузер сеткой не раскладывает (до 83)
    let out = `${list.join(", ")} { ${pairs.flatMap(declaration).map((p) => p.join(": ")).join("; ")} }`;
    // Отступы между flex-элементами. .noGap ставит js/old.js, если браузер их не умеет. У кнопки после значка идёт просто текст, у него отступа не бывает, поэтому отступ у значка
    for (const s of list) {
      if (own.display) { if (own.display.endsWith("flex")) flex.set(s, "row"); else flex.delete(s); }
      if (own["flex-direction"] && flex.has(s)) flex.set(s, own["flex-direction"]);
      if (!own.gap || !flex.has(s)) continue;
      const [rows, columns = rows] = split(own.gap, " "), way = flex.get(s), icons = /(button(:not\(.link\))?|\.primary|\.line|\.danger|\.back|\.brand|\.thisWeek)$/.test(s);
      out += icons ? ` .noGap ${s} > :first-child { margin-right: ${columns}; }` : ` .noGap ${s} > :not([hidden]) ~ * { margin-${way.startsWith("column") ? "top" : way === "row-reverse" ? "right" : "left"}: ${way.startsWith("column") ? rows : columns}; }${s.endsWith("#checks li") ? ` .noGap ${s}::before { margin-right: ${columns}; }` : ""}`;
    }
    return out;
  });
  return `${made} .noGap button[aria-label] > :only-child { margin-right: 0 !important; }`;                  // в кнопке один значок без текста
}

// Старый браузер неверно считает ширину букв в шрифте с плавной толщиной, и буквы наезжают друг на друга.
// Поэтому Golos Text для него лежит тремя обычными файлами, по одному на толщину (site/fonts/static).
const WEIGHTS = [500, 600, 800];
export function fixedFonts(css) {
  return css.replace(/@font-face \{ font-family: "Golos Text"; font-weight: 400 900;.*?\}\n?/gs, (face) => WEIGHTS.map((weight) => face
    .replace("400 900", weight).replace(/fonts\/(golos-\w+)\.woff2/, `fonts/static/$1-${weight}.woff2`)).join(""));
}
