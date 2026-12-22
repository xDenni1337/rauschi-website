// Animationen an oder aus. Ohne eigene Wahl gilt die Einstellung des Systems,
// mit dem Knopf auf der ARK-Seite kann man sie auf diesem Gerät übergehen.
const KEY = "ark_animationen";
const system = matchMedia("(prefers-reduced-motion: reduce)");
let choice = null;
try { choice = localStorage.getItem(KEY); } catch (e) {}

export const moving = () => (choice ? choice === "an" : !system.matches);

// ark.css richtet sich nach data-motion am html-Element
function apply() {
  document.documentElement.dataset.motion = moving() ? "an" : "aus";
}

export function setMoving(on) {
  choice = on ? "an" : "aus";
  try { localStorage.setItem(KEY, choice); } catch (e) {}
  apply();
}

system.addEventListener("change", apply);
apply();
