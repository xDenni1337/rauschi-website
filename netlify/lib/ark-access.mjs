// Gemeinsamer Zugangscode für /ark/. Der Admin legt ihn fest, ohne Code ist der Plan offen.
// Wer den Code kennt, bekommt ein Cookie mit einem zufälligen Schlüssel. Ein neuer Code bringt
// einen neuen Schlüssel mit, danach muss jedes Gerät den Code einmal neu eingeben.
import { randomBytes } from "node:crypto";
import { HttpError, load, update } from "./ark-store.mjs";
import { isAdmin, readCookie, safeEqual } from "./auth.mjs";

const COOKIE = "ark_zugang";
const MAX_AGE = 60 * 60 * 24 * 180; // 180 Tage
// Gegen Durchprobieren: so viele falsche Codes sind im Zeitraum erlaubt, für alle zusammen.
// Geräte, die schon drin sind, betrifft das nicht.
const MAX_FAILS = 30;
const FAIL_WINDOW_MS = 15 * 60 * 1000;

// Handys schreiben gern den ersten Buchstaben groß
const plain = (code) => code.trim().toLowerCase();

export async function mayEnter(req) {
  const { code, token } = (await load("zugang")).data;
  if (!code) return true;
  return safeEqual(readCookie(req, COOKIE) ?? "", token) || isAdmin(req);
}

// Prüft den eingegebenen Code und liefert das Cookie
export async function enter(input) {
  const { code, token, fails, failsFrom } = (await load("zugang")).data;
  if (!code) return null;
  const recent = Date.now() - failsFrom < FAIL_WINDOW_MS;
  if (recent && fails >= MAX_FAILS) throw new HttpError(429, "Zu viele falsche Versuche. Bitte in einer Viertelstunde nochmal probieren.");
  if (typeof input !== "string" || !safeEqual(plain(input), plain(code))) {
    await update((data) => (Date.now() - data.failsFrom < FAIL_WINDOW_MS
      ? { fails: data.fails + 1 }
      : { fails: 1, failsFrom: Date.now() }), "zugang");
    throw new HttpError(403, "Der Code stimmt nicht.");
  }
  return `${COOKIE}=${token}; Path=/api/ark; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Strict`;
}

export async function setCode(value) {
  if (value === null) return update(() => ({ code: null, token: null, fails: 0 }), "zugang");
  const code = typeof value === "string" ? value.trim() : "";
  if (code.length < 6 || code.length > 40) throw new HttpError(400, "Der Code braucht 6 bis 40 Zeichen.");
  return update((data) => (data.code === code ? {} : { code, token: randomBytes(32).toString("hex"), fails: 0 }), "zugang");
}
