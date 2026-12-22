// ARK-Plan: Rollen, Meilensteine und Extra-Aufgaben. Der Stand liegt gemeinsam hinter /api/ark,
// die Inhalte stehen in ark-plan.mjs. Wer man ist, merkt sich nur das eigene Gerät.
import { MILESTONES, ROLES, currentIndex, openCount, roleTasks } from "./ark-plan.mjs";

(() => {
  const API = "/api/ark";
  const KEY = "ark_player";
  const TABS = ["plan", "team", "extra", "hilfe"];
  const POLL_MS = 15000;
  const $ = (id) => document.getElementById(id);
  const board = $("arkBoard");
  const form = $("arkForm");
  const titleInput = $("arkTitle");
  const status = $("arkStatus");

  let state = null; // { rev, players, tasks, roles, checks, milestones }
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

  async function refresh() {
    if (pending) return;
    // Eine offene Auswahlliste nicht unter den Fingern wegziehen
    if (state && document.activeElement?.matches("#arkBoard select")) return;
    try {
      const data = await request("GET");
      if (pending) return;
      const first = !state;
      if (first || data.rev > state.rev) {
        state = data;
        if (!state.players.some((p) => p.id === me)) me = null;
        if (first && me) chosen = new Set([me]);
        render();
      }
      if (first || status.classList.contains("is-error")) prompt();
    } catch (e) {
      say(state ? "Keine Verbindung. Ich versuche es gleich wieder." : "Der Plan konnte nicht geladen werden. Ich versuche es gleich wieder.", true);
    }
  }

  const prompt = () => say(me ? "" : "Tippe auf deinen Namen, dann kannst du loslegen.");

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

  function renderPlayers() {
    $("arkPlayers").replaceChildren(...state.players.map((p) =>
      el("button", {
        type: "button",
        class: "ark-player",
        data: { focus: `player-${p.id}` },
        "aria-pressed": String(p.id === me),
        onclick: () => {
          me = p.id;
          chosen = new Set([me]);
          confirmId = null;
          pickingRole = false;
          shown = null;
          try { localStorage.setItem(KEY, me); } catch (e) {}
          prompt();
          render();
        },
      }, avatar(p), p.name)));
  }

  // ---------- Plan ----------
  const roleOf = (playerId) => ROLES.find((r) => state.roles[r.id] === playerId);
  const holderOf = (role) => state.players.find((p) => p.id === state.roles[role.id]);
  const current = () => currentIndex(state.milestones);
  const viewed = () => Math.min(shown ?? current(), MILESTONES.length - 1);

  function progress(milestone, role) {
    const tasks = roleTasks(milestone, role.id);
    return { done: tasks.filter((task) => state.checks[task.key]).length, total: tasks.length };
  }

  function bar({ done, total }, playerId) {
    const fill = el("span", { data: playerId ? { player: playerId } : {} });
    fill.style.width = `${(done / total) * 100}%`;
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
      state.checks = done ? { ...rest, [key]: { by: me } } : rest;
    }, "PUT", { check: key }, { done }).catch(() => {});
  }

  function setMilestone(milestone, done) {
    mutate(null, "PUT", { milestone: milestone.id }, { done }).then(() => {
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

  function stepper() {
    const now = current();
    return el("ol", { class: "ark-steps" }, ...MILESTONES.map((m, i) => {
      const stateText = i < now ? "geschafft" : i === now ? "aktuell" : "kommt noch";
      return el("li", {}, el("button", {
        type: "button",
        class: `ark-step ${i < now ? "is-done" : i === now ? "is-now" : ""}`,
        data: { focus: `step-${m.id}` },
        "aria-pressed": String(i === viewed()),
        "aria-label": `Meilenstein ${i + 1}: ${m.name}, ${stateText}`,
        onclick: () => { shown = i; render(); },
      }, el("span", { class: "ark-step-no" }, i < now ? "✓" : String(i + 1)), el("span", { class: "ark-step-name" }, m.name)));
    }));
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
    return el("li", { class: "ark-task" + (done ? " is-done" : "") },
      el("label", { class: "ark-task-main" },
        el("input", {
          type: "checkbox",
          checked: done,
          data: { focus: `plan-${task.key}` },
          onchange: (e) => setCheck(task.key, e.target.checked),
        }), text));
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

  function teamBars() {
    const m = MILESTONES[viewed()];
    return el("section", { class: "card ark-teambars" },
      el("h3", {}, "Stand im Team"),
      el("ul", {}, ...ROLES.map((role) => {
        const holder = holderOf(role);
        const p = progress(m, role);
        return el("li", {},
          holder ? avatar(holder) : el("span", { class: "ark-avatar is-empty", "aria-hidden": "true" }, "?"),
          el("div", {},
            el("div", { class: "ark-teamline" },
              el("span", {}, el("strong", {}, role.name), ` ${holder ? holder.name : "noch frei"}`),
              el("span", { class: "ark-count" }, `${p.done} von ${p.total}`)),
            bar(p, holder?.id)));
      })));
  }

  function planTab() {
    if (!me) return [el("p", { class: "ark-intro" }, "Wähl zuerst oben deinen Namen."), el("div", { class: "ark-roles" }, ...ROLES.map((role) => {
      const holder = holderOf(role);
      return el("article", { class: "card ark-role" }, el("h3", {}, role.name), el("p", { class: "ark-motto" }, role.motto), el("p", {}, role.text),
        el("p", { class: "ark-holder" }, holder ? avatar(holder) : null, holder ? `Hat ${holder.name}` : "Noch frei"));
    }))];
    const role = roleOf(me);
    if (!role || pickingRole) return [rolePicker()];

    const m = MILESTONES[viewed()];
    const tasks = roleTasks(m, role.id);
    const p = progress(m, role);
    const canCheck = !state.milestones[m.id];
    const list = (items) => el("ul", { class: "ark-list" }, ...items.map((task) => planItem(task, canCheck, true)));
    const allDone = current() === MILESTONES.length;

    return [
      allDone ? el("p", { class: "ark-won" }, "Ihr habt ARK durchgespielt. Glückwunsch!") : null,
      stepper(),
      milestoneHead(),
      el("div", { class: "ark-plan" },
        el("section", { class: "card ark-mine" },
          el("div", { class: "ark-col-head" },
            avatar(state.players.find((x) => x.id === me)),
            el("h3", { class: "ark-col-title" }, `Deine Aufgaben als ${role.name}`),
            el("span", { class: "ark-count" }, `${p.done} von ${p.total} erledigt`)),
          bar(p, me),
          list(tasks.filter((task) => !task.shared)),
          el("h4", { class: "ark-sub" }, "Das macht jeder für sich"),
          list(tasks.filter((task) => task.shared)),
          el("div", { class: "ark-mine-foot" },
            el("p", { class: "muted" }, `Punkte beim Levelaufstieg: ${role.stats}.`),
            el("button", { type: "button", class: "ark-small", data: { focus: "change-role" }, onclick: () => { pickingRole = true; render(); } }, "Rolle wechseln"))),
        el("div", { class: "ark-side" }, teamBars(), finaleCard())),
    ];
  }

  function teamTab() {
    const m = MILESTONES[viewed()];
    const free = ROLES.some((r) => !holderOf(r));
    return [
      stepper(),
      milestoneHead(),
      free ? el("p", { class: "muted" }, "Aufgaben von Rollen, die noch frei sind, kann jeder abhaken.") : null,
      el("div", { class: "ark-grid" }, ...ROLES.map((role) => {
        const holder = holderOf(role);
        const p = progress(m, role);
        const canCheck = Boolean(me) && (!holder || holder.id === me) && !state.milestones[m.id];
        return el("section", { class: "card ark-col" },
          el("div", { class: "ark-col-head" },
            holder ? avatar(holder) : el("span", { class: "ark-avatar is-empty", "aria-hidden": "true" }, "?"),
            el("h3", { class: "ark-col-title" }, role.name, el("span", { class: "ark-task-from muted" }, holder ? holder.name : "noch frei")),
            el("span", { class: "ark-count" }, `${p.done} von ${p.total}`)),
          bar(p, holder?.id),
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

    renderPlayers();
    renderTabs();
    renderForm();
    $("tab-plan").replaceChildren(...(tab === "plan" ? planTab() : []).filter(Boolean));
    $("tab-team").replaceChildren(...(tab === "team" ? teamTab() : []).filter(Boolean));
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

  setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  refresh();
})();
