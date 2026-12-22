// Die lebendige Insel im Kopf des ARK-Plans: Himmel nach Uhrzeit, Meer, Vulkan, Flugsaurier, Glühwürmchen.
// Zwei Zeichenflächen liegen vor und hinter der festen Karte aus ark.njk, alles in deren Maßen (920 x 270).
import { flyer } from "./ark-feier.mjs";

const W = 920;
const H = 270;
const FRAME_MS = 1000 / 30;
const CRATER = [836, 54];

// Farben zu festen Uhrzeiten, dazwischen wird gemischt. Die Berge und Wälder stehen als Variablen in ark.css.
const PALETTE = [
  [0, { top: "#050d18", mid: "#0b2530", low: "#1b4148", sea: "#0d2a38", far: "#16343a", snow: "#8fb0b8", land: "#0f2b27", tree: "#081d19", sand: "#6d6249", near: "#17505c" }],
  [270, { top: "#0a1526", mid: "#1b3246", low: "#4d5560", sea: "#17364a", far: "#1c3b43", snow: "#a3bcc4", land: "#122f2a", tree: "#0a211c", sand: "#7a6c50", near: "#1c5865" }],
  [345, { top: "#27466b", mid: "#c0776a", low: "#ffc07a", sea: "#8a6a72", far: "#3c4c5b", snow: "#ffd9c2", land: "#1d4236", tree: "#113026", sand: "#c79c68", near: "#3f8790" }],
  [480, { top: "#2a78a4", mid: "#69b4c6", low: "#c5e6da", sea: "#2f8c9f", far: "#2d6a68", snow: "#eefaf6", land: "#215943", tree: "#153f30", sand: "#dcb978", near: "#35a3ad" }],
  [1110, { top: "#2a78a4", mid: "#69b4c6", low: "#c5e6da", sea: "#2f8c9f", far: "#2d6a68", snow: "#eefaf6", land: "#215943", tree: "#153f30", sand: "#dcb978", near: "#35a3ad" }],
  [1260, { top: "#33305e", mid: "#c75c4c", low: "#ffae57", sea: "#94554f", far: "#40405a", snow: "#ffcbb0", land: "#1e3d36", tree: "#112a25", sand: "#c08c5c", near: "#3c727f" }],
  [1350, { top: "#0a1428", mid: "#1f2f4a", low: "#4a4a60", sea: "#1a3147", far: "#1c3843", snow: "#9db4c0", land: "#122d29", tree: "#0a201c", sand: "#75674d", near: "#1b5562" }],
  [1440, { top: "#050d18", mid: "#0b2530", low: "#1b4148", sea: "#0d2a38", far: "#16343a", snow: "#8fb0b8", land: "#0f2b27", tree: "#081d19", sand: "#6d6249", near: "#17505c" }],
];

const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
const mix = (a, b, t) => `rgb(${[0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t)).join(",")})`;

function colorsAt(minute) {
  const i = Math.max(1, PALETTE.findIndex(([at]) => at > minute));
  const [from, a] = PALETTE[i - 1];
  const [to, b] = PALETTE[i];
  return Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], (minute - from) / (to - from))]));
}

// 1 = tiefe Nacht, 0 = heller Tag
const darkness = (minute) => {
  const fromNoon = Math.abs(minute - 810);
  return Math.min(1, Math.max(0, (fromNoon - 440) / 110));
};

const random = (() => {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
})();
const STARS = Array.from({ length: 70 }, () => ({ x: random() * W, y: random() * 150, r: 0.5 + random() * 0.9, at: random() * 6 }));
const FLIES = Array.from({ length: 26 }, () => ({ x: 60 + random() * 700, y: 190 + random() * 60, at: random() * 9, speed: 0.4 + random() * 0.6 }));
const BIRDS = [
  { y: 66, size: 17, speed: 26, from: 0 },
  { y: 84, size: 12, speed: 23, from: 120 },
  { y: 44, size: 9, speed: 17, from: 560 },
];

// minute(): Uhrzeit in Minuten seit Mitternacht. active(): false hält alles an.
// onFrame(dt) läuft bei jedem Bild mit, zum Beispiel für die laufenden Figuren.
export function createIsland({ map, back, front, minute, active, onFrame }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const behind = back.getContext("2d");
  const ahead = front.getContext("2d");
  const smoke = [];
  let visible = true;
  let last = 0;
  let time = 0;
  let painted = null;
  let colors = null;
  let puff = 0;

  function resize() {
    const scale = Math.min(devicePixelRatio || 1, 2);
    for (const canvas of [back, front]) {
      canvas.width = Math.round(map.clientWidth * scale);
      canvas.height = Math.round((map.clientWidth * H * scale) / W);
    }
    draw(0);
  }

  function paint(now) {
    if (painted !== null && Math.abs(painted - now) < 0.5) return;
    painted = now;
    colors = colorsAt(now);
    for (const key of ["far", "snow", "land", "tree", "sand", "top", "mid", "low"]) map.parentElement.style.setProperty(`--insel-${key}`, colors[key]);
  }

  function disc(ctx, x, y, r, color, light, alpha) {
    const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 4);
    halo.addColorStop(0, `rgba(${light},${alpha})`);
    halo.addColorStop(1, `rgba(${light},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBack(now, dark) {
    const ctx = behind;
    ctx.setTransform(back.width / W, 0, 0, back.width / W, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, 176);
    sky.addColorStop(0, colors.top);
    sky.addColorStop(0.6, colors.mid);
    sky.addColorStop(1, colors.low);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#e6f4f0";
    for (const s of STARS) {
      ctx.globalAlpha = dark * (0.55 + 0.45 * Math.sin(time * 1.4 + s.at));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const day = (now - 315) / 990;
    const night = ((now + 1440 - 1305) % 1440) / 450;
    const isDay = day >= 0 && day <= 1;
    const way = isDay ? day : night;
    const x = 50 + way * 790;
    const y = 178 - Math.sin(way * Math.PI) * 142;
    if (isDay) disc(ctx, x, y, 13, "#fff0c2", "255,222,150", 0.55);
    else disc(ctx, x, y, 9, "#e8f0ee", "200,225,235", 0.3);

    // Meer am Horizont, Sonne oder Mond spiegeln sich darin
    ctx.fillStyle = colors.sea;
    ctx.fillRect(0, 176, W, H - 176);
    ctx.lineCap = "round";
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 46; i++) {
      const depth = (i % 9) / 9;
      const wx = ((i * 97 + time * (5 + depth * 9)) % 520) - 30;
      const shine = Math.max(0, 1 - Math.abs(wx - x) / 70);
      ctx.globalAlpha = (0.12 + shine * 0.6) * (0.6 + 0.4 * Math.sin(time * 1.7 + i));
      ctx.strokeStyle = shine ? (isDay ? "#fff0c2" : "#e8f0ee") : "#ffffff";
      ctx.beginPath();
      ctx.moveTo(wx, 180 + depth * 44);
      ctx.lineTo(wx + 8 + depth * 16, 180 + depth * 44);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Die Brandung am Strand unten links: Drei Wellen laufen nacheinander auf den Sand
  function drawSurf(ctx) {
    for (let k = 0; k < 3; k++) {
      const swing = Math.sin(time * 0.75 - k * 0.9) * (3.4 - k * 0.7);
      const edge = (x) => 259 + k * 4 + x * 0.05 - swing + Math.sin(x * 0.045 + time * 1.1 + k) * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= 300; x += 10) ctx.lineTo(x, edge(x));
      ctx.lineTo(300, H);
      ctx.closePath();
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = colors.near;
      ctx.fill();
      ctx.globalAlpha = 0.7 - k * 0.15;
      ctx.strokeStyle = "#f2fffb";
      ctx.lineWidth = 1.7 - k * 0.4;
      ctx.beginPath();
      for (let x = 0; x <= 300; x += 10) ctx.lineTo(x, edge(x));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawVolcano(ctx, dt, dark) {
    const [cx, cy] = CRATER;
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.3) * Math.sin(time * 0.47 + 1);
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 74 + pulse * 16);
    glow.addColorStop(0, `rgba(255,138,61,${0.32 + dark * 0.3 + pulse * 0.12})`);
    glow.addColorStop(1, "rgba(255,138,61,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 95, 0, 190, 150);

    puff -= dt;
    if (puff <= 0) {
      puff = 0.32;
      smoke.push({ x: cx - 12 + Math.random() * 24, y: cy + 4, age: 0, r: 5 + Math.random() * 4, drift: 9 + Math.random() * 9 });
    }
    for (let i = smoke.length - 1; i >= 0; i--) {
      const p = smoke[i];
      p.age += dt;
      if (p.age > 8) { smoke.splice(i, 1); continue; }
      const r = p.r + p.age * 4.2;
      const x = p.x - p.drift * p.age * (0.4 + p.age * 0.12);
      const y = p.y - 9 * p.age + p.age * p.age * 0.35;
      const shade = dark > 0.5 ? "120,122,128" : "226,224,220";
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
      const alpha = 0.34 * Math.min(1, p.age * 2) * (1 - p.age / 8);
      cloud.addColorStop(0, `rgba(${shade},${alpha})`);
      cloud.addColorStop(1, `rgba(${shade},0)`);
      ctx.fillStyle = cloud;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  function drawFront(dt, dark) {
    const ctx = ahead;
    ctx.setTransform(front.width / W, 0, 0, front.width / W, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawVolcano(ctx, dt, dark);
    drawSurf(ctx);

    ctx.fillStyle = dark > 0.6 ? "#02090b" : "#12312f";
    for (const [i, b] of BIRDS.entries()) {
      const x = ((b.from + time * b.speed) % (W + 260)) - 80;
      flyer(ctx, x, b.y + Math.sin(time * 0.6 + i * 2) * 7, b.size, Math.sin(time * 5 + i) * Math.max(0.15, Math.sin(time * 0.5 + i * 2)));
    }

    if (dark > 0.05) {
      for (const f of FLIES) {
        const x = f.x + Math.sin(time * f.speed + f.at) * 16;
        const y = f.y + Math.cos(time * f.speed * 1.3 + f.at * 2) * 8;
        const light = dark * Math.max(0, Math.sin(time * f.speed * 2.2 + f.at));
        ctx.globalAlpha = light * 0.28;
        ctx.fillStyle = "#e4ff7a";
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = light;
        ctx.beginPath();
        ctx.arc(x, y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function draw(dt) {
    if (!back.width) return;
    const now = minute();
    paint(now);
    const dark = darkness(now);
    drawBack(now, dark);
    drawFront(dt, dark);
  }

  function frame(at) {
    requestAnimationFrame(frame);
    if (still.matches || !visible || !active() || at - last < FRAME_MS - 2) return;
    const dt = Math.min((at - last) / 1000, 0.1);
    last = at;
    time += dt;
    draw(dt);
    onFrame(dt);
  }

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(map);
  new ResizeObserver(resize).observe(map);
  // Ohne Bewegung bleibt das Bild stehen, nur der Himmel geht mit der Zeit
  setInterval(() => { if (still.matches && active()) draw(0); }, 60000);
  requestAnimationFrame(frame);
  return { redraw: () => draw(0), still: () => still.matches };
}
