// Verbindet den Plan mit dem ARK-Server: Wer ist online, wer ist gestorben, wer hat was gezähmt?
// Braucht die Netlify-Variablen ARK_RCON_HOST, ARK_RCON_PORT und ARK_RCON_PASSWORD (Admin-Passwort).
// Gefragt wird höchstens alle CHECK_MS, solange jemand die Seite offen hat, sonst jede Minute (ark-sammeln.mjs).
import { createHash } from "node:crypto";
import { HttpError, isMember, load, save, update } from "./ark-store.mjs";
import { rcon } from "./rcon.mjs";
import { queryRules } from "./steam-query.mjs";
import { keepLines, keepOnline, logDays, readDay } from "./ark-verlauf.mjs";

const CHECK_MS = 9000;
const RETRY_MS = 60000; // nach einem Fehler seltener fragen
const IDLE_MS = 5 * 60000 - 10000; // ohne offene Seite und ohne Spieler reicht das, spart Netlify-Credits
// Erhöhen, wenn parseLine() neue Tode oder Zähmungen versteht: Dann wird das gesammelte Protokoll einmal nachgelesen
const PARSER = 1;
const MAX_SEEN = 400; // der Server hält höchstens 100 Zeilen auf einmal bereit
const MAX_NEWS = 30;
const MAX_LINES = 30;
const MAX_PENDING = 200;
const MAX_NAMES = 60;
const MAX_DINOS = 300;
const MAX_DEATHS = 2000;

const env = (name) => (globalThis.Netlify?.env?.get?.(name) ?? process.env[name] ?? "").trim();

export function serverConfig() {
  const config = { host: env("ARK_RCON_HOST"), port: Number(env("ARK_RCON_PORT")), password: env("ARK_RCON_PASSWORD") };
  return config.host && config.port > 0 && config.port < 65536 && config.password ? config : null;
}

export const askServer = (config, commands = ["ListPlayers", "GetGameLog"]) => rcon(config, commands);

// Tag im Spiel oder null. Bei GPORTAL hat die Steam-Abfrage dieselbe Portnummer wie RCON, nur über UDP
async function askDay({ host, port }) {
  try {
    const day = Number((await queryRules({ host, port })).DayTime_s);
    return Number.isInteger(day) && day > 0 ? day : null;
  } catch {
    return null;
  }
}

// ---------- Antworten lesen ----------

// "0. Malte, 76561198000000000" je Zeile, sonst "No Players Connected"
export function parsePlayers(text) {
  return [...text.matchAll(/^\s*\d+\.\s+(.+),\s*\S+\s*$/gm)].map((m) => m[1].trim());
}

const clean = (line) => line.replace(/<[^>]*>/g, "").trim();
// Beim Freischalten von Cheats steht das Admin-Passwort in der Zeile
const shown = (line) => clean(line).replace(/(enablecheats)\b.*/i, "$1 …").slice(0, 500);
const isReply = (line) => /^Server received/i.test(line); // "Server received, But no response!!"

const splitLog = (text) => text.split("\n").filter((line) => line.trim() && !isReply(line.trim()));

const TRIBE_TIME = /\bDay (\d+), (\d\d):(\d\d):\d\d/;

// Eine Protokollzeile, je nach Server mit oder ohne Klammern und Zeit davor, zum Beispiel
// Die Sprache hängt vom Server ab. Deutsch ist nur drin, soweit echte Zeilen vorlagen, der Rest steht in der Admin-Ansicht.
//   [2026.12.22-22.26.31:465][465]2026.12.22_22.26.31: Den - Level 6 (Stamm von Den) wurde von eine/einen Dilophosaur - Level 125 () getötet!
//   [2017.02.13-20.31.00:205][486]2017.02.13_20.31.00: Baltes - Lvl 67 (Tribe of Baltes) was killed by a Argentavis - Lvl 30 ()!
export function parseLine(raw, now = Date.now()) {
  const m = clean(raw).match(/^(?:\[[^\]]*\]\s*)*(?:(\d{4})[.-](\d\d)[.-](\d\d)[_T -]+(\d\d)[.:](\d\d)[.:](\d\d)(?:[.:]\d+)?\s*:?\s*)?(.+)$/);
  if (!m) return null;
  const text = m[7].trim();
  // Die Uhr des Servers kann in einer anderen Zeitzone laufen, dann gilt die Uhrzeit der Abfrage
  const time = Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]);
  const at = new Date(!m[1] || time > now + 60000 || time < now - 48 * 3600000 ? now : time).toISOString();
  // Der Server gibt jede Zeile nur einmal heraus. Ohne Zeit unterscheidet die Abfrage gleiche Zeilen
  const base = { id: createHash("sha256").update(`${m[1] ? m.slice(1, 7).join("") : now} ${text}`).digest("hex").slice(0, 20), at };

  // Das Stammesprotokoll meldet Tode und Zähmungen noch einmal, neu ist darin nur, was Dinos zerstören
  //   Stamm fatcocs, ID 1191364899: Day 20, 13:37:20: Ichthyornis - Level 50 zerst?rte dein(e) 'Lagerfeuer (Verschlossen) '!)
  let x = text.match(/: (.+) - Level (\d+) zerst\S{1,4}rte dein\(e\) '(.+?)(?: \([^()]*\))? *'!\)?$/);
  if (TRIBE_TIME.test(text)) {
    return x ? { ...base, kind: "wreck", name: null, killer: x[1].replace(/^.*\bDay \d+, [\d:]+: /, ""), killerLevel: Number(x[2]), item: x[3] } : null;
  }

  x = text.match(/^(.+) (joined|left) this ARK!$/);
  if (x) return { ...base, kind: x[2] === "joined" ? "join" : "leave", name: x[1] };

  x = text.match(/^(?:(.+) of )?Tribe (.*?) ?Tamed an? (.+) - Lvl (\d+) \(([^()]*)\)!$/) ?? null;
  if (x) return { ...base, kind: "tame", name: x[1] ?? null, species: (x[5] || x[3]).replace(/^Baby /, ""), level: Number(x[4]) };
  x = text.match(/^(.+) Tamed an? (.+) - Lvl (\d+) \(([^()]*)\)!$/);
  if (x) return { ...base, kind: "tame", name: x[1], species: (x[4] || x[2]).replace(/^Baby /, ""), level: Number(x[3]) };

  x = text.match(/^(.+) (ist diesem ARK beigetreten|hat diesen ARK verlassen)!$/);
  if (x) return { ...base, kind: x[2].startsWith("ist") ? "join" : "leave", name: x[1] };

  // Umlaute kommen vom Server als Fragezeichen an, deshalb sind sie hier offen gelassen
  // Mimo von Stamm  hat eine/einen Dilophosaur - Level 104 (Dilophosaur) gez?hmt!
  x = text.match(/^(?:(.+) von )?Stamm (?:.*? )?hat ein(?:e\/einen)? (.+) - Level (\d+) \(([^()]*)\) gez\S{1,4}hmt!$/);
  if (x) return { ...base, kind: "tame", name: x[1] ?? null, species: x[4] || x[2], level: Number(x[3]) };
  const ending = String.raw`(?: was killed(?: by (?:an? )?(.+?)(?: - Lvl (\d+).*)?)?| wurde(?: von (?:ein(?:e/einen)? )?(.+?)(?: - Level (\d+).*)?)? get\S{1,4}tet)!(?: \[KillerSID: \d+\])?$`;
  const killer = (y, i) => ({ killer: y[i] ?? y[i + 2] ?? null, killerLevel: Number(y[i + 1] ?? y[i + 3]) || null });
  // Dinos haben zwei Klammern: Art und Stamm
  x = text.match(new RegExp(String.raw`^(.+) - (?:Lvl|Level) (\d+) \(([^()]+)\) \([^()]*\)${ending}`));
  if (x) return { ...base, kind: "dinodeath", name: null, dino: x[1], level: Number(x[2]), species: x[3], ...killer(x, 4) };
  x = text.match(new RegExp(String.raw`^(.+) - (?:Lvl|Level) (\d+)(?: \([^()]*\))?${ending}`));
  if (x) return { ...base, kind: "death", name: x[1], level: Number(x[2]), ...killer(x, 3) };
  return null;
}

// Uhrzeit im Spiel aus dem Stammesprotokoll oder einem Admin-Befehl, sonst null
//   2026.12.27_11.49.33: AdminCmd: settimeofday 08:00 (Spielername: …)
export function parseClock(raw, now = Date.now()) {
  const m = clean(raw).match(/(\d{4})\.(\d\d)\.(\d\d)_(\d\d)\.(\d\d)\.(\d\d): (.+)$/);
  if (!m) return null;
  const at = Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]);
  if (at > now + 60000 || at < now - 3600000) return null;
  const tribe = m[7].match(TRIBE_TIME);
  const time = tribe ? tribe.slice(2) : m[7].match(/^AdminCmd: settimeofday (\d\d?):(\d\d)/i)?.slice(1);
  if (!time) return null;
  return { day: tribe ? Number(tribe[1]) : null, clock: { at: Math.min(at, now), minute: Number(time[0]) * 60 + Number(time[1]) } };
}

// Mirko und Lukas sollen auch Mirco und Lucas sein
const plain = (name) => name.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "").replaceAll("k", "c");
export function guess(name, members) {
  const hits = members.filter((m) => plain(m.name).length > 2 && plain(name).includes(plain(m.name)));
  return hits.length === 1 ? hits[0].id : null;
}

// ---------- Stand fortschreiben ----------

// Tode und Zähmungen in den Plan übernehmen. Die id kommt aus der Protokollzeile, doppelt zählt also nichts.
function record(events) {
  return ({ deaths, dinos }) => {
    const isNew = (list) => (e) => !list.some((x) => x.id === e.id);
    const newDeaths = events.filter((e) => e.kind === "death").filter(isNew(deaths))
      .map((e) => ({ id: e.id, by: e.player, at: e.at, cause: e.killer ? "gefressen" : "unbekannt", killer: e.killer, auto: true }));
    const newDinos = events.filter((e) => e.kind === "tame").filter(isNew(dinos))
      .map((e) => ({ id: e.id, by: e.player, at: e.at, name: e.species.slice(0, 40), species: e.species.slice(0, 40), level: e.level, owner: e.player, auto: true }));
    return {
      deaths: [...deaths, ...newDeaths].slice(-MAX_DEATHS),
      dinos: [...dinos, ...newDinos.slice(0, Math.max(0, MAX_DINOS - dinos.length))],
    };
  };
}

// Springt der Tag zwischen zwei kurz aufeinanderfolgenden Abfragen weiter, war dazwischen Mitternacht
const MAX_DAY_GAP_MS = 45000;
function dayChanges(data, day, now) {
  if (day === null) return {};
  const midnight = data.day !== null && day === data.day + 1 && now - data.dayAt < MAX_DAY_GAP_MS;
  return { day, dayAt: now, ...(midnight ? { clock: { at: Math.round((now + data.dayAt) / 2), minute: 0 } } : {}) };
}

// missed: Einträge aus dem gesammelten Protokoll, falls parseLine() sie früher noch nicht kannte
export function digest(data, plan, [playersText, logText], day = null, now = Date.now(), missed = []) {
  const names = { ...data.names };
  const who = (name) => {
    const key = name.toLowerCase();
    if (!Object.hasOwn(names, key)) {
      if (Object.keys(names).length >= MAX_NAMES) return null;
      names[key] = { name, player: guess(name, plan.members) };
    }
    return names[key].player;
  };

  const online = parsePlayers(playersText).map((name) => ({
    name,
    player: who(name),
    since: data.online.find((x) => x.name === name)?.since ?? new Date(now).toISOString(),
  }));

  const lines = splitLog(logText);
  const isNew = (e) => e && !data.seen.includes(e.id);
  const withPlayer = (e) => ({ ...e, player: e.name === null ? null : who(e.name) });
  const events = lines.map((line) => parseLine(line, now)).filter(isNew).map(withPlayer);
  const late = missed.filter((e) => isNew(e) && !events.some((x) => x.id === e.id)).map(withPlayer);

  const time = lines.map((line) => parseClock(line, now)).findLast(Boolean);

  const counted = [...late, ...events].filter((e) => e.kind === "death" || e.kind === "tame");
  // Zähmungen ohne Namen gehören dem ganzen Stamm, sonst muss erst klar sein, wer das ist
  const known = counted.filter((e) => e.name === null || isMember(plan, e.player));
  const unknown = counted.filter((e) => e.name !== null && e.player === null);
  const news = events.filter((e) => ["join", "leave", "dinodeath", "wreck"].includes(e.kind) && e.player !== "none")
    .map(({ id, at, kind, name, player, dino, species, killer, item }) => ({ id, at, kind, name, player, dino, species, killer, item }));

  return {
    known,
    changes: {
      status: "ok", okAt: now, names, online, ...dayChanges(data, day, now),
      ...(time ? { clock: time.clock, ...(time.day ? { day: time.day, dayAt: now } : {}) } : {}),
      logReady: data.logReady || lines.length > 0,
      parser: PARSER,
      seen: [...data.seen, ...[...late, ...events].map((e) => e.id)].slice(-MAX_SEEN),
      pending: [...data.pending, ...unknown].slice(-MAX_PENDING),
      news: [...data.news, ...news].slice(-MAX_NEWS),
      lines: [...data.lines, ...lines.map((line) => ({ at: new Date(now).toISOString(), text: shown(line), known: parseLine(line, now) !== null }))].slice(-MAX_LINES),
    },
  };
}

// Fragt den Server, falls es wieder so weit ist. Bei mehreren offenen Seiten übernimmt das nur eine.
export async function checkServer() {
  const config = serverConfig();
  if (!config) return;
  const current = await load("server");
  const wait = ["ok", "neu"].includes(current.data.status) ? CHECK_MS : RETRY_MS;
  if (Date.now() - current.data.checkedAt < wait) return;
  if (!(await save(current, { checkedAt: Date.now() }, "server"))) return;

  let replies;
  let day;
  try {
    [replies, day] = await Promise.all([askServer(config), askDay(config)]);
  } catch (err) {
    await update(() => ({ status: err.code ?? "closed", online: [] }), "server");
    return;
  }
  await keep(replies, Date.now()).catch((err) => console.error("Verlauf:", err));
  // Erst in den Plan, dann als gelesen markieren: Bricht es dazwischen ab, geht nichts verloren
  const plan = (await load()).data;
  const missed = current.data.parser === PARSER ? [] : await collected();
  const { known } = digest((await load("server")).data, plan, replies, null, Date.now(), missed);
  if (known.length) await update(record(known));
  await update((data) => digest(data, plan, replies, day, Date.now(), missed).changes, "server");
}

// Alle Tode und Zähmungen aus dem gesammelten Protokoll
async function collected() {
  const lines = (await Promise.all((await logDays()).map(readDay))).flat();
  return lines.map((line) => parseLine(line.text, Date.parse(line.at))).filter((e) => e?.kind === "death" || e?.kind === "tame");
}

// Zuerst die Rohdaten sichern: Was danach schiefgeht, lässt sich daraus nachrechnen
async function keep([playersText, logText], now) {
  const lines = splitLog(logText);
  const joins = new Map(lines.map((line) => parseLine(line, now)).filter((e) => e?.kind === "join").map((e) => [e.name, Date.parse(e.at)]));
  await Promise.all([keepLines(lines.map(shown), now), keepOnline(parsePlayers(playersText), now, joins)]);
}

// Regelmäßige Abfrage ohne offene Seite
export async function collect() {
  const { status, online, checkedAt } = (await load("server")).data;
  if (status === "ok" && !online.length && Date.now() - checkedAt < IDLE_MS) return;
  await checkServer();
}

// Jemand hat im Spiel auf die Uhr geschaut
export const setClock = (minute) => update(() => ({ clock: { at: Date.now(), minute } }), "server");

// Der Admin ordnet einem Namen aus dem Spiel einen Spieler zu
export async function assignName(key, player) {
  await applyNames((names) => ({ ...names, [key]: { ...names[key], player } }));
}

// Alle Spielnamen eines Mitglieds auf einmal festlegen, auch solche, die noch nie auf dem Server waren.
// Namen mit Komma passen nicht in das Feld, die bleiben unberührt.
export async function setAliases(player, aliases) {
  const wanted = new Map(aliases.map((name) => [name.toLowerCase(), name]));
  await applyNames((names) => {
    const next = {};
    for (const [key, n] of Object.entries(names)) {
      if (wanted.has(key) || n.player !== player || n.name.includes(",")) next[key] = n;
      else if (!n.typed) next[key] = { ...n, player: null }; // war schon auf dem Server, wird wieder offen
    }
    for (const [key, name] of wanted) next[key] = Object.hasOwn(next, key) ? { ...next[key], player } : { name, player, typed: true };
    if (Object.keys(next).length > MAX_NAMES) throw new HttpError(409, `Mehr als ${MAX_NAMES} Spielnamen gehen nicht.`);
    return next;
  });
}

// Neue Zuordnung speichern und überall nachziehen, wo der Name schon vorkommt
async function applyNames(change) {
  let waiting = [];
  await update((data) => {
    const names = change(data.names);
    const who = (name) => names[name.toLowerCase()]?.player ?? null;
    const assign = (x) => (x.name ? { ...x, player: who(x.name) } : x);
    waiting = data.pending.map(assign).filter((e) => e.player);
    return {
      names,
      online: data.online.map(assign),
      news: data.news.map(assign),
      pending: data.pending.filter((e) => !who(e.name)),
    };
  }, "server");
  const known = waiting.filter((e) => e.player !== "none");
  if (known.length) await update(record(known));
}

// Nach einer Änderung an den Mitgliedern: Namen von Gelöschten freigeben, offene neu zuordnen
export async function matchNames(members) {
  const { names } = (await load("server")).data;
  for (const [key, n] of Object.entries(names)) {
    if (n.player === "none") continue;
    const known = members.some((m) => m.id === n.player);
    const player = known ? n.player : guess(n.name, members);
    if (player !== n.player) await assignName(key, player);
  }
}

// Das dürfen alle sehen. Adresse und Passwort sind nirgends dabei.
export function publicServer(data) {
  if (!serverConfig()) return null;
  const { rev, okAt, status, logReady, online, news, day, clock } = data;
  return { rev, okAt, status, logReady, online, news, day, clock };
}
