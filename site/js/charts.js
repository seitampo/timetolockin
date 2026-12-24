// Графики прогресса. Рисуются в SVG без библиотек, чтобы всё работало без интернета.
import { Dates } from "./storage.js";

const SVG = "http://www.w3.org/2000/svg";
export function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

// series: [{ name, color, dash, points: [{ day, value }] }], unit: "°" или "".
// Одна ось и один смысл на график. Подсказка показывает все линии для ближайшего дня.
export function lineChart({ series, unit = "", min, max, steps, label }) {
  const W = 440, H = 230, left = 46, right = 16, top = 16, bottom = 32;
  const days = [...new Set(series.flatMap((s) => s.points.map((p) => p.day)))].sort(), first = days[0], span = Math.max(1, Dates.between(first, days[days.length - 1]));
  const x = (day) => days.length === 1 ? (left + W - right) / 2 : left + (Dates.between(first, day) / span) * (W - left - right);
  const y = (value) => top + (1 - (value - min) / (max - min)) * (H - top - bottom);
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label, class: "chart" });

  for (let i = 0; i <= steps; i += 1) {
    const value = min + ((max - min) * i) / steps;
    root.append(svg("line", { x1: left, x2: W - right, y1: y(value), y2: y(value), class: "grid" }), svg("text", { x: left - 8, y: y(value) + 4, "text-anchor": "end" }, `${Math.round(value)}${unit}`));
  }
  const marks = days.length < 3 ? days : [days[0], days[Math.floor((days.length - 1) / 2)], days[days.length - 1]];
  for (const day of new Set(marks)) root.append(svg("text", { x: x(day), y: H - 8, "text-anchor": days.length === 1 ? "middle" : day === days[0] ? "start" : day === days[days.length - 1] ? "end" : "middle" }, Dates.text(day, { day: "numeric", month: "short" })));

  for (const { color, dash, points } of series) {
    if (points.length > 1) root.append(svg("polyline", { points: points.map((p) => `${x(p.day)},${y(p.value)}`).join(" "), fill: "none", stroke: color, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round", ...(dash ? { "stroke-dasharray": "6 5" } : {}) }));
    const last = points[points.length - 1];
    root.append(svg("circle", { cx: x(last.day), cy: y(last.value), r: 5, fill: color, class: "ring" }));
  }
  const cursor = svg("line", { y1: top, y2: H - bottom, class: "cursor", visibility: "hidden" }), dots = svg("g");
  root.append(cursor, dots);

  const box = document.createElement("div"), tip = document.createElement("div");
  box.className = "chartBox"; tip.className = "tip"; tip.hidden = true; box.append(root, tip);
  let shown = days.length - 1;
  const show = (index) => {
    shown = Math.max(0, Math.min(days.length - 1, index)); const day = days[shown], at = x(day);
    cursor.setAttribute("x1", at); cursor.setAttribute("x2", at); cursor.setAttribute("visibility", "visible");
    tip.replaceChildren(Object.assign(document.createElement("div"), { textContent: Dates.text(day) })); dots.replaceChildren();
    for (const { name, color, points } of series) {
      const point = points.find((p) => p.day === day); if (!point) continue;
      dots.append(svg("circle", { cx: at, cy: y(point.value), r: 5, fill: color, class: "ring" }));
      const row = document.createElement("div"), key = document.createElement("i"), value = document.createElement("b");
      key.style.background = color; value.textContent = `${point.value}${unit}`; row.append(key, value, ` ${name}`); tip.append(row);
    }
    tip.hidden = false; tip.style.left = `${(at / W) * 100}%`; tip.classList.toggle("flip", at > W * 0.6);
  };
  const hide = () => { tip.hidden = true; cursor.setAttribute("visibility", "hidden"); dots.replaceChildren(); };
  root.addEventListener("pointermove", (e) => {
    const r = root.getBoundingClientRect(), at = ((e.clientX - r.left) / r.width) * W;
    show(days.reduce((best, day, i) => (Math.abs(x(day) - at) < Math.abs(x(days[best]) - at) ? i : best), 0));
  });
  root.addEventListener("pointerleave", hide);
  root.setAttribute("tabindex", "0"); root.addEventListener("focus", () => show(shown)); root.addEventListener("blur", hide);
  root.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(shown - 1); if (e.key === "ArrowRight") show(shown + 1); });
  return box;
}

export function legend(series) {
  const row = document.createElement("div"); row.className = "legend";
  for (const { name, color, dash } of series) { const item = document.createElement("span"), key = document.createElement("i"); key.style.borderTop = `3px ${dash ? "dashed" : "solid"} ${color}`; item.append(key, name); row.append(item); }
  return row;
}
