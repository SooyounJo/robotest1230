// ───────── 빔 시계: TV 장면은 그대로 두고, 빔만 따로 빠르게·느리게 흐른다 ─────────
export const BEAM_SPEEDS = [0.5, 1, 1.5, 2];

const KEY = (room) => `beam-speed:${room}`;

export function cleanBeamSpeed(v) {
  const n = Number(v);
  return BEAM_SPEEDS.includes(n) ? n : 1;
}

export function loadBeamSpeed(room) {
  try { return cleanBeamSpeed(localStorage.getItem(KEY(room))); } catch { return 1; }
}

export function saveBeamSpeed(room, v) {
  try { localStorage.setItem(KEY(room), String(cleanBeamSpeed(v))); } catch {}
}

export function createBeamClock(speed = 1) {
  let age = 0, label = null, step = null, tvAge = 0, mark = 0, rate = cleanBeamSpeed(speed);
  return {
    setSpeed(v) { rate = cleanBeamSpeed(v); },
    getSpeed() { return rate; },
    read(st, recv, live, screens) {
      if (!st || !live || !screens) { label = null; step = null; mark = 0; return null; }
      const now = performance.now();
      if (now - recv > 10000) return null;
      const restarted = st.label !== label || st.i !== step || st.age + 200 < tvAge;
      if (restarted) {
        label = st.label;
        step = st.i;
        age = st.age;
      } else if (!st.paused && mark) {
        age += (now - mark) * rate;
      }
      tvAge = st.age;
      mark = now;
      return { label: st.label, age };
    },
  };
}
