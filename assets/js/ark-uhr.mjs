// Uhrzeit im Spiel. Jede Zeile im Stammesprotokoll nennt sie, dazwischen rechnet der Plan weiter.
// Ohne solche Zeilen hilft der Tageswechsel um Mitternacht oder das Stellen von Hand.
// Gemessen auf Dino LAN am 27.12.2026: tagsüber 22 Spielminuten je Minute, ab etwa 20:25 Uhr 58.
// Der Morgen ist noch nicht gemessen, 5:15 Uhr stammt aus
// https://steamcommunity.com/app/346110/discussions/0/523890528710132265
const DAWN = 5 * 60 + 15;
const DUSK = 20 * 60 + 25;
const DAY = 24 * 60;
// Spielminuten je echter Millisekunde. Gilt für NightTimeSpeedScale 2, alles andere 1 (GPORTAL, World)
const DAY_RATE = 22 / 60000;
const NIGHT_RATE = 58 / 60000;
// Danach ist die Rechnung zu ungenau
const VALID_MS = 3 * 60 * 60 * 1000;

const isNight = (minute) => minute < DAWN || minute >= DUSK;

// clock: { at: Zeitpunkt in ms, minute: Spielminute seit Mitternacht }. Ergebnis: Spielminute oder null
export function gameMinute(clock, now) {
  if (!clock || now < clock.at || now - clock.at > VALID_MS) return null;
  let minute = clock.minute;
  let left = now - clock.at;
  for (;;) {
    const rate = isNight(minute) ? NIGHT_RATE : DAY_RATE;
    const next = minute < DAWN ? DAWN : minute < DUSK ? DUSK : DAY;
    const needed = (next - minute) / rate;
    if (left < needed) return minute + left * rate;
    left -= needed;
    minute = next % DAY;
  }
}

export const showTime = (minute) =>
  `${Math.floor(minute / 60)}:${String(Math.floor(minute % 60)).padStart(2, "0")}`;
