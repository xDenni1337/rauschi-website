#!/bin/bash
# Netlify fragt vor jedem Build: Code 0 überspringt ihn, Code 1 baut.
# Zwei Netlify-Seiten hängen an diesem Repo, und jede Veröffentlichung kostet Credits.
# Die Domain läuft auf illustrious-axolotl-111027, die andere Seite wird deshalb nicht mehr veröffentlicht.
# Vorschauen kosten nichts und laufen weiter.
if [ "$CONTEXT" = "production" ] && [ "$SITE_NAME" = "zippy-cannoli-85cc79" ]; then
  exit 0
fi
exit 1
