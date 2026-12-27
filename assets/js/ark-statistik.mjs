// Auswertung für den Bereich "Statistik". Rechnet nur, zeichnet nichts. Alle Zeiten in ms.
const HOUR = 3600000;
export const EVENING_START = 6; // Bis 6 Uhr früh gehört die Nacht zum Vortag

export function dayStart(now) {
  const d = new Date(now);
  if (d.getHours() < EVENING_START) d.setDate(d.getDate() - 1);
  d.setHours(EVENING_START, 0, 0, 0);
  return d.getTime();
}

// Überlappende Zeiten zusammenlegen, zum Beispiel wenn jemand zwei Namen hat
function merge(list) {
  const out = [];
  for (const { from, to } of list.toSorted((a, b) => a.from - b.from)) {
    const last = out.at(-1);
    if (last && from <= last.to) last.to = Math.max(last.to, to);
    else out.push({ from, to });
  }
  return out;
}

const length = (spans) => spans.reduce((sum, s) => sum + s.to - s.from, 0);
const played = (spans, from, to) => spans.reduce((sum, s) => sum + Math.max(0, Math.min(s.to, to) - Math.max(s.from, from)), 0);
const max = (list, value) => list.reduce((best, x) => (value(x) > (best ? value(best) : 0) ? x : best), null);

function ranking(list, key) {
  const map = new Map();
  for (const x of list) if (key(x)) map.set(key(x), [...(map.get(key(x)) ?? []), x]);
  return [...map].map(([name, items]) => ({ name, items, n: items.length })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

// data: Antwort von /api/ark?stats, since: Beginn des Zeitraums oder 0
export function evaluate(data, players, since, now) {
  const inside = (x) => x.at >= since;
  const deaths = data.deaths.filter(inside).toSorted((a, b) => a.at - b.at);
  const tames = data.tames.filter(inside);
  const losses = data.losses.filter(inside);
  const wrecks = (data.wrecks ?? []).filter(inside);
  const spans = data.sessions.filter((s) => s.to >= since).map((s) => ({ ...s, from: Math.max(s.from, since) }));

  const rows = players.map((p) => {
    const online = merge(spans.filter((s) => s.by === p.id));
    const mine = deaths.filter((d) => d.by === p.id);
    const time = length(online);
    // Gespielte Zeit ohne Tod. Davor und danach zählt mit, solange jemand online war.
    const marks = online.length ? [online[0].from, ...mine.map((d) => d.at), online.at(-1).to] : [];
    const alive = marks.slice(1).map((to, i) => played(online, marks[i], to));
    return {
      player: p, online, deaths: mine, time,
      longest: Math.max(0, ...alive),
      perHour: time >= HOUR / 2 ? mine.length / (time / HOUR) : null, // vorher schwankt es nur
      level: Math.max(0, ...mine.map((d) => d.level ?? 0)) || null,
      nemesis: ranking(mine, (d) => d.killer)[0] ?? null,
      tames: tames.filter((t) => t.by === p.id).length,
    };
  });

  const starts = [...spans.map((s) => s.from), ...deaths.map((d) => d.at)];
  const from = starts.length ? Math.min(...starts) : now;
  const last = Math.max(from, ...spans.map((s) => s.to), ...deaths.map((d) => d.at));

  // Tode je Stunde, leere Stunden dazwischen bleiben sichtbar
  const hours = [];
  if (starts.length) {
    const first = new Date(from).setMinutes(0, 0, 0);
    for (let at = first; at <= last && hours.length < 24 * 14; at += HOUR) {
      hours.push({ at, deaths: deaths.filter((d) => d.at >= at && d.at < at + HOUR) });
    }
  }

  // Wie viele gleichzeitig online waren
  const steps = rows.flatMap((r) => r.online.flatMap((s) => [[s.from, 1], [s.to, -1]])).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let count = 0;
  let peak = 0;
  for (const [, step] of steps) peak = Math.max(peak, count += step);

  const pairs = rows.flatMap((r) => r.deaths.slice(1).map((d, i) => ({ by: r.player.id, gap: d.at - r.deaths[i].at })));
  return {
    rows, deaths, tames, losses, wrecks, hours, peak, from, to: last,
    time: rows.reduce((sum, r) => sum + r.time, 0),
    killers: ranking(deaths, (d) => d.killer),
    records: {
      strongest: max(deaths.filter((d) => d.killer), (d) => d.killerLevel ?? 0),
      survivor: max(rows, (r) => r.longest),
      fastest: pairs.toSorted((a, b) => a.gap - b.gap)[0] ?? null,
      worstHour: max(hours, (h) => h.deaths.length),
      vandal: ranking(wrecks, (w) => w.killer)[0] ?? null,
      tame: max(tames, (t) => t.level ?? 0),
    },
  };
}

export function duration(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return "unter 1 min";
  if (minutes < 60) return `${minutes}\u00a0min`;
  return `${Math.floor(minutes / 60)}\u00a0h ${String(minutes % 60).padStart(2, "0")}\u00a0min`;
}
