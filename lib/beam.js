import { BEAM } from "@/data/beam";
import { VERT } from "@/lib/robotShader";
import { BEAM_FRAG } from "@/lib/beamShader";

// ───────── 빔 화면 그리기 ─────────
// 검은 바탕 위에 단순한 연보라 블롭. 문구는 페이지가 블롭 위에 올린다
// 모습은 (단계, 그 단계의 경과 시간)만으로 정해져서 메인 화면을 멈추거나 속도를 바꾸면 그대로 따라간다

const FADE_IN = 700, FADE_OUT = 2600;
const SETTLE = 420;
const TEXT_IN = 360, TEXT_HOLD = 1000, TEXT_OUT = 520;
const TEXT_FOR = TEXT_IN + TEXT_HOLD + TEXT_OUT;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };

// 지금 켜져 있는 빔: { mode, t(켜진 뒤 ms), alpha, settle } 또는 null
// for가 있으면 그 시간까지 켜 두고, 그다음 FADE_OUT 동안 천천히 끈다
export function beamAt(label, age) {
  const b = BEAM[label];
  if (!b) return null;
  const t = age - b.at;
  if (t < 0) return null;
  if (b.for && t > b.for + FADE_OUT) return null;
  const settle = b.for && t > b.for ? ease((t - b.for) / FADE_OUT) : 0;
  const alpha = ease(t / FADE_IN) * (1 - settle);
  return { mode: b.mode, t, alpha, settle, done: b.done || "" };
}

function textAlpha(t) {
  if (t < 0 || t >= TEXT_FOR) return 0;
  if (t < TEXT_IN) return ease(t / TEXT_IN);
  if (t < TEXT_IN + TEXT_HOLD) return 1;
  return 1 - ease((t - TEXT_IN - TEXT_HOLD) / TEXT_OUT);
}

export function mountBeam(canvas, getScene, getLook, doneEl) {
  const gl = canvas.getContext("webgl", { antialias: false });
  if (!gl) { console.error("WebGL을 쓸 수 없습니다."); return () => {}; }
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, BEAM_FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pl = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(pl);
  gl.vertexAttribPointer(pl, 2, gl.FLOAT, false, 0, 0);
  const loc = {};
  for (const n of ["uRes", "uTime", "uPhase", "uRing", "uPulse", "uBlob", "uBlob2", "uSoft", "uWarm", "uAlpha", "uIcon", "uIcon2"]) loc[n] = gl.getUniformLocation(prog, n);

  let raf = 0, last = null, outAt = 0, lastMode = "", blank = false;
  let doneHold = null;
  const paintDone = (text, alpha) => {
    if (!doneEl) return;
    doneEl.textContent = text || "";
    doneEl.style.opacity = String(alpha);
  };
  const resize = () => {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * d)), h = Math.max(1, Math.round(canvas.clientHeight * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); blank = false; }
  };

  const draw = (b, alpha, settle = 0) => {
    const W = canvas.width, H = canvas.height, u = Math.min(W, H);
    const { mode, t } = b;
    const s = t / 1000;
    const hold = 1 - ease(settle / Math.max(SETTLE / FADE_OUT, 0.001));
    let x = W / 2, y = H / 2, r = u * 0.36, ring = 1, warm = 0, rot = 0, dots = 1, wobble = 0;
    let pulse = (t / 1800) % 1, split = 0, x2 = 0, y2 = 0, soft = 0.55 + settle * 0.9;
    if (mode === "think") {
      const k = 0.5 - 0.5 * Math.cos(pulse * Math.PI * 2);
      ring = 0.97 + 0.03 * k;
      r *= 0.992 + 0.008 * k;
    } else if (mode === "doubt") {
      rot = (8 * Math.PI / 180) * ease((t - 300) / 1100);
      wobble = 0.45;
      pulse = (t / 5900) % 1;
    } else if (mode === "ponder") {
      x += Math.sin(s * 1.1) * u * 0.02 * hold;
      y += Math.sin(s * 0.77) * u * 0.012 * hold;
      wobble = 1.1 * hold + 0.35;
      pulse = (t / 2500) % 1;
      rot = Math.sin(s * 1.1) * 0.04 * hold;
    }
    dots = 0;
    if (settle > 0) ring *= 1 - settle * 0.2;
    const grow = 0.88 + 0.12 * ease(t / 800);
    r *= grow;
    const blob = (bx, by, br) => [bx / W, (by - br) / H, br / W];
    gl.uniform2f(loc.uRes, W, H);
    gl.uniform1f(loc.uTime, s);
    gl.uniform1f(loc.uPhase, s * 0.7);
    gl.uniform4f(loc.uRing, (r / H) * 0.42, ring, 0, 0);
    gl.uniform4f(loc.uPulse, pulse, 0.4, 0, 0);
    gl.uniform4f(loc.uBlob, ...blob(x, y, r), wobble);
    gl.uniform4f(loc.uBlob2, ...blob(x2, y2, r * 0.7), split);
    gl.uniform1f(loc.uSoft, soft);
    gl.uniform1f(loc.uWarm, warm);
    gl.uniform1f(loc.uAlpha, alpha);
    gl.uniform4f(loc.uIcon, x, y, r * (25.5 / 329.5), r * (87 / 329.5));
    gl.uniform4f(loc.uIcon2, rot, dots, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    blank = false;
  };

  const frame = (now) => {
    resize();
    const s = getScene();
    const look = getLook?.() || {};
    let b = s ? beamAt(s.label, s.age) : null;
    if (!b && look.preview) b = { mode: "think", t: 1800, alpha: 1, settle: 0, done: "" };
    let drawn = false;
    if (b && b.alpha > 0.001) {
      last = b; outAt = 0; doneHold = null;
      draw(b, b.alpha, b.settle || 0); drawn = true;
      paintDone("", 0);
    } else if (last && !(s && BEAM[s.label]?.for && b == null)) {
      if (!outAt) outAt = now;
      const settle = ease((now - outAt) / FADE_OUT);
      const a = last.alpha * (1 - settle);
      if (a > 0) { draw(last, a, settle); drawn = true; paintDone("", 0); }
      else {
        doneHold = { text: last.done || BEAM[s?.label]?.done || "Decided", at: now };
        last = null;
      }
    } else if (b == null) last = null;
    if (!drawn && !blank) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); blank = true; }

    let shown = false;
    if (!look.preview && s && BEAM[s.label]?.for) {
      const spec = BEAM[s.label];
      const a = textAlpha(s.age - (spec.at + spec.for + FADE_OUT));
      if (a > 0) { paintDone(spec.done || "Decided", a); shown = true; }
    }
    if (!shown && doneHold && !look.preview) {
      const elapsed = now - doneHold.at;
      const a = textAlpha(elapsed);
      if (elapsed < TEXT_FOR) {
        if (a > 0) { paintDone(doneHold.text, a); shown = true; }
      } else doneHold = null;
    }
    if (!shown) paintDone("", 0);

    const mode = b && b.alpha > 0.001 ? b.mode : (last ? "settle" : (shown ? "done" : ""));
    if (mode !== lastMode) { lastMode = mode; canvas.dataset.beam = mode; }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); gl.deleteProgram(prog); };
}
