// Gemeinsame Aufgabenliste für die ARK-Runde (Seite /ark/).
// Hat der Admin einen Zugangscode gesetzt, geht ohne ihn nichts (netlify/lib/ark-access.mjs), sonst ist der Plan offen.
// "by" sagt nur, wer man auf der Seite ist.
//   POST   /api/ark?code    -> { code } Zugang für dieses Gerät, setzt ein Cookie
// Gespeichert über netlify/lib/ark-store.mjs.
//   GET    /api/ark         -> { rev, now, players, tasks, roles, checks, milestones, quests, help,
//                                helped, timers, dinos, deaths, gear }, now = Uhrzeit des Servers
//   GET    /api/ark?stats   -> Tode, Zähmungen, Verluste und Online-Zeiten (netlify/lib/ark-statistik.mjs)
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
//   PUT    /api/ark?clock         -> { by, minute } Uhrzeit im Spiel stellen, Minuten seit Mitternacht
//   POST   /api/ark?timer         -> { by, kind, title, minutes }, DELETE ?timer=id -> { by }
//   POST   /api/ark?dino          -> { by, name, species, level, owner }, PATCH und DELETE mit ?dino=id
//   POST   /api/ark?death         -> { by, cause }, DELETE ?death=id -> { by } eigenen Tod zurücknehmen,
//                                    PATCH ?death=id -> { by, cause } Grund nachtragen
// GET fragt nebenbei den Spielserver ab (netlify/lib/ark-server.mjs), Ergebnis in "server".
// Rollen zuteilen und Spieler herausnehmen: netlify/functions/ark-admin.mjs
import { randomUUID } from "node:crypto";
import { enter, mayEnter } from "../lib/ark-access.mjs";
import { checkServer, publicServer, setClock } from "../lib/ark-server.mjs";
import { statistics } from "../lib/ark-statistik.mjs";
import { HttpError, failure, isMember, load, update } from "../lib/ark-store.mjs";
import { json } from "../lib/auth.mjs";
import { MILESTONES, QUESTS, ROLES, currentIndex, lookup, openCount } from "../../assets/js/ark-plan.mjs";
import { CAUSES, MAX_TIMER_MINUTES, TIMER_KINDS, gearNeed, lookupGear } from "../../assets/js/ark-extras.mjs";

const MAX_TASKS = 500;
const MAX_TITLE = 140;
const MAX_TIMERS = 40;
const MAX_DINOS = 300;
const MAX_DEATHS = 2000;
const KEEP_TIMER_MS = 12 * 60 * 60 * 1000; // abgelaufene Timer verschwinden danach von selbst

const active = (data) => data.members.filter((m) => !data.kicked[m.id]);

// players = wer gerade mitspielt, everyone = auch herausgenommene und gelöschte
const respond = (status, data) =>
  json(status, { players: active(data), everyone: [...data.members, ...data.former], now: new Date().toISOString(), ...data });

// Jede Änderung prüft, ob die Person noch dabei ist und niemand zugeteilt wird, der es nicht ist
const updateFor = (by, change, target) =>
  update((data) => {
    const isActive = (id) => active(data).some((m) => m.id === id);
    if (!isActive(by)) throw new HttpError(403, "Du bist gerade nicht im Plan dabei. Frag Denni.");
    if (![target ?? []].flat().every(isActive)) throw new HttpError(400, "Die Person ist gerade nicht im Plan dabei.");
    return change(data);
  });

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

  const added = (assignees.length ? assignees : [null]).map((assignee) => ({
    id: randomUUID(),
    title,
    assignee,
    createdBy: body.by,
    createdAt: new Date().toISOString(),
    doneAt: null,
  }));
  return updateFor(body.by, ({ tasks }) => {
    if (tasks.length + added.length > MAX_TASKS) {
      throw new HttpError(409, "Die Liste ist voll. Bitte erst alte Aufgaben löschen.");
    }
    return { tasks: [...tasks, ...added] };
  }, assignees);
}

function patch(id, body) {
  return updateFor(body.by, ({ tasks }) => {
    const task = { ...find(tasks, id) };
    if ("done" in body) {
      if (task.assignee !== body.by) throw new HttpError(403, "Abhaken kann nur, wer die Aufgabe hat.");
      task.doneAt = body.done ? new Date().toISOString() : null;
    } else if ("assignee" in body) {
      requireAccess(task, body.by);
      if (body.assignee !== null && typeof body.assignee !== "string") throw new HttpError(400, "Unbekannter Spieler.");
      if (task.assignee !== body.assignee) task.doneAt = null;
      task.assignee = body.assignee;
    } else {
      throw new HttpError(400, "Keine Änderung angegeben.");
    }
    return { tasks: tasks.map((t) => (t.id === id ? task : t)) };
  }, body.assignee);
}

function remove(id, body) {
  return updateFor(body.by, ({ tasks }) => {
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
  return updateFor(by, ({ roles, help, members }) => {
    const holder = roles[roleId];
    if (holder && holder !== by) {
      throw new HttpError(409, `Die Rolle hat schon ${members.find((m) => m.id === holder)?.name}.`);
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
  return updateFor(by, ({ roles, checks, milestones, help, helped }) => {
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
  return updateFor(by, ({ quests }) => ({
    quests: done ? { ...quests, [id]: quests[id] ?? stamp(by) } : without(quests, id),
  }));
}

function setHelp(key, { by, action }) {
  const entry = lookup(key);
  if (!entry) throw new HttpError(404, "Die Aufgabe gibt es nicht mehr. Bitte die Seite neu laden.");
  return updateFor(by, ({ roles, checks, milestones, help, helped }) => {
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
  return updateFor(by, ({ checks, milestones, help }) => {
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
  if (!("have" in body) && typeof body.who !== "string") throw new HttpError(400, "Keine Änderung angegeben.");
  return updateFor(body.by, (data) => {
    const next = "have" in body
      ? { have: wholeNumber(body.have, 0, gearNeed(entry.item, active(data).length), "Die Menge passt nicht.") }
      : { who: body.who };
    return { gear: { ...data.gear, [key]: { ...data.gear[key], ...next } } };
  }, "have" in body ? null : body.who);
}

function addTimer(body) {
  if (!TIMER_KINDS.some((k) => k.id === body.kind)) throw new HttpError(400, "Unbekannte Art von Timer.");
  const title = text(body.title, 60, "Bitte eintragen, wofür der Timer ist.");
  const minutes = wholeNumber(body.minutes, 1, MAX_TIMER_MINUTES, "Bitte eine Dauer zwischen 1 Minute und 72 Stunden eingeben.");
  const now = Date.now();
  const timer = { id: randomUUID(), kind: body.kind, title, ...stamp(body.by), endsAt: new Date(now + minutes * 60000).toISOString() };
  return updateFor(body.by, ({ timers }) => {
    const kept = timers.filter((t) => Date.parse(t.endsAt) > now - KEEP_TIMER_MS);
    if (kept.length >= MAX_TIMERS) throw new HttpError(409, "Es laufen schon sehr viele Timer. Bitte erst alte löschen.");
    return { timers: [...kept, timer] };
  });
}

function readDino(body) {
  if (body.owner !== null && typeof body.owner !== "string") throw new HttpError(400, "Unbekannter Spieler.");
  return {
    name: text(body.name, 40, "Bitte einen Namen eingeben."),
    species: text(body.species, 40, "Bitte die Art eingeben."),
    level: wholeNumber(body.level, 1, 999, "Bitte ein Level zwischen 1 und 999 eingeben."),
    owner: body.owner,
  };
}

function addDino(body) {
  const dino = { id: randomUUID(), ...readDino(body), ...stamp(body.by) };
  return updateFor(body.by, ({ dinos }) => {
    if (dinos.length >= MAX_DINOS) throw new HttpError(409, "Das Album ist voll.");
    return { dinos: [...dinos, dino] };
  }, dino.owner);
}

function patchDino(id, body) {
  const fields = readDino(body);
  return updateFor(body.by, ({ dinos }) => {
    find(dinos, id, "Den Dino");
    return { dinos: dinos.map((d) => (d.id === id ? { ...d, ...fields } : d)) };
  }, fields.owner);
}

function addDeath({ by, cause }) {
  if (!CAUSES.some((c) => c.id === cause)) throw new HttpError(400, "Unbekannte Todesursache.");
  const death = { id: randomUUID(), cause, ...stamp(by) };
  return updateFor(by, ({ deaths }) => ({ deaths: [...deaths, death].slice(-MAX_DEATHS) }));
}

// Der Server meldet Ertrinken, Stürze und Hunger ohne Grund, den kann man selbst nachtragen
function patchDeath(id, { by, cause }) {
  if (!CAUSES.some((c) => c.id === cause)) throw new HttpError(400, "Unbekannte Todesursache.");
  return updateFor(by, ({ deaths }) => {
    if (find(deaths, id, "Den Eintrag").by !== by) throw new HttpError(403, "Das ist nicht dein Tod.");
    return { deaths: deaths.map((d) => (d.id === id ? { ...d, cause } : d)) };
  });
}

function removeDeath(id, { by }) {
  return updateFor(by, ({ deaths }) => {
    if (find(deaths, id, "Den Eintrag").by !== by) throw new HttpError(403, "Zurücknehmen kannst du nur deine eigenen Tode.");
    return { deaths: deaths.filter((d) => d.id !== id) };
  });
}

// Timer und Dinos gehören der ganzen Runde, löschen darf sie jeder
const removeFrom = (field, id, what, by) =>
  updateFor(by, (data) => {
    find(data[field], id, what);
    return { [field]: data[field].filter((x) => x.id !== id) };
  });

export default async (req) => {
  try {
    if (req.method === "POST" && new URL(req.url).searchParams.has("code")) {
      const cookie = await enter((await req.json().catch(() => null))?.code);
      return json(200, { ok: true }, cookie ? { "Set-Cookie": cookie } : {});
    }
    if (!(await mayEnter(req))) return json(401, { error: "Bitte zuerst den Zugangscode eingeben." });

    if (req.method === "GET" && new URL(req.url).searchParams.has("stats")) {
      return json(200, { now: new Date().toISOString(), ...(await statistics()) });
    }
    if (req.method === "GET") {
      // Ein Problem mit dem Spielserver darf den Plan nicht aufhalten
      await checkServer().catch((err) => console.error("Spielserver:", err));
      const [plan, server] = await Promise.all([load(), load("server")]);
      return respond(200, { ...plan.data, server: publicServer(server.data) });
    }
    if (!["POST", "PATCH", "PUT", "DELETE"].includes(req.method)) throw new HttpError(405, "Methode nicht erlaubt");

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") throw new HttpError(400, "Ungültiges JSON");
    if (typeof body.by !== "string" || !body.by) throw new HttpError(400, "Bitte zuerst einen Spieler wählen.");

    const params = new URL(req.url).searchParams;
    if (req.method === "PUT") {
      if (params.has("role")) return respond(200, await takeRole(params.get("role"), body));
      if (params.has("check")) return respond(200, await check(params.get("check"), body));
      if (params.has("milestone")) return respond(200, await setMilestone(params.get("milestone"), body));
      if (params.has("quest")) return respond(200, await setQuest(params.get("quest"), body));
      if (params.has("help")) return respond(200, await setHelp(params.get("help"), body));
      if (params.has("clock")) {
        const minute = wholeNumber(body.minute, 0, 1439, "Bitte eine Uhrzeit eingeben.");
        const plan = await updateFor(body.by, () => ({})); // prüft, ob die Person dabei ist
        return respond(200, { ...plan, server: publicServer(await setClock(minute)) });
      }
      if (params.has("gear")) return respond(200, await setGear(params.get("gear"), body));
      throw new HttpError(400, "Keine Änderung angegeben.");
    }
    if (params.has("timer")) {
      if (req.method === "POST") return respond(201, await addTimer(body));
      if (req.method === "DELETE") return respond(200, await removeFrom("timers", params.get("timer"), "Den Timer", body.by));
      throw new HttpError(405, "Methode nicht erlaubt");
    }
    if (params.has("dino")) {
      if (req.method === "POST") return respond(201, await addDino(body));
      if (req.method === "PATCH") return respond(200, await patchDino(params.get("dino"), body));
      return respond(200, await removeFrom("dinos", params.get("dino"), "Den Dino", body.by));
    }
    if (params.has("death")) {
      if (req.method === "POST") return respond(201, await addDeath(body));
      if (req.method === "PATCH") return respond(200, await patchDeath(params.get("death"), body));
      if (req.method === "DELETE") return respond(200, await removeDeath(params.get("death"), body));
      throw new HttpError(405, "Methode nicht erlaubt");
    }

    const id = params.get("id");
    if (req.method === "POST") return respond(201, await create(body));
    if (req.method === "PATCH") return respond(200, await patch(id, body));
    return respond(200, await remove(id, body));
  } catch (err) {
    return failure(err);
  }
};

export const config = { path: "/api/ark" };
