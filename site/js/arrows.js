// Пульт телевизора: стрелка переводит рамку на ближайшую кнопку в эту сторону, ОК нажимает её сам браузер. Если телевизор ведёт стрелками курсор, это ему не мешает
const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const middle = (node) => { const { left, top, width, height } = node.getBoundingClientRect(); return [left + width / 2, top + height / 2, width]; };

// Из точек выбирает ближайшую в нужную сторону. Вбок считаем дороже, чтобы рамка не прыгала по диагонали. Возвращает номер или -1
export function nearest([x, y], points, [dx, dy]) {
  let best = -1, least = Infinity;
  points.forEach(([px, py], i) => {
    const ahead = (px - x) * dx + (py - y) * dy, aside = Math.abs((px - x) * dy) + Math.abs((py - y) * dx);
    if (ahead > 4 && ahead + aside * 2.5 < least) { least = ahead + aside * 2.5; best = i; }
  });
  return best;
}

export function useArrows() {
  addEventListener("keydown", (e) => {
    const way = WAYS[e.key]; if (!way || e.defaultPrevented || e.target.tagName === "INPUT" && e.target.type !== "checkbox") return;
    const all = [...document.querySelectorAll("button, input, summary, a")].filter((node) => !node.disabled && node.offsetParent !== null), now = document.activeElement;
    if (!all.length) return;
    const at = all.includes(now) ? nearest(middle(now), all.map(middle), way) : all.indexOf(document.querySelector("#page .primary") ?? all.find((node) => node.closest("#page")));
    if (at < 0) return;
    e.preventDefault(); all[at].focus(); all[at].scrollIntoView({ block: "nearest", inline: "nearest" });
  });
}
