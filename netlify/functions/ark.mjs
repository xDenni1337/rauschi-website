// Gemeinsame Aufgabenliste für die ARK-Runde (Seite /ark/).
// Ohne Login: Wer den Link kennt, kann mitmachen. "by" sagt nur, wer man auf der Seite ist.
// Gespeichert in Netlify Blobs, Store "ark", Schlüssel "aufgaben".
//   GET    /api/ark         -> { rev, now, players, tasks, roles, checks, milestones, quests, help,
//                                helped, timers, dinos, deaths, gear }, now = Uhrzeit des Servers
//   POST   /api/ark         -> { by, title, assignees: [...] } anlegen, je Spieler eine Aufgabe
//                              (leere Liste = noch nicht vergeben)
//   PATCH  /api/ark?id=...  -> { by, done } abhaken oder { by, assignee } zuordnen
//   DELETE /api/ark?id=...  -> { by } löschen
// Spielplan mit Rollen und Meilensteinen (Inhalte in assets/js/ark-plan.mjs):
//   PUT    /api/ark?role=...      -> { by } Rolle nehmen, { by, take: false } wieder abgeben
//   PUT    /api/ark?check=...     -> { by, done } Aufgabe der Rolle abhaken
//   PUT    /api/ark?milestone=... -> { by, done } Meilenstein abschließen oder wieder öffnen
//   PUT    /api/ark?quest=...     -> { by, done } Nebenquest abhaken
//   PUT    /api/ark?help=...      -> { by, action } Hilfe bei einer Aufgabe:
//                                    ask (anfordern), join (ich helfe), leave (doch nicht), close (erledigt)
// Drumherum (Inhalte in assets/js/ark-extras.mjs):
//   PUT    /api/ark?gear=...      -> { by, have } Menge im Boss-Check oder { by, who } wer sich kümmert
//   POST   /api/ark?timer         -> { by, kind, title, minutes }, DELETE ?timer=id -> { by }
//   POST   /api/ark?dino          -> { by, name, species, level, owner }, PATCH und DELETE mit ?dino=id
//   POST   /api/ark?death         -> { by, cause }, DELETE ?death=id -> { by } eigenen Tod zurücknehmen
import { getStore } from "@netlify/blobs";
import { randomUUID } from "node:crypto";
import { json } from "../lib/auth.mjs";
import { MILESTONES, QUESTS, ROLES, currentIndex, lookup, openCount } from "../../assets/js/ark-plan.mjs";
import { CAUSES, MAX_TIMER_MINUTES, TIMER_KINDS, lookupGear } from "../../assets/js/ark-extras.mjs";

// Die id steckt in den gespeicherten Aufgaben und sollte gleich bleiben, der Name ist frei änderbar.
const PLAYERS = [
  { id: "mirco", name: "Mirco" },
  { id: "lucas", name: "Lucas" },
  { id: "timo", name: "Timo" },
  { id: "malte", name: "Malte" },
  { id: "denni", name: "Denni" },
];

const KEY = "aufgaben";
const MAX_TASKS = 500;
const MAX_TITLE = 140;
const MAX_TRIES = 8;
const MAX_TIMERS = 40;
const MAX_DINOS = 300;
const MAX_DEATHS = 2000;
const KEEP_TIMER_MS = 12 * 60 * 60 * 1000; // abgelaufene Timer verschwinden danach von selbst

const isPlayer = (id) => PLAYERS.some((p) => p.id === id);
const store = () => getStore({ name: "ark", consistency: "strong" });
const respond = (status, data) => json(status, { players: PLAYERS, now: new Date().toISOString(), ...data });

// roles:      Rolle -> Spieler
// checks:     Schlüssel der Aufgabe -> { by, at }. Hängt an der Rolle, nicht am Spieler,
//             damit beim Rollentausch nichts verloren geht.
// milestones: Meilenstein -> { by, at }
// quests:     Nebenquest -> { by, at }
// help:       Schlüssel der Aufgabe -> { by, at, helper }, nur offene Anfragen
// helped:     Spieler -> wie oft er geholfen hat
// timers:     [{ id, kind, title, by, at, endsAt }]
// dinos:      [{ id, name, species, level, owner, by, at }], owner null = gehört allen
// deaths:     [{ id, by, cause, at }]
// gear:       Punkt im Boss-Check -> { have, who }, beides nur, wenn von Hand eingetragen
const EMPTY = {
  rev: 0, tasks: [], roles: {}, checks: {}, milestones: {}, quests: {}, help: {},
  helped: {}, timers: [], dinos: [], deaths: [], gear: {},
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function load() {
  const entry = await store().getWithMetadata(KEY, { type: "json" });
  // Der lokale Emulator von "netlify dev" liefert kein ETag, dort wird ohne Bedingung gespeichert
  const condition = !entry ? { onlyIfNew: true } : entry.etag ? { onlyIfMatch: entry.etag } : {};
  return { data: { ...EMPTY, ...entry?.data }, condition };
}

// Fünf Leute ändern gleichzeitig dieselbe Liste. Gespeichert wird deshalb nur, wenn sie seit dem
// Lesen unverändert ist, sonst wird die Änderung auf dem neuen Stand wiederholt.
async function update(change) {
  for (let i = 0; i < MAX_TRIES; i++) {
    const { data, condition } = await load();
    const next = { ...data, ...change(data), rev: data.rev + 1 };
    const { modified } = await store().setJSON(KEY, next, condition);
    if (modified) return next;
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 120 * (i + 1)));
  }
  throw new HttpError(503, "Gerade ist viel los, bitte nochmal versuchen.");
}

function find(list, id, what = "Die Aufgabe") {
  const entry = list.find((x) => x.id === id);
  if (!entry) throw new HttpError(404, `${what} gibt es nicht mehr.`);
  return entry;
}

function text(value, max, missing) {
  const clean = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (!clean) throw new HttpError(400, missing);
  if (clean.length > max) throw new HttpError(400, `Höchstens ${max} Zeichen.`);
  return clean;
}

function wholeNumber(value, min, max, message) {
  if (!Number.isInteger(value) || value < min || value > max) throw new HttpError(400, message);
  return value;
}

// Ändern darf man eigene, selbst erstellte und noch nicht vergebene Aufgaben
function requireAccess(task, by) {
  if (task.assignee && task.assignee !== by && task.createdBy !== by) {
    throw new HttpError(403, "Das ist nicht deine Aufgabe.");
  }
}

function create(body) {
  const title = text(body.title, MAX_TITLE, "Bitte eine Aufgabe eingeben.");

  const assignees = Array.isArray(body.assignees) ? [...new Set(body.assignees)] : [];
  if (!assignees.every(isPlayer)) throw new HttpError(400, "Unbekannter Spieler.");

  const added = (assignees.length ? assignees : [null]).map((assignee) => ({
    id: randomUUID(),
    title,
    assignee,
    createdBy: body.by,
    createdAt: new Date().toISOString(),
    doneAt: null,
  }));
  return update(({ tasks }) => {
    if (tasks.length + added.length > MAX_TASKS) {
      throw new HttpError(409, "Die Liste ist voll. Bitte erst alte Aufgaben löschen.");
    }
    return { tasks: [...tasks, ...added] };
  });
}

function patch(id, body) {
  return update(({ tasks }) => {
    const task = { ...find(tasks, id) };
    if ("done" in body) {
      if (task.assignee !== body.by) throw new HttpError(403, "Abhaken kann nur, wer die Aufgabe hat.");
      task.doneAt = body.done ? new Date().toISOString() : null;
    } else if ("assignee" in body) {
      requireAccess(task, body.by);
      if (body.assignee !== null && !isPlayer(body.assignee)) throw new HttpError(400, "Unbekannter Spieler.");
      if (task.assignee !== body.assignee) task.doneAt = null;
      task.assignee = body.assignee;
    } else {
      throw new HttpError(400, "Keine Änderung angegeben.");
    }
    return { tasks: tasks.map((t) => (t.id === id ? task : t)) };
  });
}

function remove(id, body) {
  return update(({ tasks }) => {
    requireAccess(find(tasks, id), body.by);
    return { tasks: tasks.filter((t) => t.id !== id) };
  });
}

const stamp = (by) => ({ by, at: new Date().toISOString() });
const filterHelp = (help, keep) => Object.fromEntries(Object.entries(help).filter(([k, h]) => keep(k, h)));
// Hat jemand geholfen, zählt das für seine Erfolge
const credit = (helped, request) =>
  request?.helper ? { ...helped, [request.helper]: (helped[request.helper] ?? 0) + 1 } : helped;
const without = (obj, key) => Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key));

// Jeder hat höchstens eine Rolle. Wer eine andere nimmt, gibt die alte frei.
function takeRole(roleId, { by, take = true }) {
  if (!ROLES.some((r) => r.id === roleId)) throw new HttpError(400, "Unbekannte Rolle.");
  return update(({ roles, help }) => {
    const holder = roles[roleId];
    if (holder && holder !== by) {
      throw new HttpError(409, `Die Rolle hat schon ${PLAYERS.find((p) => p.id === holder)?.name}.`);
    }
    const others = Object.entries(roles).filter(([, player]) => player !== by);
    const next = Object.fromEntries(others);
    if (take) next[roleId] = by;
    // Mit der alten Rolle verfallen auch die eigenen Hilferufe
    const kept = holder === by && take ? help : filterHelp(help, (key, h) => h.by !== by);
    return { roles: next, help: kept };
  });
}

function check(key, { by, done }) {
  const entry = lookup(key);
  if (!entry) throw new HttpError(404, "Die Aufgabe gibt es nicht mehr. Bitte die Seite neu laden.");
  return update(({ roles, checks, milestones, help, helped }) => {
    // Aufgaben einer unbesetzten Rolle darf jeder übernehmen, sonst käme niemand weiter
    const holder = roles[entry.role.id];
    if (holder && holder !== by) throw new HttpError(403, "Abhaken kann nur, wer diese Rolle hat.");
    if (milestones[entry.milestone.id]) throw new HttpError(409, "Der Meilenstein ist schon geschafft.");
    if (!done) return { checks: without(checks, key) };
    return { checks: { ...checks, [key]: checks[key] ?? stamp(by) }, help: without(help, key), helped: credit(helped, help[key]) };
  });
}

function setQuest(id, { by, done }) {
  if (!QUESTS.some((q) => q.id === id)) throw new HttpError(404, "Die Nebenquest gibt es nicht mehr. Bitte die Seite neu laden.");
  return update(({ quests }) => ({
    quests: done ? { ...quests, [id]: quests[id] ?? stamp(by) } : without(quests, id),
  }));
}

function setHelp(key, { by, action }) {
  const entry = lookup(key);
  if (!entry) throw new HttpError(404, "Die Aufgabe gibt es nicht mehr. Bitte die Seite neu laden.");
  return update(({ roles, checks, milestones, help, helped }) => {
    if (action === "ask") {
      if (roles[entry.role.id] !== by) throw new HttpError(403, "Hilfe holen kann nur, wer diese Rolle hat.");
      if (checks[key] || milestones[entry.milestone.id]) throw new HttpError(409, "Die Aufgabe ist schon erledigt.");
      return help[key] ? {} : { help: { ...help, [key]: { ...stamp(by), helper: null } } };
    }
    const request = help[key];
    if (!request) throw new HttpError(404, "Die Anfrage ist schon erledigt.");
    if (action === "join") {
      if (request.by === by) throw new HttpError(400, "Dir selbst kannst du nicht helfen.");
      if (request.helper && request.helper !== by) throw new HttpError(409, "Da hilft schon jemand.");
      return { help: { ...help, [key]: { ...request, helper: by } } };
    }
    if (action === "leave") {
      if (request.helper !== by) throw new HttpError(403, "Du hilfst hier gerade nicht.");
      return { help: { ...help, [key]: { ...request, helper: null } } };
    }
    if (action === "close") {
      if (request.by !== by && request.helper !== by) throw new HttpError(403, "Schließen können nur die beiden, die es betrifft.");
      return { help: without(help, key), helped: credit(helped, request) };
    }
    throw new HttpError(400, "Unbekannte Aktion.");
  });
}

function setMilestone(id, { by, done }) {
  const i = MILESTONES.findIndex((m) => m.id === id);
  if (i < 0) throw new HttpError(404, "Unbekannter Meilenstein.");
  return update(({ checks, milestones, help }) => {
    if (done) {
      if (milestones[id]) return {}; // zwei haben gleichzeitig gedrückt
      if (currentIndex(milestones) !== i) throw new HttpError(409, "Erst ist der vorige Meilenstein dran.");
      const open = openCount(MILESTONES[i], checks);
      if (open) throw new HttpError(409, `Es ${open === 1 ? "ist noch 1 Aufgabe" : `sind noch ${open} Aufgaben`} offen.`);
      return {
        milestones: { ...milestones, [id]: stamp(by) },
        help: filterHelp(help, (key) => lookup(key)?.milestone.id !== id),
      };
    }
    if (currentIndex(milestones) !== i + 1) throw new HttpError(409, "Nur der letzte geschaffte Meilenstein lässt sich wieder öffnen.");
    return { milestones: without(milestones, id) };
  });
}

function setGear(key, body) {
  const entry = lookupGear(key);
  if (!entry) throw new HttpError(404, "Den Punkt gibt es nicht mehr. Bitte die Seite neu laden.");
  const next = {};
  if ("have" in body) next.have = wholeNumber(body.have, 0, entry.item.need, "Die Menge passt nicht.");
  else if (isPlayer(body.who)) next.who = body.who;
  else throw new HttpError(400, "Keine Änderung angegeben.");
  return update(({ gear }) => ({ gear: { ...gear, [key]: { ...gear[key], ...next } } }));
}

function addTimer(body) {
  if (!TIMER_KINDS.some((k) => k.id === body.kind)) throw new HttpError(400, "Unbekannte Art von Timer.");
  const title = text(body.title, 60, "Bitte eintragen, wofür der Timer ist.");
  const minutes = wholeNumber(body.minutes, 1, MAX_TIMER_MINUTES, "Bitte eine Dauer zwischen 1 Minute und 72 Stunden eingeben.");
  const now = Date.now();
  const timer = { id: randomUUID(), kind: body.kind, title, ...stamp(body.by), endsAt: new Date(now + minutes * 60000).toISOString() };
  return update(({ timers }) => {
    const kept = timers.filter((t) => Date.parse(t.endsAt) > now - KEEP_TIMER_MS);
    if (kept.length >= MAX_TIMERS) throw new HttpError(409, "Es laufen schon sehr viele Timer. Bitte erst alte löschen.");
    return { timers: [...kept, timer] };
  });
}

function readDino(body) {
  if (body.owner !== null && !isPlayer(body.owner)) throw new HttpError(400, "Unbekannter Spieler.");
  return {
    name: text(body.name, 40, "Bitte einen Namen eingeben."),
    species: text(body.species, 40, "Bitte die Art eingeben."),
    level: wholeNumber(body.level, 1, 999, "Bitte ein Level zwischen 1 und 999 eingeben."),
    owner: body.owner,
  };
}

function addDino(body) {
  const dino = { id: randomUUID(), ...readDino(body), ...stamp(body.by) };
  return update(({ dinos }) => {
    if (dinos.length >= MAX_DINOS) throw new HttpError(409, "Das Album ist voll.");
    return { dinos: [...dinos, dino] };
  });
}

function patchDino(id, body) {
  const fields = readDino(body);
  return update(({ dinos }) => {
    find(dinos, id, "Den Dino");
    return { dinos: dinos.map((d) => (d.id === id ? { ...d, ...fields } : d)) };
  });
}

function addDeath({ by, cause }) {
  if (!CAUSES.some((c) => c.id === cause)) throw new HttpError(400, "Unbekannte Todesursache.");
  const death = { id: randomUUID(), cause, ...stamp(by) };
  return update(({ deaths }) => ({ deaths: [...deaths, death].slice(-MAX_DEATHS) }));
}

function removeDeath(id, { by }) {
  return update(({ deaths }) => {
    if (find(deaths, id, "Den Eintrag").by !== by) throw new HttpError(403, "Zurücknehmen kannst du nur deine eigenen Tode.");
    return { deaths: deaths.filter((d) => d.id !== id) };
  });
}

// Timer und Dinos gehören der ganzen Runde, löschen darf sie jeder
const removeFrom = (field, id, what) =>
  update((data) => {
    find(data[field], id, what);
    return { [field]: data[field].filter((x) => x.id !== id) };
  });

export default async (req) => {
  try {
    if (req.method === "GET") return respond(200, (await load()).data);
    if (!["POST", "PATCH", "PUT", "DELETE"].includes(req.method)) throw new HttpError(405, "Methode nicht erlaubt");

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") throw new HttpError(400, "Ungültiges JSON");
    if (!isPlayer(body.by)) throw new HttpError(400, "Bitte zuerst einen Spieler wählen.");

    const params = new URL(req.url).searchParams;
    if (req.method === "PUT") {
      if (params.has("role")) return respond(200, await takeRole(params.get("role"), body));
      if (params.has("check")) return respond(200, await check(params.get("check"), body));
      if (params.has("milestone")) return respond(200, await setMilestone(params.get("milestone"), body));
      if (params.has("quest")) return respond(200, await setQuest(params.get("quest"), body));
      if (params.has("help")) return respond(200, await setHelp(params.get("help"), body));
      if (params.has("gear")) return respond(200, await setGear(params.get("gear"), body));
      throw new HttpError(400, "Keine Änderung angegeben.");
    }
    if (params.has("timer")) {
      if (req.method === "POST") return respond(201, await addTimer(body));
      if (req.method === "DELETE") return respond(200, await removeFrom("timers", params.get("timer"), "Den Timer"));
      throw new HttpError(405, "Methode nicht erlaubt");
    }
    if (params.has("dino")) {
      if (req.method === "POST") return respond(201, await addDino(body));
      if (req.method === "PATCH") return respond(200, await patchDino(params.get("dino"), body));
      return respond(200, await removeFrom("dinos", params.get("dino"), "Den Dino"));
    }
    if (params.has("death")) {
      if (req.method === "POST") return respond(201, await addDeath(body));
      if (req.method === "DELETE") return respond(200, await removeDeath(params.get("death"), body));
      throw new HttpError(405, "Methode nicht erlaubt");
    }

    const id = params.get("id");
    if (req.method === "POST") return respond(201, await create(body));
    if (req.method === "PATCH") return respond(200, await patch(id, body));
    return respond(200, await remove(id, body));
  } catch (err) {
    if (err instanceof HttpError) return json(err.status, { error: err.message });
    console.error(err);
    return json(500, { error: "Da ist etwas schiefgelaufen." });
  }
};

export const config = { path: "/api/ark" };
