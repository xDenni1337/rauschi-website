// Verwaltung des ARK-Plans, nur mit Admin-Session (Seite /admin/ark/).
//   GET /api/admin/ark              -> Rollen, Spieler, Namen aus dem Spiel und Zustand der Server-Verbindung
//   PUT /api/admin/ark?role=...     -> { player } Rolle zuteilen, { player: null } wegnehmen
//   PUT /api/admin/ark?player=...   -> { kicked } aus dem Plan nehmen oder wieder hereinlassen
//   PUT /api/admin/ark?name=...     -> { player } Name im Spiel zuordnen, "none" = ignorieren, null = offen
//   POST /api/admin/ark             -> Verbindung zum Spielserver testen, liefert dessen Antworten im Klartext
import { ROLES } from "../../assets/js/ark-plan.mjs";
import { askServer, assignName, serverConfig } from "../lib/ark-server.mjs";
import { HttpError, PLAYERS, failure, load, update } from "../lib/ark-store.mjs";
import { isAdmin, json, unauthorized } from "../lib/auth.mjs";

const isPlayer = (id) => PLAYERS.some((p) => p.id === id);
const dropHelp = (help, player) =>
  Object.fromEntries(Object.entries(help).filter(([, h]) => h.by !== player)
    .map(([key, h]) => [key, h.helper === player ? { ...h, helper: null } : h]));

function setRole(roleId, { player }) {
  if (!ROLES.some((r) => r.id === roleId)) throw new HttpError(400, "Unbekannte Rolle.");
  if (player !== null && !isPlayer(player)) throw new HttpError(400, "Unbekannter Spieler.");
  return update(({ roles, help, kicked }) => {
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
  if (!isPlayer(player)) throw new HttpError(400, "Unbekannter Spieler.");
  if (typeof out !== "boolean") throw new HttpError(400, "Keine Änderung angegeben.");
  return update(({ roles, help, tasks, gear, kicked }) => {
    const { [player]: old, ...rest } = kicked;
    if (!out) return { kicked: rest };
    return {
      kicked: { ...rest, [player]: old ?? { at: new Date().toISOString() } },
      roles: Object.fromEntries(Object.entries(roles).filter(([, holder]) => holder !== player)),
      help: dropHelp(help, player),
      // Offene Extra-Aufgaben kann danach jemand anderes übernehmen
      tasks: tasks.map((t) => (t.assignee === player && !t.doneAt ? { ...t, assignee: null } : t)),
      gear: Object.fromEntries(Object.entries(gear).map(([key, { who, ...g }]) => [key, who === player || !who ? g : { ...g, who }])),
    };
  });
}

async function overview() {
  const [plan, server] = await Promise.all([load(), load("server")]);
  const { status, okAt, checkedAt, logReady, online, names, pending } = server.data;
  return json(200, {
    players: PLAYERS,
    roles: plan.data.roles,
    kicked: plan.data.kicked,
    server: {
      configured: Boolean(serverConfig()), status, okAt, checkedAt, logReady,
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

export default async (req) => {
  if (!isAdmin(req)) return unauthorized();
  try {
    if (req.method === "GET") return await overview();
    if (req.method === "POST") return await test();
    if (req.method !== "PUT") throw new HttpError(405, "Methode nicht erlaubt");
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") throw new HttpError(400, "Ungültiges JSON");
    const params = new URL(req.url).searchParams;
    if (params.has("role")) await setRole(params.get("role"), body);
    else if (params.has("player")) await setKicked(params.get("player"), body);
    else if (params.has("name")) {
      const key = params.get("name");
      const { player } = body;
      if (player !== null && player !== "none" && !isPlayer(player)) throw new HttpError(400, "Unbekannter Spieler.");
      if (!Object.hasOwn((await load("server")).data.names, key)) throw new HttpError(404, "Den Namen gibt es nicht.");
      await assignName(key, player);
    } else throw new HttpError(400, "Keine Änderung angegeben.");
    return await overview();
  } catch (err) {
    return failure(err);
  }
};

export const config = { path: "/api/admin/ark" };
