import Head from "next/head";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { cleanRoom, joinRoom, remoteConfigured } from "@/lib/remote";
import { BEAM } from "@/data/beam";
import { beamAt, mountBeam } from "@/lib/beam";
import { loadPlace, mountLook } from "@/lib/beamLooks";
import { beamTextAt, beamTextHoldAlpha } from "@/lib/beamText";
import { applyWarp, cleanWarp, defaultWarp, loadWarp, saveWarp } from "@/lib/beamWarp";
import { cleanBeamSpeed, createBeamClock, loadBeamSpeed, saveBeamSpeed } from "@/lib/beamClock";
import { createBeamPreview, isBeamPreview } from "@/lib/beamPreview";
import { cleanBeamStyle, loadBeamStyle, saveBeamStyle } from "@/lib/beamStyle";

const GradientText = dynamic(() => import("@/components/GradientText"), { ssr: false });
const BEAM_COLORS = ["#5227FF", "#FF9FFC", "#B497CF"];

// ───────── 빔 프로젝터 화면: /beam?room=… ─────────
// 메인 화면(/?room=…)이 보내는 state 신호를 같은 방에서 받아 함께 바뀐다. 연결은 lib/remote.js (Supabase Realtime)
// 켜지는 단계와 시간은 data/beam.js. 화면을 한 번 누르거나 F 키를 누르면 전체 화면이 된다
// 폰의 빔 조정(/control/beam?room=…)이 보낸 각도·모서리를 이 화면에 적용한다
export default function Beam() {
  const pinRef = useRef(null);
  const fitRef = useRef(null);
  const ref = useRef(null);
  const gridRef = useRef(null);
  const lookRef = useRef(null);
  const lookTextRef = useRef(null);
  const wordRef = useRef(null);
  const lineRef = useRef({ text: "", hop: false });
  const [line, setLine] = useState({ text: "", hop: false });
  const [lookOn, setLookOn] = useState(false);
  const styleNow = useRef("1");

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const room = cleanRoom(q.get("room"));
    const demo = isBeamPreview();
    const demoScene = demo ? createBeamPreview() : null;
    let beamStyle = demo ? cleanBeamStyle(q.get("style")) : (room ? loadBeamStyle(room) : "1");
    styleNow.current = beamStyle;
    setLookOn(beamStyle === "2");
    let link = null, alive = true, st = null, recv = 0, screens = 0, live = false;
    if (ref.current) ref.current.dataset.style = beamStyle;
    let warp = room ? loadWarp(room) : defaultWarp();
    let map = { live: false, test: true, preview: true };
    let prevLabel = null, hold = null, textRaf = 0;
    const clock = createBeamClock(room ? loadBeamSpeed(room) : 1);
    const applySpeed = (v) => {
      clock.setSpeed(v);
      if (room) saveBeamSpeed(room, clock.getSpeed());
      document.documentElement.style.setProperty("--beam-speed", String(clock.getSpeed()));
    };
    applySpeed(clock.getSpeed());

    const paint = () => {
      const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
      applyWarp(pinRef.current, fitRef.current, warp, w, h);
      drawGrid(gridRef.current, map.live && map.test);
      if (ref.current) ref.current.dataset.map = map.live ? "1" : "";
    };
    paint();
    addEventListener("resize", paint);

    const tell = () => {
      link?.send("beam:warp", { ...warp, aspect: innerWidth / Math.max(1, innerHeight) });
      link?.send("beam:map", map);
      link?.send("beam:speed", { v: clock.getSpeed() });
    };

    if (!demo && room && remoteConfigured()) {
      joinRoom(room, "beam", {
        onStatus: (s) => { live = s === "live"; if (live) { link?.send("hello"); tell(); } },
        onPeers: (p) => {
          screens = p.screen;
          if (screens) link?.send("hello"); else st = null;
          if (p.control) tell();
          else if (map.live) { map = { live: false, test: false, preview: false }; paint(); }
        },
        onMessage: (e, d) => {
          if (e === "state" && d) { st = d; recv = performance.now(); }
          if (e === "beam:ask") tell();
          if (e === "beam:warp" && d) { warp = cleanWarp(d); if (room) saveWarp(room, warp); paint(); }
          if (e === "beam:map" && d) {
            map = { live: !!d.live, test: d.test !== false, preview: d.preview !== false };
            paint();
          }
          if (e === "beam:speed" && d) applySpeed(cleanBeamSpeed(d.v));
          if (e === "beam:style" && d) {
            beamStyle = cleanBeamStyle(d.style);
            styleNow.current = beamStyle;
            setLookOn(beamStyle === "2");
            if (room) saveBeamStyle(room, beamStyle);
            if (ref.current) ref.current.dataset.style = beamStyle;
          }
        },
      }).then((l) => { if (alive) { link = l; if (live) { l.send("hello"); tell(); } } else l.close(); }, (err) => console.error(err));
    } else if (!demo) {
      console.warn(room ? "Supabase 환경변수가 없습니다." : "/beam?room=방이름 으로 열어 주세요.");
    }

    // 마지막으로 받은 상태에서 흐른 만큼 이어 잰다. 신호가 오래 끊기면 끈다
    const scene = () => (demo ? demoScene() : clock.read(st, recv, live, screens));
    const stop = mountBeam(ref.current, scene, () => ({ preview: map.live && map.preview }));
    const place = { ...loadPlace(room, "read"), sat: 0.58 };
    const lookView = () => {
      if (styleNow.current !== "2") return null;
      if (map.live && map.preview) return { t: 2600 + performance.now(), alpha: 1, settle: 0, text: "Thinking", hop: true, textAlpha: 1, textT: -1 };
      const s = scene();
      if (!s) return null;
      const b = beamAt(s.label, s.age), w = beamTextAt(s.label, s.age, null);
      if (!b && !w) return null;
      const spec = BEAM[s.label];
      const since = spec?.for ? s.age - (spec.at + spec.for + 700) : -1;
      return {
        t: b ? b.t : 99999, alpha: b ? Math.min(1, b.t / 250) : 0, settle: b ? b.settle : 1,
        text: w ? w.text : "", hop: !!w?.hop, textAlpha: w ? w.alpha : 0, textT: w && since >= 0 ? since : -1,
      };
    };
    const stopLook = lookRef.current && lookTextRef.current
      ? mountLook(lookRef.current, lookTextRef.current, lookView, () => place)
      : () => {};

    let lastText = "", prevAlpha = 0, fadingOut = false;
    const show = (text, hop, alpha) => {
      const el = wordRef.current;
      if (text !== lastText) {
        lastText = text;
        prevAlpha = alpha;
        fadingOut = false;
      }
      if (text && alpha + 0.0005 < prevAlpha) fadingOut = true;
      if (!text || alpha >= 0.999) fadingOut = false;
      const blur = fadingOut ? (1 - alpha) * 22 : 0;
      prevAlpha = text ? alpha : 0;
      if (el) {
        el.style.opacity = String(alpha);
        el.style.filter = blur > 0.04 ? `blur(${blur.toFixed(2)}px)` : "";
        el.classList.toggle("hop", !!hop && alpha > 0.05);
        el.dataset.beam = text && alpha > 0.02 ? (hop ? "think" : "still") : "";
        el.dataset.text = text;
      }
      if (lineRef.current.text !== text || lineRef.current.hop !== hop) {
        const next = { text, hop };
        lineRef.current = next;
        setLine(next);
      }
    };
    const tickText = (now) => {
      const s = scene();
      let view = null;
      if (map.live && map.preview) view = { text: "Thinking", hop: true, alpha: 1 };
      else if (s) {
        const next = beamTextAt(s.label, s.age, prevLabel);
        if (next && !next.hold) {
          hold = null;
          view = next;
        } else if (hold && (s.label === "Placed" || s.label !== hold.from)) {
          const a = beamTextHoldAlpha((now - hold.at) * clock.getSpeed());
          view = a > 0 ? { text: hold.text, hop: false, alpha: a } : null;
          if (!view) hold = null;
        } else {
          view = next;
          if (view?.hold) {
            hold = { from: prevLabel, at: now, text: view.text };
            view = { text: hold.text, hop: false, alpha: 0 };
          }
        }
        if (s.label !== prevLabel) prevLabel = s.label;
      } else {
        prevLabel = null;
        hold = null;
      }
      if (view) show(view.text, view.hop, view.alpha);
      else show("", false, 0);
      textRaf = requestAnimationFrame(tickText);
    };
    textRaf = requestAnimationFrame(tickText);

    // 화면 꺼짐 방지: 다른 탭에 다녀오면 풀리므로 돌아올 때 다시 건다
    let lock = null;
    const wake = () => {
      if (!alive || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      navigator.wakeLock?.request("screen").then((l) => { if (alive) lock = l; else l.release(); }, () => {});
    };
    wake();
    const full = () => {
      wake();
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    };
    const onKey = (e) => { if (e.key === "f" || e.key === "F") full(); };
    document.addEventListener("visibilitychange", wake);
    addEventListener("click", full);
    addEventListener("keydown", onKey);
    return () => {
      alive = false;
      cancelAnimationFrame(textRaf);
      stop();
      stopLook();
      link?.close();
      lock?.release().catch(() => {});
      removeEventListener("resize", paint);
      document.removeEventListener("visibilitychange", wake);
      removeEventListener("click", full);
      removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <>
      <Head>
        <title>Robot Arm · Beam</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
        <meta name="theme-color" content="#000000" />
        <link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
        {[400, 500].map((w) => (
          <link key={w} rel="preload" href={`/fonts/WantedSans-${w}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </Head>
      <main className="beam">
        <div className="beam-pin" ref={pinRef}>
          <div className="beam-fit" ref={fitRef}>
            <canvas ref={ref} style={{ visibility: lookOn ? "hidden" : "visible" }} />
            <canvas ref={lookRef} style={{ visibility: lookOn ? "visible" : "hidden" }} />
            <canvas className="beam-look-text" ref={lookTextRef} style={{ visibility: lookOn ? "visible" : "hidden" }} />
            <div className="beam-word" ref={wordRef} style={{ visibility: lookOn ? "hidden" : "visible" }}>
              {line.text ? (
                line.hop || line.text === "Thinking" ? (
                  [...line.text].map((ch, i) => (
                    <span key={`${line.text}-${i}`} style={{ "--i": String(i) }}>{ch === " " ? "\u00a0" : ch}</span>
                  ))
                ) : (
                  <GradientText
                    colors={BEAM_COLORS}
                    animationSpeed={8}
                    variant="linear"
                    yoyo={false}
                    scale={3}
                    angle={90}
                    glow={0}
                  >
                    {[...line.text].map((ch, i) => (
                      <span key={`${line.text}-${i}`} style={{ "--i": String(i) }}>{ch === " " ? "\u00a0" : ch}</span>
                    ))}
                  </GradientText>
                )
              ) : null}
            </div>
            <canvas className="beam-grid" ref={gridRef} />
          </div>
        </div>
      </main>
    </>
  );
}

function drawGrid(canvas, on) {
  if (!canvas) return;
  const d = Math.min(devicePixelRatio || 1, 1.5);
  const w = Math.max(1, Math.round(canvas.clientWidth * d)), h = Math.max(1, Math.round(canvas.clientHeight * d));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, w, h);
  if (!on) return;
  g.strokeStyle = "rgba(196,176,255,.55)";
  g.lineWidth = Math.max(1, d);
  for (let i = 0; i <= 8; i++) {
    const x = (i / 8) * w, y = (i / 8) * h;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
  }
  g.strokeStyle = "rgba(232,220,255,.9)";
  g.lineWidth = Math.max(2, d * 1.5);
  g.strokeRect(1, 1, w - 2, h - 2);
  g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
}
