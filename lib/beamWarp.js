// ───────── 빔 프로젝션 매핑 ─────────
// 폰의 빔 조정 화면이 각도·크기·네 모서리를 보내고, 빔 화면이 그 모습으로 맞춘다
// 값은 빔 화면 브라우저에 방 이름별로 남겨 두고, 다시 열어도 그대로 쓴다

export const WARP_KEY = (room) => `beam-warp:${room}`;

export const defaultWarp = () => ({
  x: 0,
  y: 0,
  scale: 1,
  rot: 0,
  bright: 1,
  corners: [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ],
});

const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function cleanWarp(raw) {
  const d = defaultWarp();
  if (!raw || typeof raw !== "object") return d;
  const corners = Array.isArray(raw.corners) && raw.corners.length === 4
    ? raw.corners.map((c, i) => ({
      x: clamp(num(c?.x, d.corners[i].x), -0.35, 1.35),
      y: clamp(num(c?.y, d.corners[i].y), -0.35, 1.35),
    }))
    : d.corners;
  return {
    x: clamp(num(raw.x, 0), -0.6, 0.6),
    y: clamp(num(raw.y, 0), -0.6, 0.6),
    scale: clamp(num(raw.scale, 1), 0.25, 2.4),
    rot: clamp(num(raw.rot, 0), -180, 180),
    bright: clamp(num(raw.bright, 1), 0.15, 1.6),
    corners,
  };
}

export function loadWarp(room) {
  try { return cleanWarp(JSON.parse(localStorage.getItem(WARP_KEY(room)) || "null")); }
  catch { return defaultWarp(); }
}

export function saveWarp(room, warp) {
  try { localStorage.setItem(WARP_KEY(room), JSON.stringify(cleanWarp(warp))); } catch { /* 저장 못 해도 화면은 맞춘다 */ }
}

export function warpMoved(a, b) {
  const x = cleanWarp(a), y = cleanWarp(b);
  return x.x !== y.x || x.y !== y.y || x.scale !== y.scale || x.rot !== y.rot || x.bright !== y.bright
    || x.corners.some((c, i) => c.x !== y.corners[i].x || c.y !== y.corners[i].y);
}

// 네 모서리를 옮긴 모습으로 맞추는 CSS matrix3d
export function pinMatrix(corners, w, h) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]];
  const dst = corners.map((c) => [c.x * w, c.y * h]);
  const H = homography(src, dst);
  if (!H) return "none";
  return `matrix3d(${H[0]},${H[3]},0,${H[6]},${H[1]},${H[4]},0,${H[7]},0,0,1,0,${H[2]},${H[5]},0,${H[8]})`;
}

export function applyWarp(pin, fit, warp, w, h) {
  const v = cleanWarp(warp);
  if (fit) fit.style.filter = v.bright === 1 ? "none" : `brightness(${v.bright})`;
  if (pin) pin.style.transform = pinMatrix(v.corners, w, h);
}

export function mapPoint(u, v, warp) {
  const [tl, tr, br, bl] = cleanWarp(warp).corners;
  const top = { x: tl.x + (tr.x - tl.x) * u, y: tl.y + (tr.y - tl.y) * u };
  const bot = { x: bl.x + (br.x - bl.x) * u, y: bl.y + (br.y - bl.y) * u };
  return { x: top.x + (bot.x - top.x) * v, y: top.y + (bot.y - top.y) * v };
}

function centroid(corners) {
  return {
    x: corners.reduce((s, c) => s + c.x, 0) / 4,
    y: corners.reduce((s, c) => s + c.y, 0) / 4,
  };
}

export function moveCorners(corners, dx, dy) {
  return corners.map((c) => ({ x: c.x + dx, y: c.y + dy }));
}

export function scaleCorners(corners, k) {
  const o = centroid(corners);
  return corners.map((c) => ({ x: o.x + (c.x - o.x) * k, y: o.y + (c.y - o.y) * k }));
}

export function rotateCorners(corners, deg, aspect = 1) {
  const o = centroid(corners);
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const ax = Math.max(0.2, aspect);
  return corners.map((p) => {
    const x = (p.x - o.x) * ax, y = p.y - o.y;
    return { x: o.x + (x * c - y * s) / ax, y: o.y + x * s + y * c };
  });
}

function adj(m) {
  return [
    m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
  ];
}
function mulmm(a, b) {
  const c = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    c[3 * i + j] = a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j];
  }
  return c;
}
function mulmv(m, v) {
  return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
}
function basis(x1, y1, x2, y2, x3, y3, x4, y4) {
  const m = [x1, x2, x3, y1, y2, y3, 1, 1, 1];
  const v = mulmv(adj(m), [x4, y4, 1]);
  return mulmm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]);
}
function homography(src, dst) {
  const s = basis(src[0][0], src[0][1], src[1][0], src[1][1], src[2][0], src[2][1], src[3][0], src[3][1]);
  const d = basis(dst[0][0], dst[0][1], dst[1][0], dst[1][1], dst[2][0], dst[2][1], dst[3][0], dst[3][1]);
  const H = mulmm(d, adj(s));
  if (!H[8]) return null;
  return H.map((n) => n / H[8]);
}
