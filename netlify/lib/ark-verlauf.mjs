// Alles, was der Spielserver meldet, dauerhaft aufheben. Daraus entsteht die Statistik.
// Gespeichert werden die Rohzeilen, nicht die Auswertung: Lernt parseLine() später neue Zeilen,
// gilt das auch rückwirkend. Der Server gibt jede Zeile nur einmal heraus.
//   log-JJJJ-MM-TT -> { lines: [{ at, text }] }        ein Eintrag je Tag (UTC), at = Zeit der Abfrage
//   zeiten         -> { sessions: [{ name, from, to }] } wer wann auf dem Server war, Zeiten in ms
import { load, storedKeys, update } from "./ark-store.mjs";

const PREFIX = "log-";
// Ohne offene Seite wird nur jede Minute gefragt, einzelne Abfragen dürfen auch ausfallen
const MAX_PAUSE_MS = 3 * 60000;
const MAX_SESSIONS = 5000;

export async function keepLines(lines, now) {
  if (!lines.length) return;
  const at = new Date(now).toISOString();
  await update(({ lines: old = [] }) => ({ lines: [...old, ...lines.map((text) => ({ at, text }))] }), PREFIX + at.slice(0, 10));
}

// joins: Name -> Zeit aus dem Protokoll, falls jemand schon vor dieser Abfrage gekommen ist
export function extendSessions(sessions, online, now, joins = new Map()) {
  const next = [...sessions];
  for (const name of new Set(online)) {
    const i = next.findLastIndex((s) => s.name === name);
    if (i >= 0 && now - next[i].to <= MAX_PAUSE_MS) next[i] = { ...next[i], to: Math.max(now, next[i].to) };
    else next.push({ name, from: Math.max(next[i]?.to ?? 0, Math.min(now, joins.get(name) ?? now)), to: now });
  }
  return next.slice(-MAX_SESSIONS);
}

export async function keepOnline(online, now, joins) {
  if (!online.length) return;
  await update(({ sessions = [] }) => ({ sessions: extendSessions(sessions, online, now, joins) }), "zeiten");
}

export const logDays = async () => (await storedKeys(PREFIX)).map((key) => key.slice(PREFIX.length)).sort();
export const readDay = async (day) => (await load(PREFIX + day)).data.lines ?? [];
export const readSessions = async () => (await load("zeiten")).data.sessions ?? [];

// Alles Gesammelte als Textdatei
export async function protocol() {
  const [days, sessions, server] = await Promise.all([logDays(), readSessions(), load("server")]);
  const lines = (await Promise.all(days.map(readDay))).flat();
  const iso = (ms) => new Date(ms).toISOString();
  const { status, checkedAt } = server.data;
  const text = [
    `# Stand: letzte Abfrage ${iso(checkedAt)}, ${status}`,
    "# Protokoll: Zeit der Abfrage (UTC), Zeile des Servers", ...lines.map((l) => `${l.at}\t${l.text}`),
    "", "# Online: von, bis (UTC), Name", ...sessions.map((s) => `${iso(s.from)}\t${iso(s.to)}\t${s.name}`), "",
  ].join("\n");
  return new Response(text, { headers: {
    "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store",
    "Content-Disposition": 'attachment; filename="ark-protokoll.txt"',
  } });
}
