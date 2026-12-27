// Lesezugang für Claude, von Denni am 27.12.2026 erlaubt: liefert nur das gesammelte Protokoll, ändert nichts.
//   GET /api/ark-protokoll mit "Authorization: Bearer <Schlüssel>"
// Hier steht nur der Hash. Der Schlüssel ist zufällig (256 Bit) und lässt sich daraus nicht berechnen.
// Zum Abschalten reicht es, diese Datei zu löschen.
import { createHash } from "node:crypto";
import { failure } from "../lib/ark-store.mjs";
import { protocol } from "../lib/ark-verlauf.mjs";
import { json, safeEqual } from "../lib/auth.mjs";

const KEY_HASH = "04599db0ea4091a6e1930a6cd856eeb33c9d38b822805b283d8121a779822078";

export default async (req) => {
  const key = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!safeEqual(createHash("sha256").update(key).digest("hex"), KEY_HASH)) return json(401, { error: "Kein Zugang." });
  if (req.method !== "GET") return json(405, { error: "Methode nicht erlaubt" });
  try {
    return await protocol();
  } catch (err) {
    return failure(err);
  }
};

export const config = { path: "/api/ark-protokoll" };
