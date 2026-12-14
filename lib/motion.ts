// Motion on or off. Off when the visitor asked their system for reduced
// motion, or turned it off with the toggle in the monitor panel. The toggle
// is kept in localStorage and mirrored to <html data-motion="off">, which
// the CSS animations check together with the reduced-motion media query.

const KEY = "motion";
const REDUCED = "(prefers-reduced-motion: reduce)";

type Listener = () => void;
const listeners = new Set<Listener>();

function readSaved(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

let toggleOn: boolean | null = null;

function toggleState(): boolean {
  if (toggleOn === null) {
    toggleOn = readSaved();
    applyAttribute();
  }
  return toggleOn;
}

function applyAttribute() {
  if (toggleOn) delete document.documentElement.dataset.motion;
  else document.documentElement.dataset.motion = "off";
}

// The toggle's own setting, regardless of the system preference.
export function getMotionToggle(): boolean {
  return toggleState();
}

export function setMotionToggle(on: boolean) {
  toggleOn = on;
  applyAttribute();
  try {
    if (on) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, "off");
  } catch {
    // Private mode or blocked storage: the setting lasts for this visit.
  }
  listeners.forEach((l) => l());
}

export function subscribeMotion(listener: Listener): () => void {
  listeners.add(listener);
  const media = window.matchMedia(REDUCED);
  media.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", listener);
  };
}

export function systemReducedMotion(): boolean {
  return window.matchMedia(REDUCED).matches;
}

// Whether to animate right now.
export function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  return toggleState() && !systemReducedMotion();
}
