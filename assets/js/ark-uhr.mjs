// Uhrzeit im Spiel. Der Server verrät nur den Tag, deshalb merkt sich der Plan einen bekannten
// Zeitpunkt (Tageswechsel um Mitternacht oder von Hand gestellt) und rechnet von dort weiter.
// Gemessen auf The Island: 5:15 bis 21:45 dauert 35 Minuten, die Nacht 15,5 Minuten.
// Quelle: https://steamcommunity.com/app/346110/discussions/0/523890528710132265
const DAWN = 5 * 60 + 15;
const DUSK = 21 * 60 + 45;
const DAY = 24 * 60;
// Einstellungen auf Dino LAN (GPORTAL, Extended Settings, World)
const DAY_CYCLE_SPEED = 1;
const DAY_SPEED = 1;
const NIGHT_SPEED = 2;
// Spielminuten je echter Millisekunde
const DAY_RATE = ((DUSK - DAWN) / (35 * 60000)) * DAY_SPEED * DAY_CYCLE_SPEED;
const NIGHT_RATE = ((DAY - DUSK + DAWN) / (15.5 * 60000)) * NIGHT_SPEED * DAY_CYCLE_SPEED;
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
