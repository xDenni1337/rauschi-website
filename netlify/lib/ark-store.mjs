// Gemeinsamer Speicher des ARK-Plans für /api/ark und /api/admin/ark.
// Netlify Blobs, Store "ark": Schlüssel "aufgaben" = Plan, "server" = Stand des Spielservers, "zugang" = Zugangscode,
// "zeiten" und "log-…" siehe ark-verlauf.mjs.
import { getStore } from "@netlify/blobs";
import { json } from "./auth.mjs";

// Mit diesen fünf fängt der Plan an, danach verwaltet sie der Admin (netlify/functions/ark-admin.mjs).
// Alles Gespeicherte hängt an der id, deshalb lässt sich der Name gefahrlos ändern.
// color = Nummer der Farbe in assets/css/ark.css
const FIRST_MEMBERS = [
  { id: "mirco", name: "Mirco", color: 1 },
  { id: "lucas", name: "Lucas", color: 2 },
  { id: "timo", name: "Timo", color: 3 },
  { id: "malte", name: "Malte", color: 4 },
  { id: "denni", name: "Denni", color: 5 },
];
export const MAX_MEMBERS = 10; // so viele Farben gibt es

const MAX_TRIES = 8;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// roles:      Rolle -> Spieler
// checks:     Schlüssel der Aufgabe -> { by, at }. Hängt an der Rolle, nicht am Spieler,
//             damit beim Rollentausch nichts verloren geht.
// milestones: Meilenstein -> { by, at }
// quests:     Nebenquest -> { by, at }
// help:       Schlüssel der Aufgabe -> { by, at, helper }, nur offene Anfragen
// helped:     Spieler -> wie oft er geholfen hat
// timers:     [{ id, kind, title, by, at, endsAt }]
// dinos:      [{ id, name, species, level, owner, by, at }], owner null = gehört allen
// deaths:     [{ id, by, cause, at, killer }], killer nur, wenn der Spielserver ihn gemeldet hat
// gear:       Punkt im Boss-Check -> { have, who }, beides nur, wenn von Hand eingetragen
// members:    [{ id, name, color }]
// former:     gelöschte Mitglieder, damit alte Einträge ihren Namen behalten
// kicked:     Spieler -> { at }, vom Admin vorübergehend aus dem Plan genommen
const EMPTY_PLAN = {
  rev: 0, tasks: [], roles: {}, checks: {}, milestones: {}, quests: {}, help: {},
  helped: {}, timers: [], dinos: [], deaths: [], gear: {}, kicked: {},
  members: FIRST_MEMBERS, former: [],
};

// checkedAt: letzte Abfrage (ms), status: siehe ark-server.mjs, logReady: Spielprotokoll kam schon einmal an
// names:     Name im Spiel (klein geschrieben) -> { name, player, typed }, player null = noch unbekannt, "none" = ignorieren,
//            typed = vom Admin als Alias eingetragen
// lines:     letzte Protokollzeilen [{ at, text, known }], nur für die Admin-Ansicht
// day, dayAt: Tag im Spiel und wann er abgefragt wurde, clock: siehe assets/js/ark-uhr.mjs
// seen:      schon verarbeitete Protokollzeilen, pending: Tode und Zähmungen von noch unbekannten Namen
const EMPTY_SERVER = {
  rev: 0, checkedAt: 0, okAt: 0, status: "neu", logReady: false,
  online: [], names: {}, news: [], seen: [], pending: [], lines: [],
  day: null, dayAt: 0, clock: null, parser: 0,
};

// siehe ark-access.mjs. code null = offen für alle, fails = falsche Versuche seit failsFrom (ms)
const EMPTY_ACCESS = { rev: 0, code: null, token: null, fails: 0, failsFrom: 0 };

const EMPTY = { aufgaben: EMPTY_PLAN, server: EMPTY_SERVER, zugang: EMPTY_ACCESS };
const store = () => getStore({ name: "ark", consistency: "strong" });

export async function load(key = "aufgaben") {
  const entry = await store().getWithMetadata(key, { type: "json" });
  // Der lokale Emulator von "netlify dev" liefert kein ETag, dort wird ohne Bedingung gespeichert
  const condition = !entry ? { onlyIfNew: true } : entry.etag ? { onlyIfMatch: entry.etag } : {};
  return { data: { ...(EMPTY[key] ?? { rev: 0 }), ...entry?.data }, condition };
}

// Speichert nur, wenn sich seit dem Lesen nichts geändert hat. Ergebnis: null oder der neue Stand
export async function save({ data, condition }, changes, key = "aufgaben") {
  const next = { ...data, ...changes, rev: data.rev + 1 };
  const { modified } = await store().setJSON(key, next, condition);
  return modified ? next : null;
}

// Fünf Leute ändern gleichzeitig dieselbe Liste. Hat jemand dazwischen gespeichert,
// wird die Änderung auf dem neuen Stand wiederholt.
export async function update(change, key = "aufgaben") {
  for (let i = 0; i < MAX_TRIES; i++) {
    const current = await load(key);
    const next = await save(current, change(current.data), key);
    if (next) return next;
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 120 * (i + 1)));
  }
  throw new HttpError(503, "Gerade ist viel los, bitte nochmal versuchen.");
}

export const storedKeys = async (prefix) => (await store().list({ prefix })).blobs.map((b) => b.key);

export const isMember = (data, id) => data.members.some((m) => m.id === id);

export function failure(err) {
  if (err instanceof HttpError) return json(err.status, { error: err.message });
  console.error(err);
  return json(500, { error: "Da ist etwas schiefgelaufen." });
}
