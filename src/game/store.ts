import { applyOffline, createGame, step } from "./sim";
import type { GameState } from "./types";

const KEY = "droid-tycoon";
let state: GameState = createGame(1);
const listeners = new Set<() => void>();

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getGame() {
  return state;
}

export function commit(next: GameState) {
  state = next;
  listeners.forEach((fn) => fn());
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}

export function bootGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const loaded = JSON.parse(raw);
      if (loaded?.version === 3) {
        if (!loaded.builds) loaded.builds = [];
        if (!loaded.jobs) loaded.jobs = [];
        if (!loaded.goals) loaded.goals = [];
        if (!loaded.daily) loaded.daily = { day: "", done: false, streak: 0 };
        if (!loaded.event) loaded.event = null;
        if (loaded.combo === undefined) loaded.combo = 0;
        const away = Math.max(0, (Date.now() - (loaded.lastWall || Date.now())) / 1000);
        state = applyOffline(loaded, away);
      }
    }
  } catch {}
  listeners.forEach((fn) => fn());
}

export function startLoop() {
  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    try { commit(step(state, dt)); } catch (e) { console.error(e); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => {};
}
