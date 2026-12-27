// Rohdaten für den Bereich "Statistik". Gezählt wird erst im Browser (assets/js/ark-statistik.mjs).
// Alle Protokollzeilen werden jedes Mal neu gelesen, damit neue Muster in parseLine() rückwirkend gelten.
import { parseLine } from "./ark-server.mjs";
import { load } from "./ark-store.mjs";
import { logDays, readDay, readSessions } from "./ark-verlauf.mjs";

export async function statistics() {
  const [plan, server, days, sessions] = await Promise.all([load(), load("server"), logDays(), readSessions()]);
  const lines = (await Promise.all(days.map(readDay))).flat();
  const { names } = server.data;
  const player = (name) => (name ? names[name.toLowerCase()]?.player ?? null : null);
  const ignored = (name) => player(name) === "none";

  const events = new Map();
  for (const line of lines) {
    const event = parseLine(line.text, Date.parse(line.at));
    if (event) events.set(event.id, event);
  }
  const all = [...events.values()];

  return {
    // Was als Tod zählt, steht im Plan, auch von Hand Eingetragenes. Das Protokoll kennt dazu die Level.
    deaths: plan.data.deaths.map(({ id, by, at, cause, killer = null }) => {
      const e = events.get(id);
      return { by, at: Date.parse(at), cause, killer, level: e?.level ?? null, killerLevel: e?.killerLevel ?? null };
    }),
    // Dazu Zähmungen aus der Zeit, als der Plan die Zeile noch nicht kannte
    tames: [
      ...plan.data.dinos.map((d) => ({ by: d.owner ?? d.by, at: Date.parse(d.at), species: d.species, level: d.level })),
      ...all.filter((e) => e.kind === "tame" && !ignored(e.name) && !plan.data.dinos.some((d) => d.id === e.id))
        .map((e) => ({ by: player(e.name), at: Date.parse(e.at), species: e.species, level: e.level })),
    ],
    losses: all.filter((e) => e.kind === "dinodeath")
      .map((e) => ({ at: Date.parse(e.at), dino: e.dino, species: e.species, level: e.level, killer: e.killer })),
    wrecks: all.filter((e) => e.kind === "wreck")
      .map((e) => ({ at: Date.parse(e.at), item: e.item, killer: e.killer, level: e.killerLevel })),
    sessions: sessions.filter((s) => !ignored(s.name)).map((s) => ({ by: player(s.name), name: s.name, from: s.from, to: s.to })),
    unknown: [...new Set([...sessions, ...all].map((x) => x.name).filter((name) => name && player(name) === null))],
    lines: lines.length,
  };
}
