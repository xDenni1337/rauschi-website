// Verwaltung des ARK-Plans, nur mit Admin-Session (Seite /admin/ark/).
//   GET /api/admin/ark              -> Rollen, Spieler, Namen aus dem Spiel und Zustand der Server-Verbindung
//   GET /api/admin/ark?log          -> alles bisher vom Spielserver Gesammelte als Textdatei
//   PUT /api/admin/ark?role=...     -> { player } Rolle zuteilen, { player: null } wegnehmen
//   PUT /api/admin/ark?player=...   -> { kicked } aus dem Plan nehmen oder wieder hereinlassen
//   PUT /api/admin/ark?name=...     -> { player } Name im Spiel zuordnen, "none" = ignorieren, null = offen
//   PUT /api/admin/ark?alias=...    -> { aliases } alle Spielnamen eines Mitglieds, auch im Voraus
//   PUT /api/admin/ark?code         -> { code } gemeinsamen Zugangscode festlegen, null = offen für alle
//   POST /api/admin/ark?member      -> { name } Mitglied hinzufügen
//   PATCH /api/admin/ark?member=... -> { name } umbenennen, DELETE löscht es
//   POST /api/admin/ark             -> Verbindung zum Spielserver testen, liefert dessen Antworten im Klartext
import { ROLES } from "../../assets/js/ark-plan.mjs";
import { randomUUID } from "node:crypto";
import { setCode } from "../lib/ark-access.mjs";
import { askServer, assignName, matchNames, serverConfig, setAliases } from "../lib/ark-server.mjs";
import { logDays, readDay, readSessions } from "../lib/ark-verlauf.mjs";
import { HttpError, MAX_MEMBERS, failure, isMember, load, update } from "../lib/ark-store.mjs";
import { isAdmin, json, unauthorized } from "../lib/auth.mjs";

const dropHelp = (help, player) =>
  Object.fromEntries(Object.entries(help).filter(([, h]) => h.by !== player)
    .map(([key, h]) => [key, h.helper === player ? { ...h, helper: null } : h]));

function setRole(roleId, { player }) {
  if (!ROLES.some((r) => r.id === roleId)) throw new HttpError(400, "Unbekannte Rolle.");
  return update((data) => {
    const { roles, help, kicked } = data;
    if (player !== null && !isMember(data, player)) throw new HttpError(400, "Unbekannter Spieler.");
    if (player && kicked[player]) throw new HttpError(400, "Die Person ist gerade nicht im Plan dabei.");
    if ((roles[roleId] ?? null) === player) return {};
    // Wer die Rolle verliert oder wechselt, dessen Hilferufe passen nicht mehr
    let nextHelp = help;
    for (const id of [roles[roleId], player]) {
      if (id) nextHelp = Object.fromEntries(Object.entries(nextHelp).filter(([, h]) => h.by !== id));
    }
    const others = Object.entries(roles).filter(([role, holder]) => role !== roleId && holder !== player);
    return { roles: { ...Object.fromEntries(others), ...(player ? { [roleId]: player } : {}) }, help: nextHelp };
  });
}

function setKicked(player, { kicked: out }) {
  if (typeof out !== "boolean") throw new HttpError(400, "Keine Änderung angegeben.");
  return update((data) => {
    if (!isMember(data, player)) throw new HttpError(400, "Unbekannter Spieler.");
    const { [player]: old, ...rest } = data.kicked;
    if (!out) return { kicked: rest };
    return { ...release(data, player), kicked: { ...rest, [player]: old ?? { at: new Date().toISOString() } } };
  });
}

// Alles freigeben, was jemand gerade innehat. Geschafftes, Tode und Dinos bleiben stehen.
const release = ({ roles, help, tasks, gear }, player) => ({
  roles: Object.fromEntries(Object.entries(roles).filter(([, holder]) => holder !== player)),
  help: dropHelp(help, player),
  // Offene Extra-Aufgaben kann danach jemand anderes übernehmen
  tasks: tasks.map((t) => (t.assignee === player && !t.doneAt ? { ...t, assignee: null } : t)),
  gear: Object.fromEntries(Object.entries(gear).map(([key, { who, ...g }]) => [key, who === player || !who ? g : { ...g, who }])),
});

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

function readName(value, members, id) {
  const name = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (!name) throw new HttpError(400, "Bitte einen Namen eingeben.");
  if (name.length > 20) throw new HttpError(400, "Höchstens 20 Zeichen.");
  if (members.some((m) => m.id !== id && same(m.name, name))) throw new HttpError(409, `${name} gibt es schon.`);
  return name;
}

function addMember(body) {
  return update(({ members, former }) => {
    const name = readName(body.name, members);
    if (members.length >= MAX_MEMBERS) throw new HttpError(409, `Mehr als ${MAX_MEMBERS} Mitglieder gehen nicht.`);
    const free = (color) => !members.some((m) => m.color === color);
    // Wer schon einmal dabei war, bekommt Tode, Dinos und Erfolge zurück
    const old = former.find((m) => same(m.name, name));
    const color = old && free(old.color) ? old.color : Array.from({ length: MAX_MEMBERS }, (_, i) => i + 1).find(free);
    return {
      members: [...members, { id: old?.id ?? `m-${randomUUID().slice(0, 8)}`, name, color }],
      former: former.filter((m) => m !== old),
    };
  });
}

function renameMember(id, body) {
  return update((data) => {
    if (!isMember(data, id)) throw new HttpError(404, "Das Mitglied gibt es nicht mehr.");
    const name = readName(body.name, data.members, id);
    return { members: data.members.map((m) => (m.id === id ? { ...m, name } : m)) };
  });
}

function removeMember(id) {
  return update((data) => {
    const member = data.members.find((m) => m.id === id);
    if (!member) throw new HttpError(404, "Das Mitglied gibt es nicht mehr.");
    if (data.members.length === 1) throw new HttpError(409, "Mindestens ein Mitglied muss bleiben.");
    const { [id]: old, ...kicked } = data.kicked;
    return { ...release(data, id), kicked, members: data.members.filter((m) => m !== member), former: [...data.former, member] };
  });
}

async function changeAliases(id, { aliases }) {
  const { data } = await load();
  if (!isMember(data, id)) throw new HttpError(404, "Das Mitglied gibt es nicht mehr.");
  if (!Array.isArray(aliases) || aliases.some((a) => typeof a !== "string")) throw new HttpError(400, "Keine Änderung angegeben.");
  const list = aliases.map((a) => a.trim()).filter(Boolean);
  if (list.length > 5) throw new HttpError(400, "Höchstens 5 Namen pro Person.");
  if (list.some((a) => a.length > 40)) throw new HttpError(400, "Höchstens 40 Zeichen pro Name.");
  const { names } = (await load("server")).data;
  for (const alias of list) {
    const key = alias.toLowerCase();
    const owner = Object.hasOwn(names, key) ? data.members.find((m) => m.id === names[key].player) : null;
    if (owner && owner.id !== id) throw new HttpError(409, `„${alias}“ gehört schon zu ${owner.name}.`);
  }
  await setAliases(id, list);
}

async function overview() {
  const [plan, server, access] = await Promise.all([load(), load("server"), load("zugang")]);
  const { status, okAt, checkedAt, logReady, online, names, pending, lines } = server.data;
  return json(200, {
    players: plan.data.members,
    roles: plan.data.roles,
    kicked: plan.data.kicked,
    code: access.data.code,
    server: {
      configured: Boolean(serverConfig()), status, okAt, checkedAt, logReady, lines,
      online: online.length,
      names: Object.entries(names).map(([key, n]) => ({
        key, ...n, waiting: pending.filter((e) => e.name.toLowerCase() === key).length,
      })),
    },
  });
}

async function test() {
  const config = serverConfig();
  if (!config) throw new HttpError(409, "Bei Netlify fehlen noch ARK_RCON_HOST, ARK_RCON_PORT oder ARK_RCON_PASSWORD.");
  try {
    // Nur ListPlayers: GetGameLog würde Einträge abholen, die dann beim Zählen fehlen
    const [players] = await askServer(config, ["ListPlayers"]);
    // Nach einem Fehler wartet die Abfrage länger, jetzt darf sie sofort wieder loslegen
    await update(() => ({ status: "neu", checkedAt: 0 }), "server");
    return json(200, { ok: true, players });
  } catch (err) {
    return json(200, { ok: false, code: err.code ?? "closed" });
  }
}

async function download() {
  const [days, sessions] = await Promise.all([logDays(), readSessions()]);
  const lines = (await Promise.all(days.map(readDay))).flat();
  const iso = (ms) => new Date(ms).toISOString();
  const text = [
    "# Protokoll: Zeit der Abfrage (UTC), Zeile des Servers", ...lines.map((l) => `${l.at}\t${l.text}`),
    "", "# Online: von, bis (UTC), Name", ...sessions.map((s) => `${iso(s.from)}\t${iso(s.to)}\t${s.name}`), "",
  ].join("\n");
  return new Response(text, { headers: {
    "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store",
    "Content-Disposition": 'attachment; filename="ark-protokoll.txt"',
  } });
}

export default async (req) => {
  if (!isAdmin(req)) return unauthorized();
  try {
    const params = new URL(req.url).searchParams;
    if (req.method === "GET") return params.has("log") ? await download() : await overview();
    const member = params.get("member");
    if (req.method === "POST" && member === null) return await test();
    if (member === null ? req.method !== "PUT" : !["POST", "PATCH", "DELETE"].includes(req.method)) {
      throw new HttpError(405, "Methode nicht erlaubt");
    }
    if (req.method === "DELETE") {
      await matchNames((await removeMember(member)).members);
      return await overview();
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") throw new HttpError(400, "Ungültiges JSON");
    if (member !== null) {
      const { members } = await (req.method === "POST" ? addMember(body) : renameMember(member, body));
      await matchNames(members);
    } else if (params.has("role")) await setRole(params.get("role"), body);
    else if (params.has("player")) await setKicked(params.get("player"), body);
    else if (params.has("code")) await setCode(body.code);
    else if (params.has("alias")) await changeAliases(params.get("alias"), body);
    else if (params.has("name")) {
      const key = params.get("name");
      const { player } = body;
      if (player !== null && player !== "none" && !isMember((await load()).data, player)) throw new HttpError(400, "Unbekannter Spieler.");
      if (!Object.hasOwn((await load("server")).data.names, key)) throw new HttpError(404, "Den Namen gibt es nicht.");
      await assignName(key, player);
    } else throw new HttpError(400, "Keine Änderung angegeben.");
    return await overview();
  } catch (err) {
    return failure(err);
  }
};

export const config = { path: "/api/admin/ark" };
