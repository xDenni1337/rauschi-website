// ARK-Plan: Rollen, Meilensteine und Extra-Aufgaben. Der Stand liegt gemeinsam hinter /api/ark,
// die Inhalte stehen in ark-plan.mjs. Wer man ist, merkt sich nur das eigene Gerät.
import {
  MILESTONES, QUESTS, QUEST_LEVELS, ROLES, currentIndex, lookup, milestoneShare, openCount,
  rankHelpers, roleProgress, roleShare, roleTasks, totalShare,
} from "./ark-plan.mjs";

(() => {
  const API = "/api/ark";
  const KEY = "ark_player";
  const TABS = ["plan", "team", "quests", "extra", "hilfe"];
  const POLL_MS = 10000;
  const $ = (id) => document.getElementById(id);
  const board = $("arkBoard");
  const form = $("arkForm");
  const titleInput = $("arkTitle");
  const status = $("arkStatus");

  let state = null; // { rev, players, tasks, roles, checks, milestones, quests, help }
  let me = null;
  let pending = 0; // laufende Änderungen
  let queue = Promise.resolve();
  let confirmId = null; // Aufgabe, deren Löschen gerade bestätigt werden soll
  let chosen = new Set(); // Auswahl unter "Für wen?"
  let tab = "plan";
  let shown = null; // angesehener Meilenstein (Index), null = der aktuelle
  let pickingRole = false; // Rollenwahl geöffnet, obwohl man schon eine Rolle hat
  const openDone = {}; // welche "Erledigt"-Bereiche aufgeklappt sind

  try { me = localStorage.getItem(KEY); } catch (e) {}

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

  const nameOf = (id) => state.players.find((p) => p.id === id)?.name || "?";
  const avatar = (p) => el("span", { class: "ark-avatar", data: { player: p.id }, "aria-hidden": "true" }, p.name.slice(0, 2));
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
    if (!res.ok || !data) throw new Error(data?.error || "Der Server antwortet gerade nicht.");
    return data;
  }

  // Was haben die anderen seit dem letzten Stand geschafft?
  function announce(old, next) {
    const fresh = (field) => Object.entries(next[field]).filter(([k, v]) => !old[field][k] && v.by !== me);
    const [milestone] = fresh("milestones");
    if (milestone) {
      const m = MILESTONES.find((x) => x.id === milestone[0]);
      return toast(`Meilenstein geschafft: ${m.finale.title}`, true);
    }
    const checks = fresh("checks");
    const names = [...new Set(checks.map(([, v]) => nameOf(v.by)))];
    if (checks.length === 1) toast(`${names[0]} hat erledigt: ${lookup(checks[0][0])?.task.title}`);
    else if (checks.length) toast(`${names.join(" und ")}: ${checks.length} Aufgaben erledigt`);
    for (const [id, v] of fresh("quests").slice(0, 2)) {
      toast(`${nameOf(v.by)} hat eine Nebenquest geschafft: ${QUESTS.find((q) => q.id === id)?.title}`);
    }
  }

  function toast(text, big = false) {
    const node = el("p", { class: "ark-toast" + (big ? " is-big" : "") }, text);
    $("arkToasts").append(node);
    setTimeout(() => node.remove(), big ? 9000 : 6000);
  }

  async function refresh() {
    if (pending) return;
    // Eine offene Auswahlliste nicht unter den Fingern wegziehen
    if (state && document.activeElement?.matches("#arkBoard select")) return;
    try {
      const data = await request("GET");
      if (pending) return;
      const first = !state;
      if (first || data.rev > state.rev) {
        const old = state;
        state = data;
        if (old) announce(old, data);
        if (!state.players.some((p) => p.id === me)) me = null;
        if (first && me) chosen = new Set([me]);
        render();
      }
      if (first || status.classList.contains("is-error")) prompt();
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
        onchange: (e) => setDone(task, e.target.checked),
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
      const fill = el("span", { data: { player: player.id } });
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
    me = id;
    chosen = new Set(id ? [id] : []);
    confirmId = null;
    pickingRole = false;
    shown = null;
    try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch (e) {}
    prompt();
    render();
  }

  function renderPlayers() {
    $("arkWho").replaceChildren(...(me
      ? ["Live-Stand der Gruppe", el("button", { type: "button", class: "ark-link", onclick: () => choosePlayer(null) }, `Nicht ${nameOf(me)}?`)]
      : ["Wer bist du? Tippe auf deine Karte."]));

    const m = MILESTONES[Math.min(current(), MILESTONES.length - 1)];
    $("arkPlayers").replaceChildren(...state.players.map((p) => {
      const role = roleOf(p.id);
      const step = role ? roleProgress(m, role.id, state) : { done: 0, total: 1 };
      const all = role ? roleShare(role.id, state) : 0;
      const quests = Object.values(state.quests).filter((q) => q.by === p.id).length;
      const asks = Object.values(state.help).some((h) => h.by === p.id);
      const helps = Object.values(state.help).find((h) => h.helper === p.id);

      const ring = el("span", { class: "ark-ring", data: { player: p.id } }, el("span", {}, p.name.slice(0, 2)));
      grow(`ring-${p.id}`, step.done / step.total, (v) => ring.style.setProperty("--share", v));
      const note = helps ? `hilft ${nameOf(helps.by)}` : asks ? "braucht Hilfe" : quests ? `${quests} ${quests === 1 ? "Nebenquest" : "Nebenquests"}` : "";

      const content = [
        ring,
        el("span", { class: "ark-player-text" },
          el("span", { class: "ark-player-name" }, p.name, p.id === me ? el("span", { class: "ark-you" }, "du") : null),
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
    const length = trail[i].getTotalLength();
    const stacks = [];
    const pins = state.players.filter((p) => roleOf(p.id)).map((p) => {
      const { done, total: sum } = roleProgress(MILESTONES[i], roleOf(p.id).id, state);
      const point = trail[i].getPointAtLength(length * (0.06 + 0.8 * (done / sum)));
      return { p, x: point.x, y: point.y };
    }).sort((a, b) => a.x - b.x).map((pin) => {
      const near = stacks.filter((x) => pin.x - x < 26).length;
      stacks.push(pin.x);
      const node = el("span", { class: "ark-pin", data: { player: pin.p.id } }, pin.p.name.slice(0, 2));
      node.style.setProperty("--stem", `${14 + near * 25}px`);
      place(node, pin.x, pin.y);
      return node;
    });
    $("arkPins").replaceChildren(...pins);
  }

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
        avatar(state.players.find((p) => p.id === h.by)),
        face ? el("span", { class: "ark-helparrow", "aria-hidden": "true" }, h.helper ? "+" : "?") : null,
        face ? avatar(state.players.find((p) => p.id === face)) : null,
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
    const fill = el("span", { data: playerId ? { player: playerId } : {} });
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
      if (done) toast(`Meilenstein geschafft: ${milestone.finale.title}`, true);
      shown = null;
      render();
      $("ark").scrollIntoView({ block: "start" });
    }, () => {});
  }

  function rolePicker() {
    const mine = roleOf(me);
    return el("section", { class: "ark-picker" },
      el("h2", {}, mine ? "Rolle wechseln" : `Such dir eine Rolle aus, ${nameOf(me)}`),
      el("p", { class: "muted" }, "Jede Rolle hat eigene Aufgaben für jeden Meilenstein. Haken bleiben bei der Rolle, auch wenn ihr später tauscht."),
      el("div", { class: "ark-roles" }, ...ROLES.map((role) => {
        const holder = holderOf(role);
        const isMine = holder?.id === me;
        return el("article", { class: "card ark-role" + (holder && !isMine ? " is-taken" : "") },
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
          onchange: (e) => setCheck(task.key, e.target.checked),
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

  function feed() {
    const entries = [
      ...Object.entries(state.checks).map(([key, v]) => ({ ...v, text: lookup(key)?.task.title })),
      ...Object.entries(state.quests).map(([id, v]) => ({ ...v, text: QUESTS.find((q) => q.id === id)?.title })),
      ...Object.entries(state.milestones).map(([id, v]) => ({ ...v, text: `Meilenstein: ${MILESTONES.find((m) => m.id === id)?.name}` })),
    ].filter((x) => x.text).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
    return el("section", { class: "card ark-feed" },
      el("h3", {}, "Zuletzt geschafft"),
      entries.length
        ? el("ul", {}, ...entries.map((x) => el("li", {},
            avatar(state.players.find((p) => p.id === x.by)),
            el("span", {}, x.text, el("span", { class: "ark-task-from muted" }, `${nameOf(x.by)}, ${ago(x.at)}`)))))
        : el("p", { class: "muted" }, "Noch nichts. Wer setzt den ersten Haken?"));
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
              onchange: (e) => setQuest(q.id, e.target.checked),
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
      return el("article", { class: "card ark-role" }, el("h3", {}, role.name), el("p", { class: "ark-motto" }, role.motto), el("p", {}, role.text),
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
    renderTabs();
    renderForm();
    $("tab-plan").replaceChildren(...(tab === "plan" ? planTab() : []).filter(Boolean));
    $("tab-team").replaceChildren(...(tab === "team" ? teamTab() : []).filter(Boolean));
    $("tab-quests").replaceChildren(...(tab === "quests" ? questsTab() : []));
    renderBoard();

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
  $("arkTabs").addEventListener("click", (e) => {
    const next = e.target.closest("[data-tab]")?.dataset.tab;
    if (!next) return;
    tab = next;
    render();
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

  setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  refresh().then(centerMap);
})();
