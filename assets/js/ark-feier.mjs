// Töne und Meilenstein-Feier für den ARK-Plan. Bis auf den Todes-Sound werden die Töne im Browser erzeugt.
import { moving } from "./ark-bewegung.mjs";

let audio = null;

// Browser erlauben Ton erst nach einem Klick auf der Seite, deshalb beim Klicken aufrufen
export function unlockSound() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  audio ??= new Context();
  if (audio.state === "suspended") audio.resume().catch(() => {});
  loadDeath();
}

// Todes-Sound: wird einmal geladen, sobald der Ton an ist. Herkunft steht in assets/sounds/QUELLEN.md
let death = null;
function loadDeath() {
  death ??= fetch("/assets/sounds/ark-tod.mp3")
    .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error("Sound fehlt"))))
    .then((data) => audio.decodeAudioData(data))
    .catch(() => { death = null; }); // beim nächsten Klick noch einmal versuchen
}

export async function playDeath() {
  if (!ready()) return;
  const buffer = await death;
  if (!buffer) return;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  source.start();
}

function tone(type, from, to, start, length, volume) {
  const t = audio.currentTime + start;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

const ready = () => audio && audio.state === "running";

export function playChime() {
  if (!ready()) return;
  [0, 0.45].forEach((at) => {
    tone("sine", 880, 880, at, 0.35, 0.18);
    tone("sine", 1318, 1318, at + 0.14, 0.4, 0.14);
  });
}

export function playRoar() {
  if (!ready()) return;
  tone("sawtooth", 150, 42, 0, 1.3, 0.22);
  tone("square", 96, 36, 0.05, 1.2, 0.08);
}

// Tiefes Brüllen, danach eine kurze Fanfare
export function playFanfare() {
  if (!ready()) return;
  playRoar();
  const notes = [[392, 1.1, 0.22], [523, 1.32, 0.22], [659, 1.54, 0.22], [784, 1.76, 1.3], [523, 1.76, 1.3], [659, 1.76, 1.3]];
  for (const [f, at, length] of notes) tone("triangle", f, f, at, length, 0.16);
}

const COLORS = ["#ffc857", "#ff8a3d", "#ff5f3d", "#ffe3a3"];

// Ein Pteranodon von der Seite. beat: Flügelschlag von -1 bis 1
export function flyer(ctx, x, y, size, beat) {
  const flap = beat * size * 0.45;
  ctx.beginPath();
  ctx.moveTo(x + size * 0.9, y - size * 0.1);
  ctx.lineTo(x + size * 0.2, y - size * 0.18);
  ctx.lineTo(x - size * 0.35, y - flap - size * 0.7);
  ctx.lineTo(x - size * 0.2, y);
  ctx.lineTo(x - size * 0.6, y + size * 0.07);
  ctx.lineTo(x - size * 0.05, y + size * 0.17);
  ctx.lineTo(x - size * 0.1, y - flap * 0.8 + size * 0.55);
  ctx.lineTo(x + size * 0.3, y + size * 0.14);
  ctx.closePath();
  ctx.fill();
}

function eruption(canvas, guests) {
  const ctx = canvas.getContext("2d");
  const scale = Math.min(devicePixelRatio || 1, 2);
  const sparks = [];
  const flyers = Array.from({ length: guests }, (_, i) => ({ x: -0.1 - i * 0.13, y: 0.14 + (i % 3) * 0.07, size: 26 + (i % 2) * 14 }));
  let last = performance.now();
  const begin = last;
  let frame = 0;

  function resize() {
    canvas.width = innerWidth * scale;
    canvas.height = innerHeight * scale;
  }

  function draw(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const time = (now - begin) / 1000;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    // Funken aus dem Vulkan unten in der Mitte
    if (time < 5.5 && sparks.length < 700) {
      for (let i = 0; i < 9; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.95;
        const speed = innerHeight * (0.65 + Math.random() * 0.75);
        sparks.push({
          x: innerWidth / 2 + (Math.random() - 0.5) * 60, y: innerHeight + 5,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          life: 0, max: 1.6 + Math.random() * 1.6, r: 1.5 + Math.random() * 3.5,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
        });
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt;
      p.vy += innerHeight * 0.75 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life > p.max) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eine Gruppe Pteranodons fliegt vorbei, einer für jeden Spieler
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#04100e";
    for (const [i, f] of flyers.entries()) {
      const x = (f.x + time * 0.23) * innerWidth;
      const y = f.y * innerHeight + Math.sin(time * 1.6 + i) * 8;
      flyer(ctx, x, y, f.size, Math.sin(time * 6 + i));
    }
    frame = requestAnimationFrame(draw);
  }

  resize();
  addEventListener("resize", resize);
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    removeEventListener("resize", resize);
  };
}

const SHOW_MS = 9000;
let close = null; // schließt die gerade laufende Feier

// Zählt bis startsAt (Uhrzeit dieses Geräts) herunter und feiert dann, damit alle gleichzeitig dran sind.
// faces: fertige Elemente mit den Spielern
export function celebrate({ root, startsAt, title, text, faces, sound }) {
  close?.();
  const before = document.activeElement;
  const make = (tag, cls, content = "") => {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = content;
    return node;
  };
  const canvas = make("canvas", "");
  const kicker = make("p", "ark-feier-kicker", "Meilenstein geschafft");
  const big = make("p", "ark-feier-title");
  const sub = make("p", "ark-feier-text");
  const row = make("div", "ark-feier-faces");
  const button = make("button", "btn btn-ghost", "Schließen");
  button.type = "button";
  const box = make("div", "ark-feier-box");
  box.append(kicker, big, sub, row, button);
  root.replaceChildren(canvas, box);
  root.hidden = false;
  root.className = "ark-feier";
  button.focus({ preventScroll: true });

  let stop = null;
  let started = false;
  let hideAt = Infinity;
  const tick = () => {
    const left = startsAt - Date.now();
    if (left > 0) {
      sub.textContent = "Gleich feiern alle zusammen";
      big.textContent = String(Math.ceil(left / 1000));
      return;
    }
    if (!started) {
      started = true;
      hideAt = Date.now() + SHOW_MS;
      root.classList.add("is-on");
      big.textContent = title;
      sub.textContent = text;
      row.replaceChildren(...faces);
      if (moving()) stop = eruption(canvas, faces.length);
      if (sound()) playFanfare();
    }
    if (Date.now() > hideAt) close();
  };
  const timer = setInterval(tick, 100);
  const onKey = (e) => {
    if (e.key !== "Escape") return;
    e.stopImmediatePropagation();
    close();
  };
  addEventListener("keydown", onKey, true);
  close = () => {
    close = null;
    clearInterval(timer);
    stop?.();
    removeEventListener("keydown", onKey, true);
    root.hidden = true;
    root.replaceChildren();
    before?.focus?.({ preventScroll: true });
  };
  button.addEventListener("click", () => close?.());
  tick();
}
