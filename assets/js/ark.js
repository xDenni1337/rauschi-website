// ARK-Plan: Rollen, Meilensteine und Extra-Aufgaben. Der Stand liegt gemeinsam hinter /api/ark,
// die Inhalte stehen in ark-plan.mjs. Wer man ist, merkt sich nur das eigene Gerät.
import {
  MILESTONES, QUESTS, QUEST_LEVELS, ROLES, currentIndex, lookup, milestoneShare, openCount,
  rankHelpers, roleProgress, roleShare, roleTasks, totalShare,
} from "./ark-plan.mjs";
import {
  ACHIEVEMENTS, BOSSES, CAUSES, SPECIES, TEAM_ACHIEVEMENTS, TIMER_KINDS,
  bossReadiness, causeName, earned, gearItems, gearStatus,
} from "./ark-extras.mjs";
import { moving, setMoving } from "./ark-bewegung.mjs";
import { celebrate, playChime, playDeath, playRoar, unlockSound } from "./ark-feier.mjs";
import { pop, shake, showScene, sparks } from "./ark-effekte.mjs";
import { createIsland } from "./ark-insel.mjs";
import { dayStart, duration, evaluate } from "./ark-statistik.mjs";
import { BOSS_OF, animal, bossPaths } from "./ark-tiere.mjs";
import { gameMinute, showTime } from "./ark-uhr.mjs";

(() => {
  const API = "/api/ark";
  const KEY = "ark_player";
  const SOUND_KEY = "ark_sound";
  const ZEN_KEY = "ark_fokus";
  const TABS = ["plan", "team", "boss", "dinos", "ruhm", "statistik", "quests", "extra", "hilfe"];
  const POLL_MS = 10000;
  const STATS_MS = 60000;
  // So lange nach dem Abschluss startet die Feier. Bis dahin haben alle den neuen Stand geladen.
  const PARTY_DELAY_MS = 12000;
  const $ = (id) => document.getElementById(id);
  const board = $("arkBoard");
  const form = $("arkForm");
  const titleInput = $("arkTitle");
  const status = $("arkStatus");

  let state = null; // { rev, players, tasks, roles, checks, milestones, quests, help, ... } siehe ark.mjs
  let clock = 0; // Unterschied zwischen Server- und Geräteuhr in ms, für Timer und Feier
  let me = null;
  let pending = 0; // laufende Änderungen
  let queue = Promise.resolve();
  let confirmId = null; // Aufgabe, deren Löschen gerade bestätigt werden soll
  let chosen = new Set(); // Auswahl unter "Für wen?"
  let tab = "plan";
  let shown = null; // angesehener Meilenstein (Index), null = der aktuelle
  let pickingRole = false; // Rollenwahl geöffnet, obwohl man schon eine Rolle hat
  let zen = false; // Fokus-Modus
  let zenLast = null; // zuletzt im Fokus-Modus abgehakte Aufgabe, für "Zurück"
  let sound = false;
  let beamer = false;
  let locked = false; // der Zugangscode fehlt oder wurde geändert
  let kickedOut = false; // der Admin hat mich aus dem Plan genommen
  let lastNews = Date.now(); // wann sich zuletzt etwas geändert hat
  let tickerStep = 0;
  let boss = null; // angesehener Boss im Boss-Check, null = der nächste
  let editDino = null; // id des Dinos, der gerade geändert wird
  let stats = null; // Antwort von /api/ark?stats, nur geladen, solange der Bereich offen ist
  let statsAt = 0;
  let statsAll = false; // ganzer Zeitraum statt nur heute
  let badges = null; // schon bekannte Erfolge
  const rung = new Set(); // Timer, die schon gemeldet wurden
  const partied = new Set(); // Meilensteine, die schon gefeiert wurden
  const openDone = {}; // welche "Erledigt"-Bereiche aufgeklappt sind

  try {
    me = localStorage.getItem(KEY);
    sound = localStorage.getItem(SOUND_KEY) === "an";
    zen = localStorage.getItem(ZEN_KEY) === "an";
  } catch (e) {}

  // ---------- Hilfen ----------
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") node.className = v;
      else if (k === "data") Object.assign(node.dataset, v);
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else if (k.startsWith("aria-")) node.setAttribute(k, v);
      else node[k] = v;
    }
    node.append(...children.filter((c) => c !== null && c !== undefined));
    return node;
  }

  const NS = "http://www.w3.org/2000/svg";
  const percent = (share) => `${Math.floor(share * 100)} %`;

  // Balken und Ringe wachsen vom letzten gezeigten Wert aus, obwohl alles neu gezeichnet wird
  const lastShare = new Map();
  function grow(key, share, apply) {
    apply(lastShare.get(key) ?? 0);
    if (lastShare.get(key) === share) return;
    requestAnimationFrame(() => requestAnimationFrame(() => apply(share)));
    lastShare.set(key, share);
  }

  // everyone enthält auch Spieler, die gerade nicht im Plan sind, zum Beispiel für alte Einträge
  const person = (id) => state.everyone.find((p) => p.id === id);
  const nameOf = (id) => person(id)?.name || "Euer Stamm";
  const avatar = (p) => el("span", { class: "ark-avatar" + (p ? "" : " is-ark"), data: { color: p?.color ?? "" }, "aria-hidden": "true" }, p ? p.name.slice(0, 2) : "ARK");
  const mayEdit = (t) => !t.assignee || t.assignee === me || t.createdBy === me;

  function say(text, isError = false) {
    status.textContent = text;
    status.hidden = !text;
    status.classList.toggle("is-error", isError);
  }

  // ---------- Server ----------
  // target: z. B. { id: "..." } oder { check: "m1.sammler.holz" }
  async function request(method, target, body) {
    const query = target ? `?${new URLSearchParams(target)}` : "";
    const res = await fetch(API + query, {
      method,
      cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => null);
    if (res.status === 401) setLocked(true);
    if (!res.ok || !data) throw new Error(data?.error || "Der Server antwortet gerade nicht.");
    if (data.now) clock = Date.parse(data.now) - Date.now();
    // Den Stand des Spielservers liefert nur das regelmäßige Abfragen, nicht jede Änderung
    if (state && !("server" in data)) data.server = state.server;
    return data;
  }

  // Ohne Code ist nur die Abfrage zu sehen
  function setLocked(on) {
    if (locked === on) return;
    locked = on;
    $("ark").classList.toggle("is-locked", on);
    $("arkGate").hidden = !on;
    if (on) $("arkCode").focus();
  }

  $("arkGate").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("arkGateMsg").textContent = "";
    try {
      await request("POST", { code: "" }, { code: $("arkCode").value });
      setLocked(false);
      $("arkCode").value = "";
      await refresh();
      centerMap();
    } catch (err) {
      $("arkGateMsg").textContent = err instanceof TypeError ? "Keine Verbindung." : err.message;
      $("arkCode").select();
    }
  });

  // Was haben die anderen seit dem letzten Stand geschafft?
  function announce(old, next) {
    const fresh = (field) => Object.entries(next[field]).filter(([k, v]) => !old[field][k] && v.by !== me);
    if (fresh("milestones").length) return; // dafür gibt es die Feier
    const checks = fresh("checks");
    const names = [...new Set(checks.map(([, v]) => nameOf(v.by)))];
    if (checks.length === 1) toast(`${names[0]} hat erledigt: ${lookup(checks[0][0])?.task.title}`);
    else if (checks.length) toast(`${names.join(" und ")}: ${checks.length} Aufgaben erledigt`);
    for (const [id, v] of fresh("quests").slice(0, 2)) {
      toast(`${nameOf(v.by)} hat eine Nebenquest geschafft: ${QUESTS.find((q) => q.id === id)?.title}`);
    }
    const added = (field) => next[field].filter((x) => (x.by !== me || x.auto) && !old[field].some((y) => y.id === x.id));
    for (const d of added("dinos").slice(0, 2)) toast(dinoNews(d));
    for (const d of added("deaths").slice(0, 2)) {
      toast(deathNews(d));
      deathScene(d);
    }
    if (old.server && next.server) {
      const came = next.server.news.filter((n) => n.kind === "join" && !old.server.news.some((o) => o.id === n.id) && n.player !== me);
      for (const n of came.slice(-2)) toast(serverNews(n));
    }
  }

  const serverName = (x) => (x.player ? nameOf(x.player) : x.name);
  function serverNews(n) {
    if (n.kind === "join") return `${serverName(n)} ist jetzt auf dem Server`;
    if (n.kind === "leave") return `${serverName(n)} hat den Server verlassen`;
    if (n.kind === "wreck") return `${n.killer} hat euch etwas zerstört: ${n.item}`;
    return `Dino verloren: ${n.dino}${n.killer ? `, getötet von ${n.killer}` : ""}`;
  }

  const dinoNews = (d) => d.auto
    ? `${nameOf(d.by)} hat einen Dino gezähmt: ${d.species}, Level ${d.level}`
    : `${nameOf(d.by)} hat einen Dino eingetragen: ${d.name} (${d.species}, Level ${d.level})`;
  const deathNews = (d) => `${nameOf(d.by)} ist gestorben: ${causeName(d)}`;

  const DEATH_TEXT = {
    gefressen: "wurde gefressen", ertrunken: "ist ertrunken", gestuerzt: "ist abgestürzt", wetter: "hat das Wetter nicht überlebt",
    hunger: "ist verhungert", lava: "ist in die Lava gefallen", boss: "ist am Boss gescheitert", dumm: "ist an eigener Dummheit gestorben",
  };

  // Große Einblendung für alle, nur bei frischen Toden und nie im Fokus-Modus
  function deathScene(d) {
    if (zen || Date.now() + clock - Date.parse(d.at) > 120000) return;
    const count = state.deaths.filter((x) => x.by === d.by && x.id !== d.id).length + 1;
    const byPlayer = state.everyone.some((p) => p.name === d.killer);
    showScene({
      root: $("arkEffekt"),
      kind: "tod",
      title: `${nameOf(d.by)} ${d.killer ? `wurde von ${byPlayer ? "" : "einem "}${d.killer} ${byPlayer ? "getötet" : "gefressen"}` : DEATH_TEXT[d.cause] ?? "ist gestorben"}`,
      text: count === 1 ? "Der erste Tod auf dieser Insel" : `Tod Nummer ${count}`,
      start: () => { if (sound) playDeath(); },
    });
  }

  // Sind alle Aufgaben vor einem Boss erledigt, taucht sein Schatten auf der Karte auf
  let bossSeen; // undefined, solange noch nichts geladen ist
  function renderBoss() {
    const i = current();
    const ready = BOSS_OF[i] && !openCount(MILESTONES[i], state.checks) ? BOSS_OF[i] : null;
    if (ready === bossSeen) return;
    const first = bossSeen === undefined;
    bossSeen = ready;
    if (!ready) return $("arkBoss").replaceChildren();

    const draw = (cls) => {
      const shape = bossPaths(ready);
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", `0 0 ${shape.width} ${shape.height}`);
      svg.setAttribute("class", cls);
      const group = document.createElementNS(NS, "g");
      if (shape.mirror) group.setAttribute("transform", `translate(${shape.width} 0) scale(-1 1)`);
      svg.append(group);
      for (const part of ["body", "eyes"]) {
        const path = document.createElementNS(NS, "path");
        path.setAttribute("d", shape[part]);
        path.setAttribute("class", `b-${part}`);
        group.append(path);
      }
      return svg;
    };
    const shadow = draw("ark-schatten");
    const [x, y] = NODES[i];
    // Beim Vulkan ist über dem Kreis kein Platz, dort steht der Schatten links, sonst rechts neben den Figuren
    if (y < 100) place(shadow, x - 104, y + 62);
    else place(shadow, x + 84, y + 6);
    $("arkBoss").replaceChildren(shadow);
    if (first || zen) return;
    showScene({
      root: $("arkEffekt"),
      kind: "boss",
      title: MILESTONES[i].finale.title,
      text: "Alle Aufgaben sind erledigt. Macht euch bereit!",
      art: draw("ark-boss-art"),
      start: () => {
        shake([...$("ark").children].filter((node) => !node.matches(".ark-effekt, .ark-feier, .ark-toasts, .ark-zen")));
        if (sound) playRoar();
      },
    });
  }

  // Neue Erfolge melden, eigene und die der anderen
  function announceBadges() {
    const now = earned(state);
    const fresh = badges ? [...now].filter((id) => !badges.has(id)) : [];
    badges = now;
    for (const key of fresh.slice(0, 3)) {
      const [id, player] = key.split("@");
      if (!player) {
        // Die Erfolge zu Meilensteinen gehen in der Feier auf
        if (!MILESTONES.some((m) => id === `team-${m.id}`)) toast(`Team-Erfolg: ${TEAM_ACHIEVEMENTS.find((a) => a.id === id).name}`, true);
        continue;
      }
      const { name } = ACHIEVEMENTS.find((a) => a.id === id);
      if (player === me) toast(`Erfolg freigeschaltet: ${name}`, true);
      else toast(`${nameOf(player)} hat einen neuen Erfolg: ${name}`);
    }
  }

  // Alle zählen auf denselben Zeitpunkt herunter. Wer die Seite erst später öffnet, verpasst die Feier.
  function startParty() {
    for (const [id, v] of Object.entries(state.milestones)) {
      const key = `${id} ${v.at}`;
      if (partied.has(key)) continue;
      partied.add(key);
      const startsAt = Date.parse(v.at) + PARTY_DELAY_MS - clock;
      const m = MILESTONES.find((x) => x.id === id);
      if (!m || startsAt < Date.now() - 5000) continue;
      const next = MILESTONES[MILESTONES.indexOf(m) + 1];
      celebrate({
        root: $("arkFeier"),
        startsAt,
        title: m.name,
        text: next ? `${m.finale.title}. Als Nächstes: ${next.name}.` : "Ihr habt ARK durchgespielt. Glückwunsch!",
        faces: state.players.map(avatar),
        sound: () => sound,
      });
    }
  }

  function toast(text, big = false) {
    const node = el("p", { class: "ark-toast" + (big ? " is-big" : "") }, text);
    $("arkToasts").append(node);
    while ($("arkToasts").children.length > 3) $("arkToasts").firstChild.remove();
    setTimeout(() => node.remove(), big ? 9000 : 6000);
  }

  async function refresh() {
    if (pending) return;
    // Eine offene Auswahlliste nicht unter den Fingern wegziehen
    if (state && document.activeElement?.matches("#arkBoard select, #tab-boss select")) return;
    try {
      const data = await request("GET");
      if (pending) return;
      const first = !state;
      if (first || data.rev > state.rev || data.server?.rev !== state.server?.rev) {
        const old = state;
        if (old && data.rev > old.rev) lastNews = Date.now();
        state = data;
        if (old) announce(old, data);
        if (me && !state.players.some((p) => p.id === me)) {
          kickedOut = true;
          me = null;
        }
        if (first && me) chosen = new Set([me]);
        chosen = new Set([...chosen].filter((id) => state.players.some((p) => p.id === id)));
        render();
      }
      if (kickedOut) say("Du bist gerade nicht mehr im Plan dabei. Meld dich bei Denni, wenn du wieder rein möchtest.", true);
      else if (first || status.classList.contains("is-error")) prompt();
      loadStats();
    } catch (e) {
      say(state ? "Keine Verbindung. Ich versuche es gleich wieder." : "Der Plan konnte nicht geladen werden. Ich versuche es gleich wieder.", true);
    }
  }

  const prompt = () => say("");

  // Änderung sofort anzeigen, nacheinander senden und danach den Stand vom Server übernehmen
  function mutate(optimistic, method, target, body) {
    pending++;
    if (optimistic) {
      optimistic();
      render();
    }
    const by = me;
    const run = queue.then(() => request(method, target, { by, ...body }));
    let failed = null;
    queue = run
      .then((data) => {
        // Warten noch weitere Änderungen, bleibt die Anzeige vorerst beim eigenen Stand
        if (pending === 1) state = data;
      })
      .catch((e) => { failed = e; })
      .then(async () => {
        pending--;
        if (failed) {
          if (!pending) {
            const data = await request("GET").catch(() => null);
            if (data && !pending) state = data;
          }
          say(failed instanceof TypeError ? "Keine Verbindung. Die Änderung wurde nicht gespeichert." : failed.message, true);
        } else {
          prompt();
        }
        if (!pending) render();
      });
    return run;
  }

  const change = (task, fields) =>
    mutate(() => {
      state.tasks = state.tasks.map((t) => (t.id === task.id ? { ...t, ...fields.local } : t));
    }, "PATCH", { id: task.id }, fields.send);

  const setDone = (task, done) =>
    change(task, { local: { doneAt: done ? new Date().toISOString() : null }, send: { done } }).catch(() => {});
  const assign = (task, assignee) =>
    change(task, { local: { assignee, doneAt: null }, send: { assignee } }).catch(() => {});

  function remove(task) {
    confirmId = null;
    mutate(() => {
      state.tasks = state.tasks.filter((t) => t.id !== task.id);
    }, "DELETE", { id: task.id }, {}).catch(() => {});
  }

  // ---------- Darstellung ----------
  function taskItem(task) {
    const done = Boolean(task.doneAt);
    const mine = Boolean(me) && task.assignee === me;
    const label = el("span", { class: "ark-task-title" }, task.title);
    const from = task.createdBy !== task.assignee
      ? el("span", { class: "ark-task-from muted" }, `von ${nameOf(task.createdBy)}`)
      : null;

    let main;
    if (mine) {
      const box = el("input", {
        type: "checkbox",
        checked: done,
        data: { focus: `check-${task.id}` },
        onchange: (e) => {
          if (e.target.checked) sparks(e.target);
          setDone(task, e.target.checked);
        },
      });
      main = el("label", { class: "ark-task-main" }, box, el("span", {}, label, from));
    } else {
      main = el("div", { class: "ark-task-main" }, el("span", {}, label, from));
    }

    const actions = el("div", { class: "ark-task-actions" });
    if (me && !task.assignee) {
      actions.append(el("button", { type: "button", class: "ark-small ark-take", data: { focus: `take-${task.id}` }, onclick: () => assign(task, me) }, "Übernehmen"));
    }
    if (me && mayEdit(task)) {
      if (!done) {
        const select = el("select", {
          class: "ark-small",
          data: { focus: `assign-${task.id}` },
          "aria-label": `„${task.title}“ zuordnen`,
          onchange: (e) => {
            const value = e.target.value;
            e.target.blur();
            assign(task, value || null);
          },
        },
          el("option", { value: "" }, "Offen"),
          ...state.players.map((p) => el("option", { value: p.id }, p.name)));
        select.value = task.assignee || "";
        actions.append(select);
      }
      const asking = confirmId === task.id;
      actions.append(el("button", {
        type: "button",
        class: "ark-small ark-delete" + (asking ? " is-asking" : ""),
        data: { focus: `delete-${task.id}` },
        "aria-label": asking ? `„${task.title}“ wirklich löschen` : `„${task.title}“ löschen`,
        onclick: () => {
          if (asking) return remove(task);
          confirmId = task.id;
          render();
        },
      }, asking ? "Löschen?" : "×"));
    }
    return el("li", { class: "ark-task" + (done ? " is-done" : "") }, main, actions);
  }

  function column({ id, title, player, tasks, empty, main }) {
    const open = tasks.filter((t) => !t.doneAt);
    const done = tasks.filter((t) => t.doneAt).sort((a, b) => b.doneAt.localeCompare(a.doneAt));

    const head = el("div", { class: "ark-col-head" },
      player ? avatar(player) : null,
      el("h2", { class: "ark-col-title" }, title),
      el("span", { class: "ark-count" }, !tasks.length ? "" : player ? `${done.length} von ${tasks.length} erledigt` : `${tasks.length}`));

    const section = el("section", { class: "card ark-col" + (main ? " is-main" : "") }, head);
    if (player && tasks.length) {
      const fill = el("span", { data: { color: player.color } });
      fill.style.width = `${(done.length / tasks.length) * 100}%`;
      section.append(el("div", { class: "ark-bar", "aria-hidden": "true" }, fill));
    }

    if (open.length) section.append(el("ul", { class: "ark-list" }, ...open.map(taskItem)));
    else section.append(el("p", { class: "ark-empty muted" }, done.length ? "Alles erledigt." : empty));

    if (done.length) {
      const isOpen = openDone[id] ?? Boolean(main);
      section.append(el("details", { class: "ark-done", open: isOpen, ontoggle: (e) => { openDone[id] = e.target.open; } },
        el("summary", { data: { focus: `done-${id}` } }, `Erledigt (${done.length})`),
        el("ul", { class: "ark-list" }, ...done.map(taskItem))));
    }
    return section;
  }

  function choosePlayer(id) {
    kickedOut = false;
    me = id;
    chosen = new Set(id ? [id] : []);
    confirmId = null;
    pickingRole = false;
    shown = null;
    $("arkDinoOwner").value = id ?? "";
    try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch (e) {}
    prompt();
    render();
  }

  // Wer ist gerade im Spiel? null = keine Verbindung zum Server
  const onServer = () => (state.server?.status === "ok" ? state.server.online.filter((x) => x.player !== "none") : null);

  function renderPlayers() {
    const online = onServer();
    const others = (online ?? []).filter((x) => !x.player).map((x) => x.name);
    const live = !state.server || state.server.status === "neu" ? "Live-Stand der Gruppe"
      : !online ? "Der ARK-Server antwortet gerade nicht"
      : online.length ? `${online.length} Spieler auf dem Server${others.length ? `, auch ${others.join(", ")}` : ""}`
      : "Gerade ist niemand auf dem Server";
    $("arkWho").replaceChildren(...(me
      ? [live, el("button", { type: "button", class: "ark-link", onclick: () => choosePlayer(null) }, `Nicht ${nameOf(me)}?`)]
      : ["Wer bist du? Tippe auf deine Karte."]));

    const m = MILESTONES[Math.min(current(), MILESTONES.length - 1)];
    const n = state.players.length;
    $("arkPlayers").style.setProperty("--cols", n > 5 ? Math.ceil(n / 2) : n);
    $("arkPlayers").replaceChildren(...state.players.map((p) => {
      const role = roleOf(p.id);
      const step = role ? roleProgress(m, role.id, state) : { done: 0, total: 1 };
      const all = role ? roleShare(role.id, state) : 0;
      const quests = Object.values(state.quests).filter((q) => q.by === p.id).length;
      const playing = online?.find((x) => x.player === p.id);
      const asks = Object.values(state.help).some((h) => h.by === p.id);
      const helps = Object.values(state.help).find((h) => h.helper === p.id);

      const ring = el("span", { class: "ark-ring", data: { color: p.color } }, el("span", {}, p.name.slice(0, 2)));
      grow(`ring-${p.id}`, step.done / step.total, (v) => ring.style.setProperty("--share", v));
      const note = helps ? `hilft ${nameOf(helps.by)}` : asks ? "braucht Hilfe" : quests ? `${quests} ${quests === 1 ? "Nebenquest" : "Nebenquests"}` : "";

      const content = [
        ring,
        el("span", { class: "ark-player-text" },
          el("span", { class: "ark-player-name" }, p.name, p.id === me ? el("span", { class: "ark-you" }, "du") : null,
            playing ? el("span", { class: "ark-online", title: `Im Spiel, ${ago(playing.since).replace("vor", "seit").replace("gerade eben", "gerade beigetreten")}` }, "im Spiel") : null),
          el("span", { class: "ark-player-role" }, role ? role.name : "noch ohne Rolle")),
        el("span", { class: "ark-player-stats" },
          el("span", {}, role ? `${step.done} von ${step.total}` : "–"),
          el("span", {}, `gesamt ${percent(all)}`)),
        el("span", { class: "ark-player-note" + (asks && !helps ? " is-asking" : "") }, note),
      ];
      const props = { class: "ark-player" + (p.id === me ? " is-me" : "") };
      return me
        ? el("div", props, ...content)
        : el("button", { ...props, type: "button", data: { focus: `player-${p.id}` }, onclick: () => choosePlayer(p.id) }, ...content);
    }));
  }

  // ---------- Inselkarte ----------
  // Punkte der Meilensteine auf der Karte (920 x 270), davor der Start am Strand
  const START = [20, 244];
  const NODES = [[92, 216], [212, 186], [338, 200], [462, 160], [584, 172], [708, 126], [836, 64]];
  const trail = []; // je Meilenstein der Weg dorthin

  function drawTrail() {
    const points = [START, ...NODES];
    NODES.forEach(([x, y], i) => {
      const [px, py] = points[i];
      const mid = (px + x) / 2;
      const d = `M${px} ${py}C${mid} ${py} ${mid} ${y} ${x} ${y}`;
      const path = (cls) => {
        const node = document.createElementNS(NS, "path");
        node.setAttribute("d", d);
        node.setAttribute("class", cls);
        node.setAttribute("pathLength", "1");
        $("arkTrail").append(node);
        return node;
      };
      path("ark-trail-base");
      trail.push(path("ark-trail-done"));
    });
  }

  const place = (node, x, y) => {
    node.style.left = `${(x / 920) * 100}%`;
    node.style.top = `${(y / 270) * 100}%`;
  };

  function renderHero() {
    const now = current();
    const total = totalShare(state);
    $("arkTotal").textContent = percent(total);
    $("arkNow").textContent = now === MILESTONES.length
      ? "Ihr habt ARK durchgespielt. Glückwunsch!"
      : `Meilenstein ${now + 1} von ${MILESTONES.length}: ${MILESTONES[now].name}, ${percent(milestoneShare(MILESTONES[now], state))} geschafft`;

    $("arkTotalBar").replaceChildren(...MILESTONES.map((m) => {
      const fill = el("span");
      grow(`total-${m.id}`, milestoneShare(m, state), (v) => { fill.style.width = `${v * 100}%`; });
      return el("span", {}, fill);
    }));

    MILESTONES.forEach((m, i) => grow(`trail-${m.id}`, milestoneShare(m, state), (v) => {
      trail[i].style.strokeDasharray = `${v} 2`;
      trail[i].style.opacity = v ? 1 : 0;
    }));

    $("arkNodes").replaceChildren(...MILESTONES.map((m, i) => {
      const text = i < now ? "geschafft" : i === now ? "aktuell" : "kommt noch";
      const node = el("button", {
        type: "button",
        class: `ark-node ${i < now ? "is-done" : i === now ? "is-now" : ""}`,
        data: { focus: `step-${m.id}` },
        "aria-pressed": String(i === viewed()),
        "aria-label": `Meilenstein ${i + 1}: ${m.name}, ${text}`,
        onclick: () => {
          shown = i;
          if (tab !== "team") tab = "plan";
          render();
        },
      }, el("span", { class: "ark-node-no" }, i < now ? "✓" : String(i + 1)), el("span", { class: "ark-node-name" }, m.name));
      place(node, ...NODES[i]);
      return node;
    }));

    // Jeder Spieler steht auf dem Weg zum aktuellen Meilenstein, so weit wie seine Aufgaben
    const i = Math.min(now, MILESTONES.length - 1);
    const spots = state.players.filter((p) => roleOf(p.id)).map((p) => {
      const { done, total: sum } = roleProgress(MILESTONES[i], roleOf(p.id).id, state);
      return { p, goal: i + 0.06 + 0.8 * (done / sum) };
    }).sort((a, b) => a.goal - b.goal);
    const stacks = [];
    const old = new Map(walkers);
    walkers.clear();
    $("arkPins").replaceChildren(...spots.map(({ p, goal }) => {
      const { x } = onTrail(goal);
      const near = stacks.filter((other) => x - other < 26).length;
      stacks.push(x);
      const node = el("span", { class: "ark-pin", data: { color: p.color } }, p.name.slice(0, 2));
      node.style.setProperty("--stem", `${14 + near * 25}px`);
      const at = island.still() ? goal : old.get(p.id)?.at ?? goal;
      const walker = { node, goal, at, step: old.get(p.id)?.step ?? 0 };
      walkers.set(p.id, walker);
      putWalker(walker);
      return node;
    }));
    renderBoss();
    renderClock();
    if (island.still()) island.redraw();
  }

  // Die Figuren laufen vom alten zum neuen Punkt. at und goal zählen Meilensteine, 2.5 ist die Mitte des dritten Wegs.
  const walkers = new Map();
  function onTrail(at) {
    const i = Math.min(Math.floor(at), trail.length - 1);
    return trail[i].getPointAtLength(trail[i].getTotalLength() * Math.min(1, at - i));
  }
  function putWalker(w) {
    const { x, y } = onTrail(w.at);
    const walking = w.at !== w.goal;
    place(w.node, x, y - (walking ? Math.abs(Math.sin(w.step * 9)) * 7 : 0));
    w.node.classList.toggle("is-walking", walking);
  }
  function moveWalkers(dt) {
    for (const w of walkers.values()) {
      if (w.at === w.goal) continue;
      const left = w.goal - w.at;
      const stride = Math.max(0.03, Math.abs(left) / 2) * dt;
      w.at = Math.abs(left) <= stride ? w.goal : w.at + Math.sign(left) * stride;
      w.step += dt;
      putWalker(w);
    }
  }

  // ---------- Uhrzeit auf der Insel ----------
  const gameTime = () => gameMinute(state?.server?.clock, Date.now() + clock);
  function islandMinute() {
    const now = new Date();
    return gameTime() ?? now.getHours() * 60 + now.getMinutes();
  }
  function renderClock() {
    const minute = gameTime();
    const day = state.server?.day;
    $("arkUhrText").textContent = minute === null
      ? `${day ? `Tag ${day} auf der Insel. ` : ""}Der Himmel folgt der echten Uhrzeit.`
      : `${day ? `Tag ${day}` : "Im Spiel"}, etwa ${showTime(minute)} Uhr`;
    $("arkUhrOpen").hidden = !me || !$("arkUhrForm").hidden;
  }
  function openClock(on) {
    $("arkUhrForm").hidden = !on;
    $("arkUhrOpen").setAttribute("aria-expanded", String(on));
    renderClock();
  }
  $("arkUhrOpen").addEventListener("click", () => {
    openClock(true);
    $("arkUhrTime").focus();
  });
  $("arkUhr").addEventListener("submit", (e) => {
    e.preventDefault();
    const [h, m] = $("arkUhrTime").value.split(":").map(Number);
    mutate(null, "PUT", { clock: "" }, { minute: h * 60 + m }).then(() => {
      openClock(false);
      return refresh();
    }).then(() => island.redraw(), () => {});
  });

  // ---------- Hilfe ----------
  const sendHelp = (key, action, optimistic) =>
    mutate(optimistic, "PUT", { help: key }, { action }).catch(() => {});
  const patchHelp = (key, value) => {
    const { [key]: old, ...rest } = state.help;
    state.help = value ? { ...rest, [key]: value } : rest;
  };
  const askHelp = (key) => sendHelp(key, "ask", () => patchHelp(key, { by: me, at: new Date().toISOString(), helper: null }));
  const joinHelp = (key) => sendHelp(key, "join", () => patchHelp(key, { ...state.help[key], helper: me }));
  const leaveHelp = (key) => sendHelp(key, "leave", () => patchHelp(key, { ...state.help[key], helper: null }));
  const closeHelp = (key) => sendHelp(key, "close", () => patchHelp(key, null));

  const reason = (r) =>
    `${ROLES.find((x) => x.id === r.roleId).name}, ${r.done} von ${r.total} Aufgaben erledigt${r.busy ? ", hilft gerade schon jemandem" : ""}`;

  function renderHelp() {
    const open = Object.entries(state.help).filter(([key]) => lookup(key)).sort(([, a], [, b]) => a.at.localeCompare(b.at));
    let forMe = 0;
    $("arkHelp").replaceChildren(...open.map(([key, h]) => {
      const { task } = lookup(key);
      const [best, second] = rankHelpers(key, state);
      const mine = h.by === me;
      const iAmBest = Boolean(me) && !h.helper && best?.player === me;
      if (iAmBest) forMe++;

      let head;
      let detail;
      if (h.helper) {
        head = h.helper === me ? `Du hilfst ${nameOf(h.by)}` : mine ? `${nameOf(h.helper)} hilft dir` : `${nameOf(h.helper)} hilft ${nameOf(h.by)}`;
        detail = null;
      } else {
        head = iAmBest ? `${nameOf(h.by)} braucht dich` : mine ? "Du suchst Hilfe" : `${nameOf(h.by)} braucht Hilfe`;
        detail = best
          ? [`Am besten hilft ${iAmBest ? "du selbst" : nameOf(best.player)} (${reason(best)}).`.replace("hilft du selbst", "hilfst du"),
             second ? ` Sonst ${second.player === me ? "du" : nameOf(second.player)}.` : ""].join("")
          : "Sobald noch jemand eine Rolle hat, steht hier ein Vorschlag.";
      }

      const button = (text, onclick, primary) =>
        el("button", { type: "button", class: `btn ${primary ? "btn-primary" : "btn-ghost"}`, data: { focus: `help-${text}-${key}` }, onclick }, text);
      const actions = [];
      if (me && !mine && !h.helper) actions.push(button("Ich helfe", () => joinHelp(key), true));
      if (h.helper === me) actions.push(button("Doch nicht", () => leaveHelp(key)));
      if (mine || h.helper === me) actions.push(button(h.helper ? "Fertig geholfen" : "Zurückziehen", () => closeHelp(key)));

      const face = h.helper || best?.player;
      return el("section", { class: "ark-helpcard" + (iAmBest ? " is-forme" : "") },
        avatar(person(h.by)),
        face ? el("span", { class: "ark-helparrow", "aria-hidden": "true" }, h.helper ? "+" : "?") : null,
        face ? avatar(person(face)) : null,
        el("div", { class: "ark-helptext" },
          el("strong", {}, head), el("span", {}, task.title), detail ? el("span", { class: "muted" }, detail) : null),
        el("div", { class: "ark-chips" }, ...actions));
    }));
    document.title = document.title.replace(/^\(\d+\) /, "");
    if (forMe) document.title = `(${forMe}) ${document.title}`;
  }

  // ---------- Plan ----------
  const roleOf = (playerId) => ROLES.find((r) => state.roles[r.id] === playerId);
  const holderOf = (role) => state.players.find((p) => p.id === state.roles[role.id]);
  const current = () => currentIndex(state.milestones);
  const viewed = () => Math.min(shown ?? current(), MILESTONES.length - 1);

  function bar({ done, total }, key, playerId) {
    const fill = el("span", { data: playerId ? { color: person(playerId)?.color } : {} });
    if (lastShare.has(key) && lastShare.get(key) < done / total) fill.classList.add("is-growing");
    grow(key, done / total, (v) => { fill.style.width = `${v * 100}%`; });
    return el("div", { class: "ark-bar", "aria-hidden": "true" }, fill);
  }

  function takeRole(role, take = true) {
    pickingRole = false;
    mutate(() => {
      const others = Object.entries(state.roles).filter(([, player]) => player !== me);
      state.roles = { ...Object.fromEntries(others), ...(take ? { [role.id]: me } : {}) };
    }, "PUT", { role: role.id }, { take }).catch(() => {});
  }

  function setCheck(key, done) {
    mutate(() => {
      const { [key]: old, ...rest } = state.checks;
      state.checks = done ? { ...rest, [key]: { by: me, at: new Date().toISOString() } } : rest;
      if (done) patchHelp(key, null);
    }, "PUT", { check: key }, { done }).catch(() => {});
  }

  function setMilestone(milestone, done) {
    mutate(null, "PUT", { milestone: milestone.id }, { done }).then(() => {
      shown = null;
      render();
      $("ark").scrollIntoView({ block: "start" });
    }, () => {});
  }

  const ROLE_ANIMAL = { sammler: "ankylo", baumeister: "bronto", zaehmer: "ptero", zuechter: "egg", jaeger: "rex" };
  const roleScene = (role) => el("div", { class: "ark-role-scene", "aria-hidden": "true" }, animal(ROLE_ANIMAL[role.id]));

  function rolePicker() {
    const mine = roleOf(me);
    return el("section", { class: "ark-picker" },
      el("h2", {}, mine ? "Rolle wechseln" : `Such dir eine Rolle aus, ${nameOf(me)}`),
      el("p", { class: "muted" }, "Jede Rolle hat eigene Aufgaben für jeden Meilenstein. Haken bleiben bei der Rolle, auch wenn ihr später tauscht."),
      el("div", { class: "ark-roles" }, ...ROLES.map((role) => {
        const holder = holderOf(role);
        const isMine = holder?.id === me;
        return el("article", { class: "card ark-role" + (holder && !isMine ? " is-taken" : "") },
          roleScene(role),
          el("h3", {}, role.name),
          el("p", { class: "ark-motto" }, role.motto),
          el("p", {}, role.text),
          el("p", { class: "ark-stats muted" }, `Punkte beim Levelaufstieg: ${role.stats}.`),
          holder && !isMine
            ? el("p", { class: "ark-holder" }, avatar(holder), `Hat ${holder.name}`)
            : el("div", { class: "ark-chips" }, el("button", {
                type: "button",
                class: "btn " + (isMine ? "btn-ghost" : "btn-primary"),
                data: { focus: `role-${role.id}` },
                onclick: () => { if (isMine) { pickingRole = false; render(); } else takeRole(role); },
              }, isMine ? "Behalten" : `${role.name} werden`),
              isMine ? el("button", { type: "button", class: "btn btn-ghost", onclick: () => takeRole(role, false) }, "Abgeben") : null));
      })));
  }

  function milestoneHead() {
    const i = viewed();
    const m = MILESTONES[i];
    return el("div", { class: "ark-mhead" },
      el("p", { class: "ark-kicker" }, `Meilenstein ${i + 1} von ${MILESTONES.length} · ${m.level}`),
      el("h2", {}, m.name),
      el("p", {}, m.goal));
  }

  // Aufgabe aus dem Plan. canCheck = eigene oder unbesetzte Rolle
  function planItem(task, canCheck, withHow) {
    const done = Boolean(state.checks[task.key]);
    const text = el("span", {},
      el("span", { class: "ark-task-title" }, task.title),
      withHow && !done ? el("span", { class: "ark-how" }, task.how) : null);
    if (!canCheck) {
      return el("li", { class: "ark-task" + (done ? " is-done" : "") },
        el("div", { class: "ark-task-main" }, el("span", { class: "ark-mark", "aria-hidden": "true" }, done ? "✓" : ""), text,
          done ? el("span", { class: "ark-sr" }, " (erledigt)") : null));
    }
    // Hilfe holen geht nur bei eigenen, offenen Aufgaben
    const own = withHow && !done && state.roles[lookup(task.key).role.id] === me;
    const asked = state.help[task.key];
    return el("li", { class: "ark-task" + (done ? " is-done" : "") + (asked ? " is-asking" : "") },
      el("label", { class: "ark-task-main" },
        el("input", {
          type: "checkbox",
          checked: done,
          data: { focus: `plan-${task.key}` },
          onchange: (e) => {
            const on = e.target.checked;
            if (on) sparks(e.target);
            setCheck(task.key, on);
            if (on) pop(document.querySelector(`#ark [data-focus="plan-${CSS.escape(task.key)}"]`));
          },
        }), text),
      own ? el("button", {
        type: "button",
        class: "ark-small ark-ask",
        data: { focus: `ask-${task.key}` },
        "aria-label": asked ? `Hilferuf zu „${task.title}“ zurückziehen` : `Hilfe holen bei „${task.title}“`,
        "aria-pressed": String(Boolean(asked)),
        onclick: () => (asked ? closeHelp(task.key) : askHelp(task.key)),
      }, asked ? (asked.helper ? `${nameOf(asked.helper)} hilft` : "Hilfe gesucht") : "Hilfe") : null);
  }

  function finaleCard() {
    const i = viewed();
    const m = MILESTONES[i];
    const now = current();
    const open = openCount(m, state.checks);
    const ready = i === now && !open;
    const done = i < now;
    const f = m.finale;

    let foot;
    if (done) {
      foot = el("div", { class: "ark-finale-foot" },
        el("p", {}, `Geschafft am ${new Date(state.milestones[m.id].at).toLocaleDateString("de-DE")}.`),
        i === now - 1 ? el("button", { type: "button", class: "ark-small", data: { focus: "reopen" }, onclick: () => setMilestone(m, false) }, "Wieder öffnen") : null);
    } else if (ready) {
      foot = el("div", { class: "ark-finale-foot" },
        el("p", {}, "Alle Aufgaben sind erledigt. Trefft euch und legt los!"),
        el("button", { type: "button", class: "btn btn-primary", data: { focus: "finish" }, onclick: () => setMilestone(m, true) }, "Wir haben es geschafft"));
    } else {
      foot = el("div", { class: "ark-finale-foot" },
        el("p", {}, i > now
          ? "Kommt später. Zuerst ist der aktuelle Meilenstein dran."
          : `Noch ${open} ${open === 1 ? "Aufgabe" : "Aufgaben"} im Team, dann seid ihr bereit.`));
    }

    return el("section", { class: "ark-finale" + (ready ? " is-ready" : "") },
      el("p", { class: "ark-kicker" }, "Gemeinsames Ziel"),
      el("h3", {}, f.title),
      el("p", {}, f.where),
      el("div", { class: "ark-finale-cols" },
        el("div", {}, el("h4", {}, "Mitnehmen"), el("ul", {}, ...f.pack.map((x) => el("li", {}, x)))),
        el("div", {}, el("h4", {}, "So geht’s"), el("ol", {}, ...f.steps.map((x) => el("li", {}, x))))),
      foot);
  }

  function ago(iso) {
    const min = Math.floor((Date.now() - new Date(iso)) / 60000);
    if (min < 1) return "gerade eben";
    if (min < 60) return `vor ${min} Min.`;
    if (min < 24 * 60) return `vor ${Math.floor(min / 60)} Std.`;
    return new Date(iso).toLocaleDateString("de-DE", { day: "numeric", month: "long" });
  }

  // Alles, was passiert ist, das Neueste zuerst
  function events() {
    const title = (key) => lookup(key)?.task.title;
    const stamps = (obj, text) => Object.entries(obj).map(([id, v]) => ({ at: v.at, by: v.by, text: text(id) }));
    return [
      ...stamps(state.checks, (key) => title(key) && `${title(key)}`),
      ...stamps(state.quests, (id) => {
        const quest = QUESTS.find((q) => q.id === id);
        return quest && `Nebenquest: ${quest.title}`;
      }),
      ...stamps(state.milestones, (id) => `Meilenstein geschafft: ${MILESTONES.find((m) => m.id === id)?.finale.title}`),
      ...stamps(state.help, (key) => title(key) && `Braucht Hilfe: ${title(key)}`),
      ...state.dinos.map((d) => ({ at: d.at, by: d.by, text: `Neuer Dino: ${d.name === d.species ? "" : `${d.name}, `}${d.species} Level ${d.level}` })),
      ...state.deaths.map((d) => ({ at: d.at, by: d.by, text: `Gestorben: ${causeName(d)}` })),
      ...(state.server?.news ?? []).map((n) => ({ at: n.at, by: n.player, name: n.name, text: { join: "Ist jetzt auf dem Server", leave: "Hat den Server verlassen" }[n.kind] ?? serverNews(n) })),
      ...state.timers.filter((t) => remaining(t) <= 0).map((t) => ({ at: t.endsAt, by: t.by, text: timerDone(t) })),
    ].filter((x) => x.text).sort((a, b) => b.at.localeCompare(a.at));
  }

  const sayWho = (x) => (x.by ? nameOf(x.by) : x.name ?? "Euer Stamm");

  function feed() {
    const entries = events().slice(0, 6);
    return el("section", { class: "card ark-feed" },
      el("h3", {}, "Zuletzt passiert"),
      entries.length
        ? el("ul", {}, ...entries.map((x) => el("li", {},
            avatar(person(x.by)),
            el("span", {}, x.text, el("span", { class: "ark-task-from muted" }, `${sayWho(x)}, ${ago(x.at)}`)))))
        : el("p", { class: "muted" }, "Noch nichts. Wer setzt den ersten Haken?"));
  }

  // Eine Zeile mit dem Neuesten. Am Beamer wechseln sich die letzten Ereignisse ab.
  let tickerText = "";
  function renderTicker() {
    const list = events().slice(0, 6);
    const x = list[beamer && list.length ? tickerStep % list.length : 0];
    const text = x ? `${sayWho(x)} · ${x.text}` : "Hier steht, was gerade bei euch passiert.";
    const time = x ? ago(x.at) : "";
    if (`${text}${time}` === tickerText) return;
    const isNew = !tickerText.startsWith(text);
    tickerText = `${text}${time}`;
    const line = el("span", { class: isNew ? "is-new" : "" }, text);
    $("arkTicker").replaceChildren(...(x ? [avatar(person(x.by))] : []), line, el("time", {}, time));
  }

  // ---------- Timer ----------
  const remaining = (timer) => Date.parse(timer.endsAt) - (Date.now() + clock);
  const timerDone = (t) => `${t.title} ${TIMER_KINDS.find((k) => k.id === t.kind)?.done ?? "ist fertig"}`;

  function countdown(ms) {
    if (ms <= 0) return "Fertig";
    const s = Math.ceil(ms / 1000);
    const two = (n) => String(n).padStart(2, "0");
    const h = Math.floor(s / 3600);
    return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
  }

  function timerChips(prefix) {
    return [...state.timers].sort((a, b) => a.endsAt.localeCompare(b.endsAt)).map((t) => {
      const left = remaining(t);
      const kind = TIMER_KINDS.find((k) => k.id === t.kind);
      const share = 1 - Math.max(0, left) / (Date.parse(t.endsAt) - Date.parse(t.at));
      const chip = el("div", { class: "ark-timer" + (left <= 0 ? " is-over" : ""), data: { timer: t.id } },
        el("span", { class: "ark-timer-left" }, countdown(left)),
        el("span", { class: "ark-timer-text" }, t.title, el("span", {}, left <= 0 ? kind.done : `${kind.name}, von ${nameOf(t.by)}`)),
        left <= 0 && me && ["zaehmen", "brueten"].includes(t.kind)
          ? el("button", { type: "button", data: { focus: `${prefix}album-${t.id}` }, onclick: () => timerToAlbum(t) }, "Ins Album") : null,
        me ? el("button", {
          type: "button", class: "ark-timer-x", data: { focus: `${prefix}timer-${t.id}` },
          "aria-label": `Timer „${t.title}“ löschen`, onclick: () => removeTimer(t),
        }, "×") : null);
      chip.style.setProperty("--share", share);
      return chip;
    });
  }

  function removeTimer(t) {
    mutate(() => { state.timers = state.timers.filter((x) => x.id !== t.id); }, "DELETE", { timer: t.id }, {}).catch(() => {});
  }

  function timerToAlbum(t) {
    setZen(false);
    setBeamer(false);
    tab = "dinos";
    removeTimer(t);
    fillDinoForm({ name: "", species: "", level: "", owner: t.by }, null);
    say(`Trag „${t.title}“ jetzt mit Name, Art und Level ein.`);
    const field = $("arkDinoForm").elements.name;
    field.scrollIntoView({ block: "center" });
    field.focus({ preventScroll: true });
  }

  // Jede Sekunde: nur die Zahlen ändern, nicht alles neu zeichnen
  function tick() {
    if (!state) return;
    renderClock();
    let over = false;
    for (const t of state.timers) {
      const left = remaining(t);
      for (const chip of document.querySelectorAll(`#ark [data-timer="${t.id}"]`)) {
        chip.firstChild.textContent = countdown(left);
        chip.style.setProperty("--share", 1 - Math.max(0, left) / (Date.parse(t.endsAt) - Date.parse(t.at)));
      }
      if (left > 0 || rung.has(t.id)) continue;
      rung.add(t.id);
      over = true;
      if (left > -60000) {
        toast(timerDone(t), true);
        if (sound) playChime();
      }
    }
    if (over && !document.activeElement?.matches("#ark select")) render();
  }

  // ---------- Dino-Album ----------
  function fillDinoForm(dino, id) {
    const f = $("arkDinoForm").elements;
    for (const field of ["name", "species", "level"]) f[field].value = dino[field];
    f.owner.value = dino.owner ?? "";
    editDino = id;
    render();
  }

  function album() {
    const list = [...state.dinos].sort((a, b) => b.level - a.level);
    const species = new Set(list.map((d) => d.species.toLowerCase())).size;
    if (!list.length) return [el("p", { class: "ark-empty muted" }, "Noch keine Dinos. Der erste gezähmte Dodo zählt auch.")];
    return [
      el("h2", { class: "ark-others" }, `Unser Album: ${list.length} ${list.length === 1 ? "Dino" : "Dinos"}, ${species} ${species === 1 ? "Art" : "Arten"}`),
      el("div", { class: "ark-album" }, ...list.map((d) => {
        const owner = person(d.owner);
        const asking = confirmId === d.id;
        return el("article", { class: "ark-dino", data: { color: owner?.color ?? "" } },
          el("div", { class: "ark-dino-top" },
            el("span", { class: "ark-dino-level" }, el("span", {}, "Level"), String(d.level)),
            el("span", {}, owner ? owner.name : "Gehört allen")),
          el("div", { class: "ark-dino-body" },
            el("h3", {}, d.name),
            el("p", { class: "muted" }, d.species),
            me ? el("div", { class: "ark-task-actions" },
              el("button", { type: "button", class: "ark-small", data: { focus: `dino-edit-${d.id}` }, onclick: () => {
                fillDinoForm(d, d.id);
                $("arkDinoForm").scrollIntoView({ block: "center" });
                $("arkDinoForm").elements.level.focus({ preventScroll: true });
              } }, "Ändern"),
              el("button", {
                type: "button", class: "ark-small ark-delete" + (asking ? " is-asking" : ""), data: { focus: `dino-del-${d.id}` },
                "aria-label": asking ? `${d.name} wirklich löschen` : `${d.name} löschen`,
                onclick: () => {
                  confirmId = asking ? null : d.id;
                  if (!asking) return render();
                  if (editDino === d.id) editDino = null;
                  mutate(() => { state.dinos = state.dinos.filter((x) => x.id !== d.id); }, "DELETE", { dino: d.id }, {}).catch(() => {});
                },
              }, asking ? "Löschen?" : "×")) : null));
      })),
    ];
  }

  // Nur neu füllen, wenn sich die Mitglieder geändert haben, sonst geht die Auswahl verloren
  let ownerList = "";
  function renderOwners() {
    const list = JSON.stringify(state.players);
    if (list === ownerList) return;
    const select = $("arkDinoOwner");
    const value = ownerList ? select.value : me ?? "";
    ownerList = list;
    select.replaceChildren(...state.players.map((p) => el("option", { value: p.id }, p.name)), el("option", { value: "" }, "Allen"));
    select.value = state.players.some((p) => p.id === value) ? value : "";
  }

  function renderDinos() {
    renderOwners();
    $("arkTimerForm").hidden = $("arkDinoForm").hidden = !me;
    $("arkDinoFormTitle").textContent = editDino ? "Dino ändern" : "Dino ins Album eintragen";
    $("arkDinoSubmit").textContent = editDino ? "Speichern" : "Eintragen";
    $("arkDinoCancel").hidden = !editDino;
    $("arkAlbum").replaceChildren(...(tab === "dinos" ? album() : []));
  }

  // ---------- Boss-Check ----------
  function setGear(key, fields) {
    mutate(() => { state.gear = { ...state.gear, [key]: { ...state.gear[key], ...fields } }; }, "PUT", { gear: key }, fields).catch(() => {});
  }

  function gearRow(item) {
    const s = gearStatus(item, state);
    const button = (text, label, have) => el("button", {
      type: "button", class: "ark-small", disabled: !me || have < 0 || have > s.need, "aria-label": `${item.title}: ${label}`,
      data: { focus: `gear-${label}-${item.key}` }, onclick: () => setGear(item.key, { have }),
    }, text);
    // Bei großen Mengen in größeren Schritten
    const step = s.need > 20 ? 10 : 1;
    const amount = s.need === 1
      ? el("input", { type: "checkbox", checked: s.ready, disabled: !me, data: { focus: `gear-${item.key}` }, "aria-label": item.title, onchange: (e) => {
          if (e.target.checked) sparks(e.target);
          setGear(item.key, { have: e.target.checked ? 1 : 0 });
        } })
      : el("div", { class: "ark-step" },
          button("−", "weniger", s.have > 0 ? Math.max(0, s.have - step) : -1),
          el("span", {}, `${s.have} / ${s.need}`),
          button("+", "mehr", s.have < s.need ? Math.min(s.need, s.have + step) : s.need + 1));
    const who = el("select", {
      class: "ark-small", disabled: !me, "aria-label": `Wer kümmert sich um: ${item.title}`, data: { focus: `gearwho-${item.key}` },
      onchange: (e) => { const { value } = e.target; e.target.blur(); setGear(item.key, { who: value }); },
    }, s.who ? null : el("option", { value: "" }, item.role ? "Noch niemand" : "Alle"), ...state.players.map((p) => el("option", { value: p.id }, p.name)));
    who.value = s.who ?? "";
    const note = [item.how, s.auto ? "im Plan abgehakt" : ""].filter(Boolean).join(", ");
    return el("li", { class: "ark-gear" + (s.ready ? " is-done" : "") },
      amount,
      el("span", { class: "ark-gear-text" }, item.title, note ? el("span", { class: "muted" }, note) : null),
      who);
  }

  function bossTab() {
    const next = BOSSES.find((b) => !state.milestones[b.milestone]) ?? BOSSES.at(-1);
    const b = BOSSES.find((x) => x.id === boss) ?? next;
    const { done, total } = bossReadiness(b, state);
    const missing = gearItems(b).filter((item) => !gearStatus(item, state).ready);
    const beaten = Boolean(state.milestones[b.milestone]);
    const byPlayer = state.players
      .map((p) => ({ p, items: missing.filter((item) => gearStatus(item, state).who === p.id) }))
      .filter((x) => x.items.length);
    return [
      el("div", { class: "ark-chips ark-bosses" }, ...BOSSES.map((x) => {
        const r = bossReadiness(x, state);
        return el("button", {
          type: "button", class: "ark-chip", "aria-pressed": String(x === b), data: { focus: `boss-${x.id}` },
          onclick: () => { boss = x.id; render(); },
        }, `${x.name} · ${state.milestones[x.milestone] ? "besiegt" : `${r.done} von ${r.total}`}`);
      })),
      el("div", { class: "ark-mhead" },
        el("h2", {}, beaten ? `${b.name} ist besiegt` : missing.length ? `${b.name}: noch ${missing.length} ${missing.length === 1 ? "Punkt" : "Punkte"} offen` : `${b.name}: Ihr seid bereit!`),
        el("p", { class: "muted" }, "Was ihr im Plan abhakt, zählt hier von selbst mit. Den Rest tragt ihr hier ein."),
        bar({ done, total }, `boss-${b.id}`)),
      el("div", { class: "ark-plan" },
        el("div", { class: "ark-side" }, ...Object.entries(b.groups).map(([name, items]) =>
          el("section", { class: "card" }, el("h3", { class: "ark-col-title" }, name),
            el("ul", { class: "ark-list" }, ...gearItems(b).filter((item) => items.some((x) => x.id === item.id)).map(gearRow))))),
        beaten ? null : el("section", { class: "ark-finale" + (missing.length ? "" : " is-ready") },
          el("h3", {}, missing.length ? "Wer muss noch was?" : "Alles bereit"),
          ...(missing.length ? [] : [el("p", {}, "Schaut noch einmal in euren Meilenstein und legt los.")]),
          ...byPlayer.map(({ p, items }) => el("div", { class: "ark-todo" }, avatar(p),
            el("div", {}, el("strong", {}, p.name), el("ul", {}, ...items.map((item) => el("li", {}, item.title)))))),
          missing.some((item) => !gearStatus(item, state).who)
            ? el("div", { class: "ark-todo" }, el("span", { class: "ark-avatar is-empty", "aria-hidden": "true" }, "?"),
                el("div", {}, el("strong", {}, "Alle oder noch niemand"), el("ul", {}, ...missing.filter((item) => !gearStatus(item, state).who).map((item) => el("li", {}, item.title)))))
            : null)),
    ];
  }

  // ---------- Erfolge und Todeszähler ----------
  const badge = (a, got) => el("span", { class: "ark-badge" + (got ? " is-on" : ""), "aria-hidden": "true" }, a.sign);

  function die(cause) {
    const death = { id: "neu", by: me, cause, at: new Date().toISOString() };
    mutate(() => { state.deaths = [...state.deaths, death]; }, "POST", { death: "" }, { cause }).catch(() => {});
    deathScene(death);
  }

  function deathCard() {
    const rows = state.players.map((p) => {
      const list = state.deaths.filter((d) => d.by === p.id);
      const reasons = new Map();
      for (const d of list) reasons.set(causeName(d), (reasons.get(causeName(d)) ?? 0) + 1);
      const top = [...reasons].sort((a, b) => b[1] - a[1])[0]?.[0];
      return { p, n: list.length, top };
    }).sort((a, b) => b.n - a.n);
    const max = Math.max(1, rows[0].n);
    const last = state.deaths.filter((d) => d.by === me).at(-1);
    // Sobald der Server Tode meldet, tippt man nur noch den Grund an, wenn der Server ihn nicht kennt
    const auto = state.server?.logReady && state.server.status === "ok";
    const askWhy = auto && last?.auto && last.cause === "unbekannt";
    const explain = (cause) => mutate(() => {
      state.deaths = state.deaths.map((d) => (d.id === last.id ? { ...d, cause } : d));
    }, "PATCH", { death: last.id }, { cause }).catch(() => {});
    return el("section", { class: "card ark-deaths" },
      el("h2", { class: "ark-col-title" }, "Todeszähler"),
      el("ol", {}, ...rows.map(({ p, n, top }) => el("li", {},
        avatar(p),
        el("div", {},
          el("span", { class: "ark-death-name" }, el("strong", {}, p.name), el("span", { class: "muted" }, n ? `meistens: ${top}` : "lebt noch")),
          bar({ done: n, total: max }, `tod-${p.id}`, p.id)),
        el("strong", { class: "ark-death-n" }, String(n))))),
      auto && !askWhy ? el("p", { class: "ark-undo muted" }, "Zählt automatisch, der ARK-Server meldet jeden Tod.") : null,
      askWhy ? el("p", { class: "ark-label" }, "Woran bist du zuletzt gestorben? ", el("span", { class: "muted" }, "Der Server hat keinen Grund genannt.")) : null,
      me && !auto ? el("p", { class: "ark-label" }, "Du bist gestorben? Woran? ", el("span", { class: "muted" }, "Antippen zählt sofort.")) : null,
      me && (!auto || askWhy) ? el("div", { class: "ark-chips" }, ...CAUSES.map((c) =>
        el("button", { type: "button", class: "ark-chip", data: { focus: `tod-${c.id}` }, onclick: () => (askWhy ? explain(c.id) : die(c.id)) }, c.name))) : null,
      me && last && last.id !== "neu" && !last.auto ? el("p", { class: "ark-undo muted" }, `Dein letzter Tod: ${causeName(last)}, ${ago(last.at)}. `,
        el("button", { type: "button", class: "ark-link", data: { focus: "tod-undo" }, onclick: () =>
          mutate(() => { state.deaths = state.deaths.filter((d) => d.id !== last.id); }, "DELETE", { death: last.id }, {}).catch(() => {}) }, "Zurücknehmen")) : null);
  }

  function ruhmTab() {
    const team = TEAM_ACHIEVEMENTS.filter((a) => a.value(state) >= a.goal).length;
    return [
      el("div", { class: "ark-plan" },
        el("section", { class: "card" },
          el("h2", { class: "ark-col-title" }, "Erfolge für jeden"),
          el("ul", { class: "ark-badges" }, ...ACHIEVEMENTS.map((a) => {
            const has = state.players.filter((p) => a.value(state, p.id) >= a.goal);
            const mine = me ? Math.min(a.goal, a.value(state, me)) : 0;
            const got = has.some((p) => p.id === me);
            return el("li", {}, badge(a, me ? got : has.length),
              el("div", {}, el("strong", {}, a.name), el("span", { class: "muted" }, a.text + (me && !got && a.goal > 1 ? ` (${mine} von ${a.goal})` : ""))),
              el("span", { class: "ark-owners" }, ...has.map(avatar), has.length ? el("span", { class: "ark-sr" }, `Geschafft von ${has.map((p) => p.name).join(", ")}`) : null));
          }))),
        el("div", { class: "ark-side" },
          deathCard(),
          el("section", { class: "card" },
            el("h2", { class: "ark-col-title" }, `Team-Erfolge: ${team} von ${TEAM_ACHIEVEMENTS.length}`),
            el("ul", { class: "ark-badges" }, ...TEAM_ACHIEVEMENTS.map((a) => {
              const value = a.value(state);
              return el("li", {}, badge(a, value >= a.goal),
                el("div", {}, el("strong", {}, a.name), el("span", { class: "muted" }, a.text + (value < a.goal && a.goal > 1 ? ` (${value} von ${a.goal})` : ""))));
            }))))),
    ];
  }

  // ---------- Statistik ----------
  async function loadStats() {
    if (tab !== "statistik" || locked || document.hidden || Date.now() - statsAt < STATS_MS) return;
    statsAt = Date.now();
    try {
      stats = await request("GET", { stats: "" });
    } catch (err) {
      statsAt = 0; // beim nächsten Abfragen noch einmal
      if (!stats) $("tab-statistik").replaceChildren(el("p", { class: "muted" }, "Die Statistik lässt sich gerade nicht laden. Gleich kommt ein neuer Versuch."));
      return;
    }
    if (tab === "statistik") render();
  }

  const clockTime = (ms) => new Date(ms).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  const dateTime = (ms) => `${new Date(ms).toLocaleDateString("de-DE", { weekday: "short" })} ${clockTime(ms)}`;
  const withLevel = (name, level) => (level ? `${name}, Level ${level}` : name);

  // Zeitstrahl: Balken = online, Striche = Tode
  function timeline(s) {
    const span = Math.max(s.to - s.from, 60000);
    const left = (at) => `${((at - s.from) / span) * 100}%`;
    const label = span > 20 * 3600000 ? dateTime : clockTime;
    return el("section", { class: "card ark-stat-wide" },
      el("h2", { class: "ark-col-title" }, "Wer war wann online?"),
      el("p", { class: "muted" }, "Balken: auf dem Server. Totenkopf: gestorben. Fahr darüber oder tipp darauf für Einzelheiten."),
      el("div", { class: "ark-zeit" },
        ...s.rows.flatMap((r) => [
          el("span", { class: "ark-zeit-name" }, avatar(r.player), el("span", {}, r.player.name)),
          el("div", { class: "ark-zeit-bahn" },
            ...r.online.map((o) => el("button", {
              type: "button", class: "ark-zeit-balken", style: `left:${left(o.from)};width:${((o.to - o.from) / span) * 100}%`,
              data: { color: r.player.color, tip: `${r.player.name}: ${label(o.from)} bis ${label(o.to)}, ${duration(o.to - o.from)}` },
            })),
            ...r.deaths.map((d) => el("button", {
              type: "button", class: "ark-zeit-tod", style: `left:${left(d.at)}`,
              data: { tip: `${r.player.name}, ${label(d.at)}: ${d.killer ? `getötet von ${withLevel(d.killer, d.killerLevel)}` : causeName(d)}` },
            }, "☠"))),
        ]),
        el("span"),
        el("div", { class: "ark-zeit-achse muted" }, ...[s.from, s.from + span / 2, s.from + span].map((at) => el("span", {}, label(at))))));
  }

  function hourChart(s) {
    const top = Math.max(1, ...s.hours.map((h) => h.deaths.length));
    return el("section", { class: "card" },
      el("h2", { class: "ark-col-title" }, "Tode pro Stunde"),
      el("div", { class: "ark-stunden" }, ...s.hours.map((h) => {
        const by = s.rows.map((r) => [r.player.name, h.deaths.filter((d) => d.by === r.player.id).length]).filter(([, n]) => n);
        return el("button", { type: "button", data: { tip: `${dateTime(h.at)} Uhr: ${by.length ? by.map(([name, n]) => `${name} ${n}`).join(", ") : "niemand gestorben"}` } },
          el("span", { style: `height:${(h.deaths.length / top) * 100}%` }));
      })),
      el("div", { class: "ark-zeit-achse muted" }, el("span", {}, dateTime(s.hours[0].at)), el("span", {}, `höchstens ${top} in einer Stunde`), el("span", {}, dateTime(s.hours.at(-1).at))));
  }

  function killerCard(s) {
    const top = s.killers.slice(0, 8);
    return el("section", { class: "card" },
      el("h2", { class: "ark-col-title" }, "Die gefährlichsten Gegner"),
      top.length ? el("ol", { class: "ark-taeter" }, ...top.map((k) => {
        const level = Math.max(0, ...k.items.map((d) => d.killerLevel ?? 0));
        const victims = [...new Set(k.items.map((d) => nameOf(d.by)))].join(", ");
        return el("li", {}, el("div", {}, el("strong", {}, k.name), el("span", { class: "muted" }, `${level ? `bis Level ${level} · ` : ""}${victims}`)),
          el("strong", {}, String(k.n)), bar({ done: k.n, total: top[0].n }, `taeter-${k.name}`));
      })) : el("p", { class: "ark-empty muted" }, "Noch hat euch niemand erwischt."));
  }

  function recordCard({ records: r }) {
    const items = [
      r.survivor && ["Längste Zeit am Leben", nameOf(r.survivor.player.id), `${duration(r.survivor.longest)} gespielt ohne Tod`],
      r.fastest && ["Schnellster Doppel-Tod", nameOf(r.fastest.by), `${duration(r.fastest.gap)} zwischen zwei Toden`],
      r.strongest && ["Stärkster Gegner", withLevel(r.strongest.killer, r.strongest.killerLevel), `hat ${nameOf(r.strongest.by)} erwischt`],
      r.worstHour && ["Schlimmste Stunde", `${dateTime(r.worstHour.at)} Uhr`, `${r.worstHour.deaths.length} ${r.worstHour.deaths.length === 1 ? "Tod" : "Tode"}`],
      r.vandal && ["Größter Randalierer", r.vandal.name, `hat zerstört: ${r.vandal.items.map((w) => w.item).slice(0, 3).join(", ")}${r.vandal.n > 3 ? " und mehr" : ""}`],
      r.tame && ["Stärkster Dino", withLevel(r.tame.species, r.tame.level), r.tame.by ? `von ${nameOf(r.tame.by)}` : "gezähmt"],
    ].filter(Boolean);
    return el("section", { class: "card" },
      el("h2", { class: "ark-col-title" }, "Rekorde"),
      items.length ? el("dl", { class: "ark-rekorde" }, ...items.map(([title, main, sub]) =>
        el("div", {}, el("dt", { class: "muted" }, title), el("dd", {}, el("strong", {}, main), el("span", { class: "muted" }, sub)))))
        : el("p", { class: "ark-empty muted" }, "Noch keine Rekorde."));
  }

  function playerTable(s) {
    const heads = ["", "Spielzeit", "Tode", "Tode pro Stunde", "Längste Zeit am Leben", "Höchstes Level beim Tod", "Stirbt am liebsten an", "Dinos"];
    return el("section", { class: "card ark-stat-wide" },
      el("h2", { class: "ark-col-title" }, "Alle im Vergleich"),
      el("div", { class: "ark-table" }, el("table", {},
        el("thead", {}, el("tr", {}, ...heads.map((h) => el("th", { scope: "col" }, h)))),
        el("tbody", {}, ...s.rows.toSorted((a, b) => b.time - a.time).map((r) => el("tr", {},
          el("th", { scope: "row" }, el("span", { class: "ark-zeit-name" }, avatar(r.player), r.player.name)),
          ...[
            r.time ? duration(r.time) : "–", r.deaths.length, r.perHour === null ? "–" : r.perHour.toLocaleString("de-DE", { maximumFractionDigits: 1 }),
            r.longest ? duration(r.longest) : "–", r.level ?? "–", r.nemesis ? `${r.nemesis.name} (${r.nemesis.n})` : "–", r.tames,
          ].map((x) => el("td", {}, String(x)))))))));
  }

  function statsTab() {
    if (!stats) return [el("p", { class: "muted" }, "Statistik wird geladen …")];
    const now = Date.now() + clock;
    const s = evaluate(stats, state.players, statsAll ? 0 : dayStart(now), now);
    const choice = (all, text) => el("button", {
      type: "button", class: "ark-chip", "aria-pressed": String(statsAll === all), data: { focus: `stat-${all}` },
      onclick: () => { statsAll = all; render(); },
    }, text);
    const tile = (value, text) => el("div", { class: "card ark-kachel" }, el("strong", {}, String(value)), el("span", { class: "muted" }, text));
    const empty = !s.hours.length;
    return [
      el("div", { class: "ark-chips" }, choice(false, "Heute"), choice(true, "Gesamt")),
      el("div", { class: "ark-kacheln" },
        tile(s.deaths.length, "Tode"),
        tile(s.time ? duration(s.time) : "–", "Spielzeit zusammen"),
        tile(s.peak, "gleichzeitig online, höchstens"),
        tile(s.tames.length, "Dinos dazugekommen"),
        tile(s.losses.length, "Dinos verloren"),
        tile(s.wrecks.length, "Bauten zerstört"),
        state.server?.day ? tile(state.server.day, "Tag auf der Insel") : ""),
      empty ? el("p", { class: "ark-empty muted" }, "In diesem Zeitraum war noch niemand auf dem Server.") : null,
      empty ? null : el("div", { class: "ark-statistik" }, timeline(s),
        el("div", { class: "ark-statistik-spalte" }, hourChart(s), recordCard(s)), killerCard(s), playerTable(s)),
      stats.unknown.length ? el("p", { class: "muted" }, `Noch niemandem zugeordnet und deshalb nicht mitgezählt: ${stats.unknown.join(", ")}. Das Zuordnen geht in der Admin-Ansicht.`) : null,
      el("p", { class: "muted" }, `Aus ${stats.lines} Protokollzeilen des Servers. „Heute“ beginnt um 6 Uhr früh. Online-Zeiten werden seit dem 27.12. gesammelt.`),
    ];
  }

  // Ein Hinweis für alle Diagramme, per Maus, Finger und Tastatur
  function showTip(e) {
    const tip = $("arkTip");
    const mark = e.target.closest("[data-tip]");
    tip.textContent = mark?.dataset.tip ?? "";
    if (!mark) return;
    const box = mark.getBoundingClientRect();
    const x = Math.min(Math.max(box.left + box.width / 2, tip.offsetWidth / 2 + 8), document.documentElement.clientWidth - tip.offsetWidth / 2 - 8);
    tip.style.left = `${x}px`;
    tip.style.top = `${box.top - 8}px`;
  }
  for (const type of ["pointerover", "focusin", "click"]) $("tab-statistik").addEventListener(type, showTip);
  $("tab-statistik").addEventListener("pointerleave", showTip);
  addEventListener("scroll", () => { $("arkTip").textContent = ""; }, { passive: true });

  // ---------- Fokus-Modus, Beamer, Ton ----------
  const remember = (key, on) => { try { on ? localStorage.setItem(key, "an") : localStorage.removeItem(key); } catch (e) {} };

  // Den Bildschirm nicht ausgehen lassen, solange Fokus oder Beamer laufen
  let lock = null;
  async function keepAwake() {
    const want = (zen || beamer) && !document.hidden;
    try {
      if (want && (!lock || lock.released)) lock = await navigator.wakeLock?.request("screen");
      else if (!want && lock) { await lock.release(); lock = null; }
    } catch (e) {} // zum Beispiel im Energiesparmodus nicht erlaubt
  }

  function setZen(on) {
    if (zen === on) return;
    zen = on;
    zenLast = null;
    remember(ZEN_KEY, on);
    render();
    keepAwake();
    (on ? document.querySelector('[data-focus="zen-off"]') : $("arkZenOn"))?.focus({ preventScroll: true });
  }

  function setBeamer(on) {
    if (beamer === on) return;
    beamer = on;
    document.documentElement.classList.toggle("ark-beamer", on);
    $("arkBeamerOn").textContent = on ? "Beamer beenden" : "Beamer";
    if (on) {
      setZen(false);
      document.documentElement.requestFullscreen?.().catch(() => {}); // ohne Vollbild geht es auch
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    tickerText = "";
    if (state) render();
    keepAwake();
  }

  function setSound(on) {
    sound = on;
    remember(SOUND_KEY, on);
    if (on) {
      unlockSound();
      setTimeout(playChime, 80);
    }
    renderSound();
    render();
  }

  function renderSound() {
    $("arkSound").textContent = sound ? "Ton an" : "Ton aus";
    $("arkSound").setAttribute("aria-pressed", String(sound));
  }

  function renderMotion() {
    $("arkMotion").textContent = moving() ? "Animationen an" : "Animationen aus";
    $("arkMotion").setAttribute("aria-pressed", String(moving()));
  }

  function renderZen() {
    const root = $("arkZen");
    root.hidden = !zen;
    document.documentElement.classList.toggle("ark-zen-on", zen);
    // Was unter dem Fokus-Modus liegt, ist auch mit der Tastatur nicht erreichbar
    const behind = [...document.querySelectorAll(".site-header, .site-footer"), ...[...$("ark").children].filter((x) => x !== root && !["arkFeier", "arkToasts", "arkEffekt"].includes(x.id))];
    for (const node of behind) node.inert = zen;
    if (!zen) return root.replaceChildren();

    const role = me && roleOf(me);
    const now = Math.min(current(), MILESTONES.length - 1);
    const m = MILESTONES[now];
    const off = el("button", { type: "button", class: "ark-zen-off", data: { focus: "zen-off" }, onclick: () => setZen(false) }, "Fokus beenden");
    if (!role) {
      return root.replaceChildren(
        el("header", { class: "ark-zen-head" }, el("h2", {}, "Fokus-Modus"), off),
        el("p", { class: "ark-zen-empty" }, me ? "Such dir zuerst eine Rolle aus. Danach stehen hier deine nächsten drei Aufgaben." : "Sag zuerst, wer du bist, und such dir eine Rolle aus."));
    }

    const p = roleProgress(m, role.id, state);
    const won = current() === MILESTONES.length;
    const open = won ? [] : roleTasks(m, role.id).filter((task) => !state.checks[task.key]);
    const teamOpen = openCount(m, state.checks);
    const undo = zenLast && state.checks[zenLast] && !state.milestones[m.id] ? lookup(zenLast) : null;
    const helping = Object.entries(state.help).find(([, h]) => h.helper === me);
    const wanted = Object.entries(state.help).find(([key, h]) => !h.helper && h.by !== me && rankHelpers(key, state)[0]?.player === me);

    const items = open.slice(0, 3).map((task) => {
      const asked = state.help[task.key];
      return el("li", {},
        el("label", {},
          el("input", { type: "checkbox", data: { focus: `zen-${task.key}` }, onchange: () => { zenLast = task.key; setCheck(task.key, true); } }),
          el("span", {}, el("strong", {}, task.title), el("span", {}, task.how))),
        el("button", { type: "button", class: "ark-zen-ask", data: { focus: `zenask-${task.key}` }, "aria-pressed": String(Boolean(asked)), onclick: () => (asked ? closeHelp(task.key) : askHelp(task.key)) },
          asked ? (asked.helper ? `${nameOf(asked.helper)} hilft` : "Hilfe gesucht") : "Hilfe"));
    });

    root.replaceChildren(...[
      el("header", { class: "ark-zen-head" },
        el("div", {}, el("p", {}, `${role.name} · Meilenstein ${now + 1}: ${m.name}`), el("h2", {}, `${p.done} von ${p.total} erledigt`)),
        off),
      bar(p, "zen", me),
      wanted || helping ? el("div", { class: "ark-zen-help" },
        el("span", {}, wanted ? `${nameOf(wanted[1].by)} braucht dich: ${lookup(wanted[0])?.task.title}` : `Du hilfst ${nameOf(helping[1].by)}: ${lookup(helping[0])?.task.title}`),
        wanted
          ? el("button", { type: "button", data: { focus: "zen-join" }, onclick: () => joinHelp(wanted[0]) }, "Ich helfe")
          : el("button", { type: "button", data: { focus: "zen-close" }, onclick: () => closeHelp(helping[0]) }, "Fertig geholfen")) : null,
      items.length
        ? el("ol", { class: "ark-zen-list" }, ...items)
        : el("div", { class: "ark-zen-empty" },
            el("p", {}, won ? "Ihr habt ARK durchgespielt." : teamOpen ? `Du bist fertig. Im Team ${teamOpen === 1 ? "ist noch 1 Aufgabe" : `sind noch ${teamOpen} Aufgaben`} offen, frag die anderen.` : `Alles bereit: ${m.finale.title}`),
            !won && !teamOpen ? el("button", { type: "button", class: "btn btn-primary", data: { focus: "zen-finish" }, onclick: () => setMilestone(m, true) }, "Wir haben es geschafft") : null),
      el("footer", { class: "ark-zen-foot" },
        undo ? el("p", {}, `Erledigt: ${undo.task.title} `, el("button", { type: "button", class: "ark-link", data: { focus: "zen-undo" }, onclick: () => { setCheck(zenLast, false); zenLast = null; } }, "Zurück")) : null,
        el("div", { class: "ark-timers" }, ...timerChips("zen-"))),
    ].filter(Boolean));
  }

  function questsTab() {
    const done = Object.keys(state.quests).filter((id) => QUESTS.some((q) => q.id === id)).length;
    return [
      el("div", { class: "ark-mhead" },
        el("p", { class: "ark-kicker" }, "Freiwillig, zählt nicht für die Meilensteine"),
        el("h2", {}, `Nebenquests: ${done} von ${QUESTS.length}`),
        bar({ done, total: QUESTS.length }, "quests")),
      ...QUEST_LEVELS.flatMap((level) => [
        el("div", { class: "ark-qhead" }, el("h3", {}, level.name), el("p", { class: "muted" }, level.text)),
        el("div", { class: "ark-quests" }, ...QUESTS.filter((q) => q.level === level.id).map((q) => {
          const hit = state.quests[q.id];
          return el("label", { class: "ark-quest" + (hit ? " is-done" : "") },
            el("input", {
              type: "checkbox",
              checked: Boolean(hit),
              disabled: !me,
              data: { focus: `quest-${q.id}` },
              onchange: (e) => {
                if (e.target.checked) sparks(e.target);
                setQuest(q.id, e.target.checked);
              },
            }),
            el("span", {},
              el("span", { class: "ark-task-title" }, q.title),
              el("span", { class: "ark-how" }, hit ? `${nameOf(hit.by)}, ${ago(hit.at)}` : q.how)));
        })),
      ]),
    ];
  }

  function setQuest(id, done) {
    mutate(() => {
      const { [id]: old, ...rest } = state.quests;
      state.quests = done ? { ...rest, [id]: { by: me, at: new Date().toISOString() } } : rest;
    }, "PUT", { quest: id }, { done }).catch(() => {});
  }

  function planTab() {
    if (!me) return [el("p", { class: "ark-intro" }, "Tippe oben auf deine Karte, dann kannst du eine dieser Rollen nehmen."), el("div", { class: "ark-roles" }, ...ROLES.map((role) => {
      const holder = holderOf(role);
      return el("article", { class: "card ark-role" }, roleScene(role), el("h3", {}, role.name), el("p", { class: "ark-motto" }, role.motto), el("p", {}, role.text),
        el("p", { class: "ark-holder" }, holder ? avatar(holder) : null, holder ? `Hat ${holder.name}` : "Noch frei"));
    }))];
    const role = roleOf(me);
    if (!role || pickingRole) return [rolePicker()];

    const m = MILESTONES[viewed()];
    const tasks = roleTasks(m, role.id);
    const p = roleProgress(m, role.id, state);
    const canCheck = !state.milestones[m.id];
    const list = (items) => el("ul", { class: "ark-list" }, ...items.map((task) => planItem(task, canCheck, true)));
    const focus = m.focus[role.id];

    return [
      milestoneHead(),
      el("div", { class: "ark-plan" },
        el("section", { class: "card ark-mine" },
          el("div", { class: "ark-col-head" },
            avatar(state.players.find((x) => x.id === me)),
            el("h3", { class: "ark-col-title" }, `Deine Aufgaben als ${role.name}`),
            el("span", { class: "ark-count" }, `${p.done} von ${p.total} erledigt`)),
          bar(p, `mine-${m.id}-${role.id}`, me),
          el("dl", { class: "ark-focus" },
            el("dt", {}, "Dein Plan"), el("dd", {}, focus.text),
            el("dt", {}, "Jetzt lernen"), el("dd", {}, `${focus.learn}.`)),
          list(tasks.filter((task) => !task.shared)),
          el("h4", { class: "ark-sub" }, "Das macht jeder für sich"),
          list(tasks.filter((task) => task.shared)),
          el("div", { class: "ark-mine-foot" },
            el("p", { class: "muted" }, `Punkte beim Levelaufstieg: ${role.stats}.`),
            el("button", { type: "button", class: "ark-small", data: { focus: "change-role" }, onclick: () => { pickingRole = true; render(); } }, "Rolle wechseln"))),
        el("div", { class: "ark-side" }, finaleCard(), feed())),
    ];
  }

  function teamTab() {
    const m = MILESTONES[viewed()];
    const free = ROLES.some((r) => !holderOf(r));
    return [
      milestoneHead(),
      free ? el("p", { class: "muted" }, "Aufgaben von Rollen, die noch frei sind, kann jeder abhaken.") : null,
      el("div", { class: "ark-grid" }, ...ROLES.map((role) => {
        const holder = holderOf(role);
        const p = roleProgress(m, role.id, state);
        const canCheck = Boolean(me) && (!holder || holder.id === me) && !state.milestones[m.id];
        return el("section", { class: "card ark-col" },
          el("div", { class: "ark-col-head" },
            holder ? avatar(holder) : el("span", { class: "ark-avatar is-empty", "aria-hidden": "true" }, "?"),
            el("h3", { class: "ark-col-title" }, role.name, el("span", { class: "ark-task-from muted" }, holder ? holder.name : "noch frei")),
            el("span", { class: "ark-count" }, `${p.done} von ${p.total}`)),
          bar(p, `team-${m.id}-${role.id}`, holder?.id),
          el("ul", { class: "ark-list" }, ...roleTasks(m, role.id).map((task) => planItem(task, canCheck, !holder))));
      })),
      finaleCard(),
    ];
  }

  function renderTabs() {
    $("arkTabs").hidden = false;
    for (const id of TABS) {
      $(`tab-${id}`).hidden = id !== tab;
      document.querySelector(`#arkTabs [data-tab="${id}"]`).setAttribute("aria-pressed", String(id === tab));
    }
    const mineOpen = me ? state.tasks.filter((x) => x.assignee === me && !x.doneAt).length : 0;
    $("arkExtraCount").textContent = mineOpen ? `(${mineOpen})` : "";
    form.hidden = !me;
  }

  function renderForm() {
    const chip = (key, text, on, onclick) =>
      el("button", { type: "button", class: "ark-chip", data: { focus: `chip-${key}` }, "aria-pressed": String(on), onclick }, text);
    const all = chosen.size === state.players.length;
    $("arkAssign").replaceChildren(
      ...state.players.map((p) => chip(p.id, p.id === me ? `${p.name} (ich)` : p.name, chosen.has(p.id), () => {
        chosen.has(p.id) ? chosen.delete(p.id) : chosen.add(p.id);
        render();
      })),
      chip("alle", "Alle", all, () => {
        chosen = new Set(all ? [] : state.players.map((p) => p.id));
        render();
      }));
  }

  function render() {
    // Beim Neuzeichnen bleibt der Tastaturfokus auf demselben Element
    const focus = document.activeElement?.dataset?.focus;

    renderHero();
    renderPlayers();
    renderHelp();
    renderTicker();
    $("arkTimers").replaceChildren(...timerChips(""));
    renderTabs();
    renderForm();
    $("tab-plan").replaceChildren(...(tab === "plan" ? planTab() : []).filter(Boolean));
    $("tab-team").replaceChildren(...(tab === "team" ? teamTab() : []).filter(Boolean));
    $("tab-quests").replaceChildren(...(tab === "quests" ? questsTab() : []));
    $("tab-boss").replaceChildren(...(tab === "boss" ? bossTab() : []));
    $("tab-statistik").replaceChildren(...(tab === "statistik" ? statsTab() : []).filter(Boolean));
    $("tab-ruhm").replaceChildren(...(tab === "ruhm" ? ruhmTab() : []));
    renderDinos();
    renderBoard();
    renderZen();
    announceBadges();
    startParty();

    if (focus) document.querySelector(`#ark [data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }

  function renderBoard() {

    const of = (id) => state.tasks.filter((t) => t.assignee === id);
    const mine = state.players.find((p) => p.id === me);
    const others = state.players.filter((p) => p.id !== me);
    const parts = [];

    const pool = column({ id: "offen", title: "Noch offen", tasks: of(null), empty: "Keine offenen Aufgaben ohne Spieler." });
    parts.push(el("div", { class: "ark-top" },
      mine ? column({ id: mine.id, title: "Deine Aufgaben", player: mine, tasks: of(mine.id), empty: "Keine Extra-Aufgaben. Dein Plan steht unter „Mein Plan“.", main: true }) : null,
      pool));
    if (mine) parts.push(el("h2", { class: "ark-others" }, "Die anderen"));
    parts.push(el("div", { class: "ark-grid" },
      ...others.map((p) => column({ id: p.id, title: p.name, player: p, tasks: of(p.id), empty: "Noch keine Aufgaben." }))));
    board.replaceChildren(...parts);
  }

  // ---------- Start ----------
  drawTrail();
  const island = createIsland({
    map: $("arkMap"), back: $("arkBack"), front: $("arkFront"),
    minute: islandMinute,
    active: () => !zen && !locked && !document.hidden,
    onFrame: moveWalkers,
  });
  // Rollenkarten kippen zur Maus hin
  let tilted = null;
  $("tab-plan").addEventListener("pointermove", (e) => {
    const card = moving() && e.pointerType === "mouse" ? e.target.closest(".ark-role") : null;
    if (tilted && tilted !== card) tilted.style.transform = "";
    tilted = card;
    if (!card) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `perspective(700px) rotateX(${-y * 14}deg) rotateY(${x * 18}deg) translateY(-6px)`;
  });
  $("tab-plan").addEventListener("pointerleave", () => { if (tilted) tilted.style.transform = ""; });
  $("arkTabs").addEventListener("click", (e) => {
    const next = e.target.closest("[data-tab]")?.dataset.tab;
    if (!next) return;
    tab = next;
    $("arkTip").textContent = "";
    render();
    loadStats();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    if (!title) return;
    titleInput.value = "";
    titleInput.focus();
    mutate(null, "POST", null, { title, assignees: [...chosen] }).then(() => {
      // Danach wieder für sich selbst, damit nicht versehentlich alle die nächste Aufgabe bekommen
      chosen = new Set([me]);
      renderForm();
    }, () => {
      // Text nicht verlieren, wenn das Speichern scheitert
      if (!titleInput.value) titleInput.value = title;
    });
  });

  // Auf schmalen Bildschirmen die Karte dorthin schieben, wo ihr gerade seid
  let centered = false;
  function centerMap() {
    if (centered || !state) return;
    centered = true;
    const wrap = $("arkMapWrap");
    const [x] = NODES[Math.min(current(), NODES.length - 1)];
    wrap.scrollLeft = (x / 920) * wrap.scrollWidth - wrap.clientWidth / 2;
  }

  // Feste Formulare: Sie stehen im HTML, damit das Neuzeichnen keine Eingaben löscht
  $("arkTimerKind").append(...TIMER_KINDS.map((k) => el("option", { value: k.id }, k.name)));
  $("arkSpecies").append(...SPECIES.map((name) => el("option", { value: name })));

  $("arkTimerForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const minutes = Number(f.hours.value || 0) * 60 + Number(f.minutes.value || 0);
    if (!minutes) {
      say("Bitte eintragen, wie lange es dauert.", true);
      return f.minutes.focus();
    }
    mutate(null, "POST", { timer: "" }, { title: f.title.value, kind: f.kind.value, minutes }).then(() => {
      for (const field of ["title", "hours", "minutes"]) f[field].value = "";
      toast("Der Timer läuft.");
    }, () => {});
  });

  $("arkDinoForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const dino = { name: f.name.value, species: f.species.value, level: Number(f.level.value), owner: f.owner.value || null };
    const id = editDino;
    mutate(null, id ? "PATCH" : "POST", { dino: id ?? "" }, dino).then(() => fillDinoForm({ name: "", species: "", level: "", owner: me }, null), () => {});
  });
  $("arkDinoCancel").addEventListener("click", () => fillDinoForm({ name: "", species: "", level: "", owner: me }, null));

  $("arkZenOn").addEventListener("click", () => setZen(true));
  $("arkBeamerOn").addEventListener("click", () => setBeamer(!beamer));
  $("arkSound").addEventListener("click", () => setSound(!sound));
  renderSound();
  $("arkMotion").addEventListener("click", () => {
    setMoving(!moving());
    renderMotion();
    if (state) render();
  });
  renderMotion();
  document.addEventListener("pointerdown", () => { if (sound) unlockSound(); });
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) setBeamer(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (beamer) setBeamer(false);
    else if (zen) setZen(false);
  });
  document.addEventListener("visibilitychange", keepAwake);

  setInterval(tick, 1000);
  setInterval(() => {
    tickerStep++;
    if (state) renderTicker();
  }, 7000);
  // Passiert lange nichts und ist niemand im Spiel, reicht jede dritte Abfrage
  let round = 0;
  setInterval(() => {
    round++;
    const quiet = state && Date.now() - lastNews > 10 * 60000 && !onServer()?.length;
    if (!document.hidden && !locked && (!quiet || round % 3 === 0)) refresh();
  }, POLL_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  // Für den Fernseher: /ark/#beamer öffnet direkt die Beamer-Ansicht
  if (location.hash === "#beamer") setBeamer(true);
  keepAwake();
  refresh().then(centerMap);
})();
