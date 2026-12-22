// Verwaltung des ARK-Plans (/admin/ark/)
(async () => {
  const API = "/api/admin/ark";
  const { ROLES } = await import("/assets/js/ark-plan.mjs");
  const $ = (id) => document.getElementById(id);
  let state = null;
  let asking = null; // "kick:<id>" oder "delete:<id>", was gerade bestätigt werden soll

  const STATES = {
    neu: ["", "Eingerichtet, die erste Abfrage läuft, sobald jemand den ARK-Plan offen hat."],
    ok: ["state-ok", "Verbunden."],
    timeout: ["state-bad", "Der Server antwortet nicht. Vermutlich stimmt der Port nicht, RCON ist aus oder der Server startet gerade."],
    refused: ["state-bad", "Unter diesem Port nimmt der Server keine Verbindung an. Vermutlich stimmt der Port nicht oder RCON ist aus."],
    auth: ["state-bad", "Das Passwort stimmt nicht. In ARK_RCON_PASSWORD gehört das Admin-Passwort aus GPORTAL."],
    closed: ["state-bad", "Der Server hat die Verbindung abgebrochen. Vermutlich ist es der falsche Port."],
  };

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  }

  async function request(method, query, body) {
    const res = await fetch(API + (query ? `?${new URLSearchParams(query)}` : ""), {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) {
      location.replace(`/admin/?next=${encodeURIComponent(location.pathname)}`);
      return new Promise(() => {}); // die Seite wechselt gleich
    }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new Error(data?.error || "Der Server antwortet gerade nicht.");
    return data;
  }

  async function run(action) {
    $("arkAdminMsg").textContent = "";
    try {
      state = await action();
    } catch (err) {
      $("arkAdminMsg").textContent = err instanceof TypeError ? "Keine Verbindung." : err.message;
    }
    if (state) render();
  }

  function select(label, value, options, onchange) {
    const node = el("select", { className: "input", ariaLabel: label, onchange: () => onchange(node.value) },
      ...options.map(([id, text]) => el("option", { value: id }, text)));
    node.value = value;
    return node;
  }

  function playerRow(p) {
    const out = Boolean(state.kicked[p.id]);
    const role = ROLES.find((r) => state.roles[r.id] === p.id);
    const holder = (r) => state.players.find((x) => x.id === state.roles[r.id]);
    const choose = select(`Rolle von ${p.name}`, role?.id ?? "", [
      ["", "Keine Rolle"],
      ...ROLES.map((r) => [r.id, holder(r) && holder(r).id !== p.id ? `${r.name} (jetzt ${holder(r).name})` : r.name]),
    ], (id) => run(() => (id ? request("PUT", { role: id }, { player: p.id }) : request("PUT", { role: role.id }, { player: null }))));
    choose.disabled = out;

    // Erst beim zweiten Klick passiert es
    const confirm = (key, text, question, action) => {
      const ask = asking === key;
      return el("button", {
        type: "button",
        className: "btn btn-ghost btn-sm" + (ask ? " is-asking" : ""),
        ariaLabel: `${p.name}: ${ask ? question : text}`,
        onclick: () => {
          asking = ask ? null : key;
          ask ? run(action) : render();
        },
      }, ask ? question : text);
    };
    const name = el("input", {
      className: "input", value: p.name, maxLength: 20, ariaLabel: `Name von ${p.name}`,
      onchange: () => run(() => request("PATCH", { member: p.id }, { name: name.value })),
    });
    const alias = el("input", {
      className: "input", value: aliases(p.id).join(", "), maxLength: 200, placeholder: "Alias im Spiel", ariaLabel: `Alias von ${p.name} im Spiel`,
      autocapitalize: "off", spellcheck: false,
      onchange: () => run(() => request("PUT", { alias: p.id }, { aliases: alias.value.split(",") })),
    });
    return el("li", { className: "ark-admin-member" },
      el("div", { className: "ark-admin-names" }, name, alias, out ? el("span", { className: "muted" }, "ist gerade nicht im Plan") : null),
      choose,
      out
        ? el("button", { type: "button", className: "btn btn-ghost btn-sm", onclick: () => run(() => request("PUT", { player: p.id }, { kicked: false })) }, "Wieder hereinlassen")
        : confirm(`kick:${p.id}`, "Rauswerfen", "Wirklich rauswerfen?", () => request("PUT", { player: p.id }, { kicked: true })),
      confirm(`delete:${p.id}`, "Löschen", "Wirklich löschen?", () => request("DELETE", { member: p.id })));
  }

  // Namen mit Komma passen nicht in das Feld, die stehen unten in der Liste
  const isAlias = (n) => n.player && n.player !== "none" && !n.name.includes(",");
  const aliases = (id) => state.server.names.filter((n) => n.player === id && isAlias(n)).map((n) => n.name);

  function nameRow(n) {
    return el("li", {},
      el("strong", {}, n.name, n.waiting ? el("span", { className: "muted" }, `${n.waiting} ${n.waiting === 1 ? "Ereignis wartet" : "Ereignisse warten"} auf die Zuordnung`) : null),
      select(`Wer ist ${n.name}?`, n.player ?? "", [["", "Noch unbekannt"], ...state.players.map((p) => [p.id, p.name]), ["none", "Ignorieren"]],
        (id) => run(() => request("PUT", { name: n.key }, { player: id || null }))));
  }

  function render() {
    const s = state.server;
    $("arkAdminLoading").hidden = true;
    $("arkAdmin").hidden = false;
    $("arkAdminPlayers").replaceChildren(...state.players.map(playerRow));

    $("arkAdminCodeState").className = state.code ? "state-ok" : "state-bad";
    $("arkAdminCodeState").textContent = state.code
      ? "Der Plan ist geschützt. Du selbst kommst auch ohne Code rein, solange du hier angemeldet bist."
      : "Kein Code gesetzt. Zurzeit kann jeder, der die Seite findet, alles ändern.";
    const codeInput = $("arkAdminCode").elements.code;
    if (document.activeElement !== codeInput) codeInput.value = state.code ?? "";
    $("arkAdminCodeOff").hidden = !state.code;
    $("arkAdminCodeOff").className = "btn btn-ghost" + (asking === "code" ? " is-asking" : "");
    $("arkAdminCodeOff").textContent = asking === "code" ? "Wirklich entfernen?" : "Code entfernen";

    const [cls, text] = s.configured
      ? STATES[s.status] ?? STATES.closed
      : ["state-bad", "Noch nicht eingerichtet. Bei Netlify fehlen ARK_RCON_HOST, ARK_RCON_PORT oder ARK_RCON_PASSWORD. Nach dem Eintragen muss die Seite einmal neu veröffentlicht werden."];
    const extra = s.configured && s.status === "ok"
      ? ` ${s.online} online. ${s.logReady ? "Das Spielprotokoll kommt an." : "Aus dem Spielprotokoll kam noch nichts. Bleibt das so, obwohl jemand beitritt oder stirbt, ist es am Server ausgeschaltet."}`
      : "";
    $("arkAdminState").className = cls;
    $("arkAdminState").textContent = text + extra;
    $("arkAdminTest").disabled = !s.configured;

    $("arkAdminLines").replaceChildren(...(s.lines.length
      ? s.lines.toReversed().map((l) => el("li", {},
        el("span", {}, l.text, el("span", { className: "muted" },
          `${new Date(l.at).toLocaleString("de-DE", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}, ${l.known ? "erkannt" : "übersprungen"}`))))
      : [el("li", {}, el("span", { className: "muted" }, "Noch keine."))]));

    const open = s.names.filter((n) => !isAlias(n));
    $("arkAdminNames").replaceChildren(...(open.length
      ? open.sort((a, b) => Boolean(a.player) - Boolean(b.player)).map(nameRow)
      : [el("li", {}, el("span", { className: "muted" }, "Gerade keine."))]));
  }

  $("arkAdminAdd").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { name } = e.target.elements;
    const before = state.players.length;
    await run(() => request("POST", { member: "" }, { name: name.value }));
    if (state.players.length > before) name.value = "";
    name.focus();
  });

  $("arkAdminCode").addEventListener("submit", (e) => {
    e.preventDefault();
    asking = null;
    document.activeElement.blur();
    const { code } = e.target.elements;
    run(() => request("PUT", { code: "" }, { code: code.value }));
  });
  $("arkAdminCodeOff").addEventListener("click", () => {
    const sure = asking === "code";
    asking = sure ? null : "code";
    sure ? run(() => request("PUT", { code: "" }, { code: null })) : render();
  });

  $("arkAdminTest").addEventListener("click", async () => {
    const reply = $("arkAdminReply");
    $("arkAdminTest").disabled = true;
    reply.hidden = false;
    reply.textContent = "Frage den Server …";
    try {
      const r = await request("POST");
      reply.textContent = r.ok ? `Verbindung steht. Antwort auf „ListPlayers“:\n${r.players || "(leer)"}` : (STATES[r.code] ?? STATES.closed)[1];
    } catch (err) {
      reply.textContent = err.message;
    }
    await run(() => request("GET"));
  });

  await run(() => request("GET"));
  if (!state) $("arkAdminLoading").hidden = true;
})();
