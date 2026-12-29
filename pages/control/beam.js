import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import { cleanRoom, joinRoom, remoteConfigured } from "@/lib/remote";
import { cleanWarp, defaultWarp, mapPoint, moveCorners, rotateCorners, scaleCorners } from "@/lib/beamWarp";
import { BEAM_SPEEDS, cleanBeamSpeed, loadBeamSpeed, saveBeamSpeed } from "@/lib/beamClock";

// ───────── 폰 빔 조정: /control/beam?room=… ─────────
// 리모컨 하단의 ‘빔 조정’으로 들어온다. 각도·크기·네 모서리를 프로젝션에 맞춰 빔 화면으로 보낸다
const CORNER = ["왼쪽 위", "오른쪽 위", "오른쪽 아래", "왼쪽 아래"];

export default function BeamMap() {
  const [room, setRoom] = useState(undefined);
  useEffect(() => { setRoom(cleanRoom(new URLSearchParams(location.search).get("room"))); }, []);
  return (
    <>
      <Head>
        <title>Robot Arm · Beam Map</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#111318" />
        <link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
        {[400, 500].map((w) => (
          <link key={w} rel="preload" href={`/fonts/WantedSans-${w}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </Head>
      <main className="ctl ctl-map">
        {room === undefined ? null : !remoteConfigured() ? (
          <p className="ctl-note bad">Supabase 환경변수(NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_ANON_KEY)가 없습니다.</p>
        ) : room ? <Mapper room={room} /> : <p className="ctl-note">방 이름이 있는 리모컨에서 빔 조정을 열어 주세요.</p>}
      </main>
    </>
  );
}

function Mapper({ room }) {
  const [conn, setConn] = useState("connecting");
  const [beams, setBeams] = useState(0);
  const [warp, setWarp] = useState(defaultWarp);
  const [test, setTest] = useState(true);
  const [preview, setPreview] = useState(true);
  const [beamSpeed, setBeamSpeed] = useState(1);
  const beamSpeedRef = useRef(1);
  const [pick, setPick] = useState(0);
  const [aspect, setAspect] = useState(16 / 9);
  const link = useRef(null);
  const warpRef = useRef(warp);
  const mapRef = useRef({ test, preview });
  const sendT = useRef(0);
  const touched = useRef(false);
  warpRef.current = warp;
  mapRef.current = { test, preview };

  const sendMap = (next = mapRef.current) => link.current?.send("beam:map", { live: true, test: next.test, preview: next.preview });
  const sendWarp = (next) => {
    touched.current = true;
    warpRef.current = next;
    setWarp(next);
    clearTimeout(sendT.current);
    sendT.current = setTimeout(() => link.current?.send("beam:warp", next), 40);
  };

  useEffect(() => {
    const v = loadBeamSpeed(room);
    beamSpeedRef.current = v;
    setBeamSpeed(v);
  }, [room]);

  useEffect(() => {
    let alive = true;
    joinRoom(room, "control", {
      onStatus: setConn,
      onPeers: (p) => { setBeams(p.beam); if (p.beam) { link.current?.send("beam:ask"); sendMap(); link.current?.send("beam:speed", { v: beamSpeedRef.current }); } },
      onMessage: (e, d) => {
        if (e === "beam:warp" && d) {
          if (Number(d.aspect) > 0) setAspect(Number(d.aspect));
          if (!touched.current) setWarp(cleanWarp(d));
        }
        if (e === "beam:speed" && d) {
          const v = cleanBeamSpeed(d.v);
          beamSpeedRef.current = v;
          setBeamSpeed(v);
          saveBeamSpeed(room, v);
        }
      },
    }).then((l) => {
      if (!alive) { l.close(); return; }
      link.current = l;
      l.send("beam:ask");
      l.send("beam:map", { live: true, test: true, preview: true });
      l.send("beam:speed", { v: beamSpeedRef.current });
    });
    return () => {
      alive = false;
      clearTimeout(sendT.current);
      const l = link.current;
      link.current = null;
      if (!l) return;
      // 채널을 바로 닫으면 마지막 신호가 빠질 수 있어, 조정 종료를 보낸 뒤 닫는다
      Promise.resolve(l.send("beam:warp", warpRef.current))
        .then(() => l.send("beam:map", { live: false, test: false, preview: false }))
        .finally(() => setTimeout(() => l.close(), 120));
    };
  }, [room]);

  useEffect(() => { sendMap({ test, preview }); }, [test, preview]);

  const setField = (key, v) => {
    const cur = warpRef.current;
    let corners = cur.corners;
    if (key === "rot") corners = rotateCorners(corners, v - cur.rot, aspect);
    if (key === "scale" && cur.scale) corners = scaleCorners(corners, v / cur.scale);
    if (key === "x") corners = moveCorners(corners, v - cur.x, 0);
    if (key === "y") corners = moveCorners(corners, 0, v - cur.y);
    sendWarp(cleanWarp({ ...cur, [key]: v, corners }));
  };
  const setCorner = (i, x, y) => {
    const corners = warpRef.current.corners.map((c, n) => (n === i ? { x, y } : c));
    sendWarp(cleanWarp({ ...warpRef.current, corners }));
  };
  const reset = () => sendWarp(defaultWarp());

  const online = conn === "live" && beams > 0;

  return (
    <>
      <header className="ctl-head">
        <a className="ctl-back" href={`/control?room=${room}`}>리모컨</a>
        <span className={online ? "ctl-dot on" : conn === "error" ? "ctl-dot bad" : "ctl-dot"} />
        <span>{conn === "error" ? "연결 실패" : conn !== "live" ? "연결 중…" : beams ? "빔 연결됨" : "빔 기다리는 중"}</span>
        <span className="ctl-room">방 {room}</span>
      </header>

      <p className="ctl-lead map-lead">빔 화면의 네 모서리를 끌어 벽이나 보드에 맞춥니다. 회전·크기·밝기도 여기서 바꿉니다.</p>

      <MapPad warp={warp} pick={pick} onPick={setPick} onCorner={setCorner} onRotate={(deg) => setField("rot", deg)} />

      <button type="button" className="map-reset-btn" onClick={reset}>원상복귀</button>

      <section className="ctl-card map-rot">
        <div className="ctl-opt">
          <span className="ctl-k">회전</span>
          <button type="button" onClick={() => setField("rot", warpRef.current.rot - 5)} aria-label="왼쪽으로 회전">↺</button>
          <button type="button" onClick={() => setField("rot", warpRef.current.rot + 5)} aria-label="오른쪽으로 회전">↻</button>
          <span className="ctl-vol">{warp.rot.toFixed(1)}°</span>
        </div>
        <Slider label="회전" min={-180} max={180} step={0.5} value={warp.rot} unit="°" onChange={(v) => setField("rot", v)} />
      </section>

      <section className="ctl-card">
        <div className="ctl-seg map-corners" role="group" aria-label="맞출 모서리">
          {CORNER.map((name, i) => (
            <button type="button" key={name} aria-pressed={pick === i} onClick={() => setPick(i)}>{name}</button>
          ))}
        </div>
        <Nudge onNudge={(dx, dy) => {
          const c = warpRef.current.corners[pick];
          setCorner(pick, c.x + dx, c.y + dy);
        }} />
      </section>

      <section className="ctl-card map-sliders">
        <Slider label="크기" min={0.4} max={1.8} step={0.01} value={warp.scale} unit="×" onChange={(v) => setField("scale", v)} />
        <Slider label="가로" min={-0.4} max={0.4} step={0.005} value={warp.x} onChange={(v) => setField("x", v)} />
        <Slider label="세로" min={-0.4} max={0.4} step={0.005} value={warp.y} onChange={(v) => setField("y", v)} />
        <Slider label="밝기" min={0.3} max={1.4} step={0.01} value={warp.bright} onChange={(v) => setField("bright", v)} />
      </section>

      <section className="ctl-card">
        <div className="ctl-opt">
          <span className="ctl-k ctl-k-wide">빔 속도</span>
          <div className="ctl-seg" role="group" aria-label="빔 속도">
            {BEAM_SPEEDS.map((v) => (
              <button
                type="button"
                key={v}
                aria-pressed={beamSpeed === v}
                onClick={() => {
                  const next = cleanBeamSpeed(v);
                  beamSpeedRef.current = next;
                  setBeamSpeed(next);
                  saveBeamSpeed(room, next);
                  link.current?.send("beam:speed", { v: next });
                }}
              >{v}×</button>
            ))}
          </div>
        </div>
        <div className="ctl-opt">
          <span className="ctl-k">테스트 격자</span>
          <button type="button" className={test ? "ctl-sw on" : "ctl-sw"} aria-pressed={test} onClick={() => setTest((v) => !v)}>{test ? "켜짐" : "꺼짐"}</button>
        </div>
        <div className="ctl-opt">
          <span className="ctl-k">블롭 미리보기</span>
          <button type="button" className={preview ? "ctl-sw on" : "ctl-sw"} aria-pressed={preview} onClick={() => setPreview((v) => !v)}>{preview ? "켜짐" : "꺼짐"}</button>
        </div>
        <p className="ctl-k map-reset">맞춘 값은 빔 화면에 남습니다</p>
      </section>
    </>
  );
}

function Slider({ label, min, max, step, value, unit = "", onChange }) {
  return (
    <label className="ctl-opt map-slide">
      <span className="ctl-k">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="ctl-vol">{unit === "°" ? `${value.toFixed(1)}°` : unit === "×" ? `${value.toFixed(2)}×` : value.toFixed(2)}</span>
    </label>
  );
}

function Nudge({ onNudge }) {
  const step = 0.01;
  return (
    <div className="map-nudge">
      <button type="button" onClick={() => onNudge(0, -step)} aria-label="모서리를 위로">↑</button>
      <div>
        <button type="button" onClick={() => onNudge(-step, 0)} aria-label="모서리를 왼쪽으로">←</button>
        <button type="button" onClick={() => onNudge(step, 0)} aria-label="모서리를 오른쪽으로">→</button>
      </div>
      <button type="button" onClick={() => onNudge(0, step)} aria-label="모서리를 아래로">↓</button>
    </div>
  );
}

const PAD = 0.2;
const toPad = (x, y) => ({ x: PAD + x * (1 - 2 * PAD), y: PAD + y * (1 - 2 * PAD) });
const fromPad = (x, y) => ({ x: (x - PAD) / (1 - 2 * PAD), y: (y - PAD) / (1 - 2 * PAD) });

function MapPad({ warp, pick, onPick, onCorner, onRotate }) {
  const ref = useRef(null);
  const drag = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(canvas.clientWidth * d)), h = Math.max(1, Math.round(canvas.clientHeight * d));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const g = canvas.getContext("2d");
      g.clearRect(0, 0, w, h);
      g.fillStyle = "#0b0c10";
      g.fillRect(0, 0, w, h);
      const screen = (x, y) => { const p = toPad(x, y); return [p.x * w, p.y * h]; };
      const pt = (u, v) => { const p = mapPoint(u, v, warp); return screen(p.x, p.y); };
      g.strokeStyle = "rgba(196,176,255,.35)";
      g.lineWidth = d;
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        g.beginPath();
        for (let k = 0; k <= 24; k++) { const [x, y] = pt(t, k / 24); k ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
        g.beginPath();
        for (let k = 0; k <= 24; k++) { const [x, y] = pt(k / 24, t); k ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
      }
      g.strokeStyle = "rgba(232,220,255,.95)";
      g.lineWidth = d * 1.6;
      g.beginPath();
      warp.corners.forEach((c, i) => { const [x, y] = screen(c.x, c.y); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.closePath();
      g.stroke();
      warp.corners.forEach((c, i) => {
        const [x, y] = screen(c.x, c.y);
        g.beginPath();
        g.fillStyle = i === pick ? "#d7c6ff" : "#8f7ad6";
        g.arc(x, y, (i === pick ? 11 : 8) * d / 1.2, 0, Math.PI * 2);
        g.fill();
      });
      const mid = toPad((warp.corners[0].x + warp.corners[1].x) / 2, (warp.corners[0].y + warp.corners[1].y) / 2);
      const cx = warp.corners.reduce((s, c) => s + c.x, 0) / 4;
      const cy = warp.corners.reduce((s, c) => s + c.y, 0) / 4;
      const center = toPad(cx, cy);
      const hx = (mid.x + (mid.x - center.x) * 0.42) * w, hy = (mid.y + (mid.y - center.y) * 0.42) * h;
      g.strokeStyle = "rgba(244,238,255,.9)";
      g.lineWidth = d * 1.4;
      g.beginPath(); g.moveTo(mid.x * w, mid.y * h); g.lineTo(hx, hy); g.stroke();
      g.beginPath();
      g.fillStyle = "#f4eeff";
      g.arc(hx, hy, 11 * d / 1.2, 0, Math.PI * 2);
      g.fill();
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [warp, pick]);

  const at = (e) => {
    const r = ref.current.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const nearest = (p) => {
    let best = 0, dist = 1e9;
    warp.corners.forEach((c, i) => {
      const s = toPad(c.x, c.y);
      const d = (s.x - p.x) ** 2 + (s.y - p.y) ** 2;
      if (d < dist) { dist = d; best = i; }
    });
    return best;
  };

  return (
    <div className="map-pad">
      <canvas
        ref={ref}
        onPointerDown={(e) => {
          const p = at(e);
          const r = ref.current.getBoundingClientRect();
          const mid = toPad((warp.corners[0].x + warp.corners[1].x) / 2, (warp.corners[0].y + warp.corners[1].y) / 2);
          const cx = warp.corners.reduce((s, c) => s + c.x, 0) / 4;
          const cy = warp.corners.reduce((s, c) => s + c.y, 0) / 4;
          const center = toPad(cx, cy);
          const handle = { x: mid.x + (mid.x - center.x) * 0.42, y: mid.y + (mid.y - center.y) * 0.42 };
          const hd = (handle.x - p.x) ** 2 + (handle.y - p.y) ** 2;
          e.currentTarget.setPointerCapture(e.pointerId);
          if (hd < 0.008) {
            drag.current = { rot: true, start: Math.atan2((p.y - center.y) * r.height, (p.x - center.x) * r.width), base: warp.rot };
            return;
          }
          const i = nearest(p);
          const u = fromPad(p.x, p.y);
          drag.current = i;
          onPick(i);
          onCorner(i, u.x, u.y);
        }}
        onPointerMove={(e) => {
          if (drag.current == null) return;
          const p = at(e);
          if (drag.current.rot) {
            const r = ref.current.getBoundingClientRect();
            const cx = warp.corners.reduce((s, c) => s + c.x, 0) / 4;
            const cy = warp.corners.reduce((s, c) => s + c.y, 0) / 4;
            const center = toPad(cx, cy);
            const now = Math.atan2((p.y - center.y) * r.height, (p.x - center.x) * r.width);
            onRotate(drag.current.base + ((now - drag.current.start) * 180) / Math.PI);
            return;
          }
          const u = fromPad(p.x, p.y);
          onCorner(drag.current, u.x, u.y);
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      />
    </div>
  );
}
