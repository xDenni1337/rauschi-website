// Kurze Effekte für den ARK-Plan: Funken beim Abhaken, Todes-Einblendung und Boss-Auftritt.
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const COLORS = ["#f5a300", "#f0603a", "#17a673", "#3b82f6"];

// Funken rund um das Kästchen, das gerade angetippt wurde
export function sparks(box) {
  if (calm()) return;
  const r = box.getBoundingClientRect();
  if (!r.width) return;
  const layer = document.createElement("div");
  layer.className = "ark-funken";
  layer.setAttribute("aria-hidden", "true");
  layer.style.left = `${r.left + r.width / 2}px`;
  layer.style.top = `${r.top + r.height / 2}px`;
  document.body.append(layer);
  const all = Array.from({ length: 18 }, (_, i) => {
    const bit = document.createElement("i");
    bit.style.background = COLORS[i % COLORS.length];
    layer.append(bit);
    const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.4;
    const far = 26 + Math.random() * 46;
    const x = Math.cos(angle) * far;
    const y = Math.sin(angle) * far;
    return bit.animate([
      { transform: "translate(0, 0) scale(1.3)", opacity: 1 },
      { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1, offset: 0.55, easing: "ease-in" },
      { transform: `translate(${x * 1.15}px, ${y * 1.15 + 34}px) scale(.2)`, opacity: 0 },
    ], { duration: 620 + Math.random() * 320, easing: "cubic-bezier(.1, .7, .3, 1)", fill: "both" }).finished;
  });
  Promise.allSettled(all).then(() => layer.remove());
}

// Das neu gezeichnete Kästchen springt kurz auf
export function pop(box) {
  if (!box || calm()) return;
  box.animate([
    { transform: "scale(.5)" }, { transform: "scale(1.55) rotate(-8deg)", offset: 0.45 }, { transform: "scale(1)" },
  ], { duration: 420, easing: "ease-out" });
}

export function shake(nodes) {
  if (calm()) return;
  const steps = Array.from({ length: 16 }, (_, i) => {
    const power = 9 * (1 - i / 15);
    return { transform: `translate(${(i % 2 ? 1 : -1) * power}px, ${Math.sin(i * 2.4) * power * 0.7}px)` };
  });
  for (const node of nodes) node.animate(steps, { duration: 1100, easing: "linear" });
}

// Große Einblendungen laufen nacheinander und lassen Klicks durch
const waiting = [];
let showing = false;
const SCENE_MS = { tod: 3600, boss: 4200 };

function next() {
  const scene = waiting.shift();
  showing = Boolean(scene);
  if (!scene) return;
  const { root, kind, title, text, art, start } = scene;
  const make = (tag, cls, content) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (content) node.textContent = content;
    return node;
  };
  const box = make("div", "ark-effekt-box");
  if (art) box.append(art);
  box.append(make("p", "ark-effekt-title", title), make("p", "ark-effekt-text", text));
  root.className = `ark-effekt is-${kind}`;
  if (kind === "tod") root.innerHTML = CLAWS;
  else root.replaceChildren();
  root.append(box);
  root.hidden = false;
  start?.();
  setTimeout(() => {
    root.hidden = true;
    root.replaceChildren();
    next();
  }, SCENE_MS[kind]);
}

// root: leeres Element, kind: "tod" oder "boss"
export function showScene(scene) {
  if (waiting.length > 2) return;
  waiting.push(scene);
  if (!showing) next();
}

const CLAWS = `<svg class="ark-krallen" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
  <path d="M250 -10C262 130 236 300 150 610 214 400 300 210 292 -10Z"/>
  <path d="M430 -10C446 160 416 350 318 610 400 420 492 220 480 -10Z"/>
  <path d="M618 -10C636 170 604 360 500 610 590 430 684 230 668 -10Z"/>
  <path d="M800 -10C814 140 790 320 700 610 772 410 856 210 842 -10Z"/>
</svg>`;
