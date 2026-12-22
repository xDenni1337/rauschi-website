// Alles rund um den ARK-Plan, was keine Aufgabe ist: Boss-Check, Timer, Dino-Album, Todeszähler
// und Erfolge. Wie ark-plan.mjs von der Seite und von netlify/functions/ark.mjs genutzt.
import { MILESTONES, QUESTS, ROLES, lookup } from "./ark-plan.mjs";

// ---------- Boss-Check ----------

// need = benötigte Menge, each = Menge pro Mitspieler. role = wer sich darum kümmert, solange niemand anderes eingetragen ist.
// from = Aufgabe oder Meilenstein im Plan: Ist das abgehakt, zählt der Punkt von selbst als bereit.
const g = (id, title, role, { need = 1, each, from, how } = {}) => ({ id, title, role, need, each, from, how });

export const BOSSES = [
  {
    id: "brutmutter",
    milestone: "m4",
    name: "Brutmutter",
    level: 30,
    groups: {
      Artefakte: [
        g("hunter", "Artefakt des Jägers (Hunter)", "jaeger", { from: "m2", how: "Untere Südhöhle, 80,3 / 53,5" }),
        g("clever", "Artefakt des Klugen (Clever)", "zaehmer", { from: "m4.zaehmer.klug", how: "Zentralhöhle, 41,5 / 46,9" }),
        g("massive", "Artefakt des Massiven (Massive)", "jaeger", { from: "m4.jaeger.massiv", how: "Lavahöhle, 70,6 / 86,1" }),
      ],
      Dinos: [
        g("dinos", "Rexe oder Megatherien", "zuechter", { need: 8, from: "m4.zuechter.rexzucht", how: "8 bis 10 Stück" }),
        g("saettel", "Sättel für alle Boss-Dinos", "baumeister", { need: 8, from: "m4.baumeister.saettel" }),
      ],
      Ausrüstung: [
        g("stimulanzien", "Stimulanzien gegen die Betäubung", "zuechter", { from: "m4.zuechter.stimulanzien" }),
        g("suppe", "Calien-Suppen, je 2 pro Person", "zuechter", { each: 2, from: "m4.zuechter.suppe", how: "Die Arena ist warm" }),
        g("munition", "Schrotflinten und Munition für alle", "baumeister", { from: "m4.baumeister.munition" }),
      ],
    },
  },
  {
    id: "megapithecus",
    milestone: "m5",
    name: "Megapithecus",
    level: 45,
    groups: {
      Artefakte: [
        g("pack", "Artefakt des Rudels (Pack)", "jaeger", { from: "m5.jaeger.pack", how: "Obere Südhöhle, 68,3 / 56,1" }),
        g("devourer", "Artefakt des Verschlingers (Devourer)", "jaeger", { from: "m5.jaeger.devourer", how: "Raubtierinsel, 14,7 / 85,4" }),
        g("brute", "Artefakt des Rohlings (Brute)", "zaehmer", { from: "m5.zaehmer.brute", how: "Unter Wasser, 53,7 / 10,4" }),
      ],
      Dinos: [
        g("rexe", "Rexe mit gutem Sattel", "zuechter", { need: 10, from: "m5.zuechter.rexarmee", how: "10 bis 15 Stück" }),
        g("yuty", "Yutyrannus mit Sattel", "zaehmer", { from: "m5.zaehmer.yuty", how: "Sein Mutschrei macht alle stärker" }),
      ],
      Ausrüstung: [
        g("fell", "Fellrüstung für alle", "baumeister", { each: 1, how: "Die Arena ist kalt" }),
        g("curry", "Fria-Currys, je 2 pro Person", "zuechter", { each: 2, from: "m5.zuechter.curry" }),
        g("gewehre", "Gewehre und Munition für alle", "jaeger", { from: "m5.jaeger.gewehre" }),
      ],
    },
  },
  {
    id: "drache",
    milestone: "m6",
    name: "Drache",
    level: 55,
    groups: {
      Artefakte: [
        g("skylord", "Artefakt des Himmelsfürsten (Skylord)", "zaehmer", { from: "m6.zaehmer.skylord", how: "19,2 / 19,0, Enterhaken nötig" }),
        g("immune", "Artefakt des Immunen (Immune)", "jaeger", { from: "m6.jaeger.immun", how: "Sumpfhöhle, 62,7 / 37,3" }),
        g("strong", "Artefakt des Starken (Strong)", "jaeger", { from: "m6.jaeger.strong", how: "Schneehöhle, 29,1 / 31,8" }),
        g("cunning", "Artefakt des Schlauen (Cunning)", "jaeger", { from: "m6.jaeger.cunning", how: "Unter Wasser, 45,9 / 88,9" }),
      ],
      Dinos: [
        g("theris", "Therizinosaurier mit Sattel", "zuechter", { need: 10, from: "m6.zuechter.therizucht" }),
        g("rexe", "Rexe mit Sattel", "zuechter", { need: 5 }),
        g("yuty", "Yutyrannus mit Sattel", "zaehmer", { from: "m5.zaehmer.yuty" }),
      ],
      Ausrüstung: [
        g("kuchen", "Süße Gemüsekuchen", "zuechter", { need: 50, from: "m6.zuechter.kuchen", how: "Damit heilen sich die Therizinosaurier" }),
        g("flak", "Reparierte Flak-Rüstung für alle", "baumeister", { each: 1 }),
        g("suppe", "Calien-Suppen, je 2 pro Person", "zuechter", { each: 2, how: "Die Arena ist heiß" }),
        g("medizin", "Heiltränke, je 10 pro Person", "zuechter", { each: 10, from: "m6.zuechter.medizin" }),
      ],
    },
  },
  {
    id: "overseer",
    milestone: "m7",
    name: "Overseer",
    level: 60,
    groups: {
      Trophäen: [
        g("t-brut", "Gamma-Trophäe der Brutmutter", "jaeger", { from: "m4" }),
        g("t-affe", "Gamma-Trophäe des Megapithecus", "jaeger", { from: "m5" }),
        g("t-drache", "Gamma-Trophäe des Drachen", "jaeger", { from: "m6" }),
      ],
      Dinos: [
        g("dinos", "Rexe, Therizinosaurier und ein Yutyrannus", "zuechter", { need: 20, from: "m7.zuechter.armee", how: "Mehr als 20 kommen nicht mit" }),
        g("saettel", "Gute Sättel", "baumeister", { need: 20, from: "m7.baumeister.saettel" }),
      ],
      Ausrüstung: [
        g("ghillie", "Ghillie-Anzug für alle", "baumeister", { each: 1, how: "Gegen die Hitze in der Höhle" }),
        g("fell", "Fellrüstung für alle", "baumeister", { each: 1, how: "Gegen die Kälte beim Endboss" }),
        g("suppen", "Calien-Suppen und Fria-Currys", "zuechter", { each: 12, from: "m7.zuechter.kueche", how: "Von beidem je 6 pro Person" }),
        g("munition", "Munition und Enterhaken", "sammler", { from: "m7.sammler.munition" }),
      ],
    },
  },
];

// Jeder muss selbst das nötige Level haben, sonst bleibt er beim Teleport zurück
for (const boss of BOSSES) {
  boss.groups.Ausrüstung.unshift(g("level", `Spieler ab Level ${boss.level}`, null, { each: 1, how: "Wer darunter ist, kommt nicht mit" }));
}

export const gearItems = (boss) =>
  Object.values(boss.groups).flat().map((item) => ({ ...item, key: `${boss.id}.${item.id}` }));

const gearIndex = new Map(BOSSES.flatMap((boss) => gearItems(boss).map((item) => [item.key, { boss, item }])));
export const lookupGear = (key) => gearIndex.get(key);

export const gearNeed = (item, players) => (item.each ? item.each * players : item.need);

// Von Hand eingetragene Mengen gehen vor, sonst zählt der Haken im Plan
export function gearStatus(item, state) {
  const saved = state.gear[item.key] ?? {};
  const need = gearNeed(item, state.players.length);
  const auto = Boolean(item.from && (state.milestones[item.from] || state.checks[item.from]));
  const have = saved.have ?? (auto ? need : 0);
  return { have, need, ready: have >= need, who: saved.who ?? state.roles[item.role] ?? null, auto: auto && saved.have === undefined };
}

export function bossReadiness(boss, state) {
  const items = gearItems(boss);
  return { done: items.filter((item) => gearStatus(item, state).ready).length, total: items.length };
}

// ---------- Timer und Dino-Album ----------

export const TIMER_KINDS = [
  { id: "zaehmen", name: "Zähmen", done: "ist gezähmt" },
  { id: "brueten", name: "Ausbrüten", done: "schlüpft" },
  { id: "aufziehen", name: "Aufziehen", done: "ist ausgewachsen" },
  { id: "sonst", name: "Etwas anderes", done: "ist fertig" },
];
export const MAX_TIMER_MINUTES = 72 * 60;

// Vorschläge beim Eintragen, freie Eingabe bleibt möglich
export const SPECIES = [
  "Allosaurus", "Ankylosaurus", "Argentavis", "Baryonyx", "Basilosaurus", "Biber (Castoroides)", "Brontosaurus",
  "Carbonemys", "Carnotaurus", "Daeodon", "Dilophosaurus", "Dimorphodon", "Direwolf", "Dodo", "Doedicurus",
  "Equus", "Gallimimus", "Giganotosaurus", "Ichthyosaurus", "Iguanodon", "Mammut", "Megalodon", "Megatherium",
  "Mosasaurus", "Otter", "Parasaurus", "Pteranodon", "Quetzal", "Raptor", "Rex", "Säbelzahntiger", "Sarcosuchus",
  "Spinosaurus", "Stegosaurus", "Therizinosaurus", "Triceratops", "Yutyrannus",
];

// ---------- Todeszähler ----------

export const CAUSES = [
  { id: "gefressen", name: "Gefressen" },
  { id: "ertrunken", name: "Ertrunken" },
  { id: "gestuerzt", name: "Abgestürzt" },
  { id: "wetter", name: "Hitze oder Kälte" },
  { id: "hunger", name: "Hunger oder Durst" },
  { id: "lava", name: "Lava" },
  { id: "boss", name: "Boss" },
  { id: "dumm", name: "Eigene Dummheit" },
];

// Kurzer Grund für Listen. Vom Server gemeldete Tode nennen den Täter, wenn es einen gab.
export function causeName(death) {
  if (death.killer) return `getötet von ${death.killer}`;
  return CAUSES.find((c) => c.id === death.cause)?.name ?? "Grund unbekannt";
}

// ---------- Erfolge ----------

// Erfolge werden nicht gespeichert, sondern aus dem Stand berechnet.
// value(state, player) liefert den Zählerstand, ab goal ist der Erfolg geschafft.
const count = (obj, player) => Object.values(obj).filter((x) => x.by === player).length;
const deathsOf = (state, player, cause) => state.deaths.filter((d) => d.by === player && (!cause || d.cause === cause)).length;
const checksOf = (state, player, topic) =>
  Object.entries(state.checks).filter(([key, x]) => x.by === player && lookup(key)?.task.topic === topic).length;
const speciesOf = (state) => new Set(state.dinos.map((d) => d.species.toLowerCase())).size;

const TEAM_MILESTONES = ["Erster Raptor", "Höhlenforscher", "Alpha-Jäger", "Spinne zertreten", "Affe besiegt", "Drachentöter", "Durchgespielt"];

export const TEAM_ACHIEVEMENTS = [
  ...MILESTONES.map((m, i) => ({
    id: `team-${m.id}`, sign: String(i + 1), name: TEAM_MILESTONES[i], text: m.finale.title, goal: 1,
    value: (s) => (s.milestones[m.id] ? 1 : 0),
  })),
  { id: "team-100", sign: "100", name: "Eingespielt", text: "100 Aufgaben zusammen erledigt", goal: 100, value: (s) => Object.keys(s.checks).length },
  { id: "team-zoo", sign: "10", name: "Artenvielfalt", text: "10 verschiedene Dino-Arten im Album", goal: 10, value: speciesOf },
  { id: "team-quests", sign: "½", name: "Abenteuerlustig", text: "Die Hälfte der Nebenquests geschafft", goal: Math.ceil(QUESTS.length / 2), value: (s) => Object.keys(s.quests).length },
];

export const ACHIEVEMENTS = [
  { id: "haken-1", sign: "1", name: "Angefangen", text: "Die erste Aufgabe erledigt", goal: 1, value: (s, p) => count(s.checks, p) },
  { id: "haken-25", sign: "25", name: "Fleißig", text: "25 Aufgaben erledigt", goal: 25, value: (s, p) => count(s.checks, p) },
  { id: "haken-60", sign: "60", name: "Unaufhaltsam", text: "60 Aufgaben erledigt", goal: 60, value: (s, p) => count(s.checks, p) },
  { id: "kampf", sign: "10", name: "Kampferprobt", text: "10 Kampf-Aufgaben erledigt", goal: 10, value: (s, p) => checksOf(s, p, "kaempfen") },
  { id: "hilfe-1", sign: "+1", name: "Guter Freund", text: "Einmal jemandem geholfen", goal: 1, value: (s, p) => s.helped[p] ?? 0 },
  { id: "hilfe-5", sign: "+5", name: "Retter in der Not", text: "Fünfmal jemandem geholfen", goal: 5, value: (s, p) => s.helped[p] ?? 0 },
  { id: "dinos-5", sign: "5", name: "Dino-Flüsterer", text: "5 eigene Dinos im Album", goal: 5, value: (s, p) => s.dinos.filter((d) => d.owner === p).length },
  { id: "dino-200", sign: "200", name: "Schwergewicht", text: "Ein eigener Dino ab Level 200", goal: 200, value: (s, p) => Math.max(0, ...s.dinos.filter((d) => d.owner === p).map((d) => d.level)) },
  { id: "quests-3", sign: "3", name: "Umwege lohnen sich", text: "3 Nebenquests abgehakt", goal: 3, value: (s, p) => count(s.quests, p) },
  { id: "tod-1", sign: "†", name: "Willkommen in ARK", text: "Zum ersten Mal gestorben", goal: 1, value: (s, p) => deathsOf(s, p) },
  { id: "tod-10", sign: "†10", name: "Stammgast im Bett", text: "10-mal gestorben", goal: 10, value: (s, p) => deathsOf(s, p) },
  { id: "ertrunken", sign: "†3", name: "Kein Fisch", text: "3-mal ertrunken", goal: 3, value: (s, p) => deathsOf(s, p, "ertrunken") },
];

// Alles, was in diesem Stand geschafft ist: Menge aus "id" (Team) und "id@spieler"
export function earned(state) {
  const team = TEAM_ACHIEVEMENTS.filter((a) => a.value(state) >= a.goal).map((a) => a.id);
  const own = state.players.flatMap((p) =>
    ACHIEVEMENTS.filter((a) => a.value(state, p.id) >= a.goal).map((a) => `${a.id}@${p.id}`));
  return new Set([...team, ...own]);
}

// Tippfehler in den Verweisen sofort bemerken, nicht erst auf der Seite
for (const { boss, item } of gearIndex.values()) {
  const known = !item.from || lookup(item.from) || MILESTONES.some((m) => m.id === item.from);
  if (!known || (item.role && !ROLES.some((r) => r.id === item.role))) throw new Error(`Boss-Check: ${boss.id}.${item.id}`);
}
