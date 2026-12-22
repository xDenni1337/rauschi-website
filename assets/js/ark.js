// ARK-Aufgaben: gemeinsame Liste über /api/ark. Wer man ist, merkt sich nur das eigene Gerät.
(() => {
  const API = "/api/ark";
  const KEY = "ark_player";
  const POLL_MS = 15000;
  const IDEAS = [
    "Platz für die Basis suchen",
    "Schlafsack in der Basis aufstellen",
    "Metall farmen und Barren schmelzen",
    "Schmiede bauen",
    "Mörser und Stößel bauen",
    "Narkotika herstellen",
    "Beerenfarm anlegen",
    "Parasaurus zähmen",
    "Raptor zähmen",
    "Flugtier zähmen",
    "Vorratskisten sortieren",
    "Zaun um die Basis ziehen",
  ];

  const $ = (id) => document.getElementById(id);
  const board = $("arkBoard");
  const form = $("arkForm");
  const titleInput = $("arkTitle");
  const status = $("arkStatus");

  let state = null; // { rev, players, tasks }
  let me = null;
  let pending = 0; // laufende Änderungen
  let queue = Promise.resolve();
  let confirmId = null; // Aufgabe, deren Löschen gerade bestätigt werden soll
  let chosen = new Set(); // Auswahl unter "Für wen?"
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
  async function request(method, id, body) {
    const res = await fetch(API + (id ? `?id=${encodeURIComponent(id)}` : ""), {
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
      say(state ? "Keine Verbindung. Ich versuche es gleich wieder." : "Die Aufgaben konnten nicht geladen werden. Ich versuche es gleich wieder.", true);
    }
  }

  const prompt = () => say(me ? "" : "Tippe oben auf deinen Namen, dann kannst du loslegen.");

  // Änderung sofort anzeigen, nacheinander senden und danach den Stand vom Server übernehmen
  function mutate(optimistic, method, id, body) {
    pending++;
    if (optimistic) {
      optimistic();
      render();
    }
    const by = me;
    const run = queue.then(() => request(method, id, { by, ...body }));
    let failed = null;
    queue = run
      .then((data) => { state = { ...data, tasks: pending === 1 ? data.tasks : state.tasks }; })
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
    }, "PATCH", task.id, fields.send);

  const setDone = (task, done) =>
    change(task, { local: { doneAt: done ? new Date().toISOString() : null }, send: { done } }).catch(() => {});
  const assign = (task, assignee) =>
    change(task, { local: { assignee, doneAt: null }, send: { assignee } }).catch(() => {});

  function remove(task) {
    confirmId = null;
    mutate(() => {
      state.tasks = state.tasks.filter((t) => t.id !== task.id);
    }, "DELETE", task.id, {}).catch(() => {});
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
          try { localStorage.setItem(KEY, me); } catch (e) {}
          prompt();
          render();
        },
      }, avatar(p), p.name)));
  }

  function renderForm() {
    form.hidden = !me;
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
    renderForm();

    const of = (id) => state.tasks.filter((t) => t.assignee === id);
    const mine = state.players.find((p) => p.id === me);
    const others = state.players.filter((p) => p.id !== me);
    const parts = [];

    const pool = column({ id: "offen", title: "Noch offen", tasks: of(null), empty: "Keine offenen Aufgaben ohne Spieler." });
    parts.push(el("div", { class: "ark-top" },
      mine ? column({ id: mine.id, title: "Deine Aufgaben", player: mine, tasks: of(mine.id), empty: "Noch nichts zu tun. Trag oben etwas ein oder übernimm eine offene Aufgabe.", main: true }) : null,
      pool));
    if (mine) parts.push(el("h2", { class: "ark-others" }, "Die anderen"));
    parts.push(el("div", { class: "ark-grid" },
      ...others.map((p) => column({ id: p.id, title: p.name, player: p, tasks: of(p.id), empty: "Noch keine Aufgaben." }))));
    board.replaceChildren(...parts);

    if (focus) document.querySelector(`#ark [data-focus="${focus}"]`)?.focus({ preventScroll: true });
  }

  // ---------- Start ----------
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

  $("arkIdeas").replaceChildren(...IDEAS.map((idea) =>
    el("button", { type: "button", class: "ark-chip", onclick: () => { titleInput.value = idea; titleInput.focus(); } }, idea)));

  setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  refresh();
})();
