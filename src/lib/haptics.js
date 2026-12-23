// Tiny haptics helper. No-op on devices without vibration support — which
// includes iOS Safari entirely (no web vibration API there), so vibration is
// never the only feedback channel; motion/sound carry the feel on iPhone.
// Semantic vocabulary (see docs/consumer-feel.md §4): call by meaning.
export const HAPTIC = {
  tap: 6,
  tick: 2,
  select: [12],
  success: [0, 25, 40, 50],
  stamp: [0, 30, 40, 60],
};

export function hapticsEnabled() {
  try {
    return localStorage.getItem("jejak:haptics") !== "off";
  } catch {
    return true;
  }
}

export function vibrate(pattern = 10) {
  try {
    if (!hapticsEnabled()) return;
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore — haptics are a nice-to-have
  }
}

// Detent feedback for sliders: fires a 2ms tick only when the value crosses a
// `step` boundary, never continuously. Returns true when it fired.
export function tickHaptic(prev, next, step = 10) {
  if (prev == null || next == null || !step) return false;
  if (Math.floor(prev / step) === Math.floor(next / step)) return false;
  vibrate(HAPTIC.tick);
  return true;
}

export function successHaptic() {
  vibrate(HAPTIC.success);
}

export function tapHaptic() {
  vibrate(HAPTIC.tap);
}

export function selectHaptic() {
  vibrate(HAPTIC.select);
}

// A short coin-clink using the Web Audio API. Created lazily on first user
// gesture so it respects autoplay policies. No-op if audio is unavailable.
let ctx = null;
export function coinClink() {
  try {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") ctx.resume();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(1320, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.2);
  } catch {
    // ignore
  }
}