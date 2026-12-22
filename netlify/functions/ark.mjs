// Gemeinsame Aufgabenliste für die ARK-Runde (Seite /ark/).
// Ohne Login: Wer den Link kennt, kann mitmachen. "by" sagt nur, wer man auf der Seite ist.
// Gespeichert in Netlify Blobs, Store "ark", Schlüssel "aufgaben".
//   GET    /api/ark         -> { rev, players, tasks }
//   POST   /api/ark         -> { by, title, assignees: [...] } anlegen, je Spieler eine Aufgabe
//                              (leere Liste = noch nicht vergeben)
//   PATCH  /api/ark?id=...  -> { by, done } abhaken oder { by, assignee } zuordnen
//   DELETE /api/ark?id=...  -> { by } löschen
import { getStore } from "@netlify/blobs";
import { randomUUID } from "node:crypto";
import { json } from "../lib/auth.mjs";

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

const isPlayer = (id) => PLAYERS.some((p) => p.id === id);
const store = () => getStore({ name: "ark", consistency: "strong" });
const respond = (status, data) => json(status, { rev: data.rev, players: PLAYERS, tasks: data.tasks });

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
  return { data: entry?.data ?? { rev: 0, tasks: [] }, condition };
}

// Fünf Leute ändern gleichzeitig dieselbe Liste. Gespeichert wird deshalb nur, wenn sie seit dem
// Lesen unverändert ist, sonst wird die Änderung auf dem neuen Stand wiederholt.
async function update(change) {
  for (let i = 0; i < MAX_TRIES; i++) {
    const { data, condition } = await load();
    const next = { rev: data.rev + 1, tasks: change(data.tasks) };
    const { modified } = await store().setJSON(KEY, next, condition);
    if (modified) return next;
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 120 * (i + 1)));
  }
  throw new HttpError(503, "Gerade ist viel los, bitte nochmal versuchen.");
}

function find(tasks, id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) throw new HttpError(404, "Die Aufgabe gibt es nicht mehr.");
  return task;
}

// Ändern darf man eigene, selbst erstellte und noch nicht vergebene Aufgaben
function requireAccess(task, by) {
  if (task.assignee && task.assignee !== by && task.createdBy !== by) {
    throw new HttpError(403, "Das ist nicht deine Aufgabe.");
  }
}

function create(body) {
  const title = typeof body.title === "string" ? body.title.trim().replace(/\s+/g, " ") : "";
  if (!title) throw new HttpError(400, "Bitte eine Aufgabe eingeben.");
  if (title.length > MAX_TITLE) throw new HttpError(400, `Höchstens ${MAX_TITLE} Zeichen.`);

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
  return update((tasks) => {
    if (tasks.length + added.length > MAX_TASKS) {
      throw new HttpError(409, "Die Liste ist voll. Bitte erst alte Aufgaben löschen.");
    }
    return [...tasks, ...added];
  });
}

function patch(id, body) {
  return update((tasks) => {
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
    return tasks.map((t) => (t.id === id ? task : t));
  });
}

function remove(id, body) {
  return update((tasks) => {
    requireAccess(find(tasks, id), body.by);
    return tasks.filter((t) => t.id !== id);
  });
}

export default async (req) => {
  try {
    if (req.method === "GET") return respond(200, (await load()).data);
    if (!["POST", "PATCH", "DELETE"].includes(req.method)) throw new HttpError(405, "Methode nicht erlaubt");

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") throw new HttpError(400, "Ungültiges JSON");
    if (!isPlayer(body.by)) throw new HttpError(400, "Bitte zuerst einen Spieler wählen.");

    const id = new URL(req.url).searchParams.get("id");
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
