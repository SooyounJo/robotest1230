// ───────── 빔 화면 스타일: 리모컨에서 고른다. 1은 원형 블롭, 2는 포스트잇 스캔·망점 ─────────
export const BEAM_STYLES = [
  { id: "1", label: "스타일 1" },
  { id: "2", label: "스타일 2" },
];

const KEY = (room) => `beam-style:${room}`;

export function cleanBeamStyle(v) {
  return v === "2" ? "2" : "1";
}

export function loadBeamStyle(room) {
  try { return cleanBeamStyle(localStorage.getItem(KEY(room))); } catch { return "1"; }
}

export function saveBeamStyle(room, v) {
  try { localStorage.setItem(KEY(room), cleanBeamStyle(v)); } catch {}
}
