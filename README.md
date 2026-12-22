# denni-rauschenberg.de

Eleventy-Seite (`src/` nach `_site/`) mit Netlify Functions in `netlify/functions`. Ein Merge auf `main` geht nach etwa einer Minute live.

```
npm install
npm run build
```

## Umgebungsvariablen bei Netlify

Werte stehen nur bei Netlify, nie im Repo. Änderungen gelten erst nach einer neuen Veröffentlichung.

| Variable | Wofür |
|---|---|
| `ADMIN_PASSWORD` | Anmeldung unter `/admin/` |
| `ANTHROPIC_API_KEY` | optional, liest Screenshots im Lauf-Dashboard aus |
| `ARK_RCON_HOST` | Adresse des ARK-Servers |
| `ARK_RCON_PORT` | RCON-Port des ARK-Servers (nicht der Spielport) |
| `ARK_RCON_PASSWORD` | Admin-Passwort des ARK-Servers |

Fehlt eine der drei `ARK_RCON_*`-Variablen, läuft der ARK-Plan ohne Verbindung zum Spielserver. Den Zustand zeigt `/admin/ark/`.

## Veröffentlichen kostet Credits

Jeder Merge nach `main` veröffentlicht die Seite und kostet bei Netlify 15 Credits. Änderungen deshalb bündeln und vorher in der Vorschau des Pull Requests prüfen, die ist kostenlos. `ignore.sh` überspringt die zweite Netlify-Seite `zippy-cannoli-85cc79`, die nicht an der Domain hängt.
