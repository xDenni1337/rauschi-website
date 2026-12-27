// Fragt den ARK-Server jede Minute, auch wenn niemand die Seite offen hat.
// Läuft bei Netlify nur in der veröffentlichten Fassung, nicht in Vorschauen.
import { collect } from "../lib/ark-server.mjs";

export default async () => {
  try {
    await collect();
  } catch (err) {
    console.error("Sammeln:", err);
  }
};

export const config = { schedule: "* * * * *" };
