import Head from "next/head";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { cleanRoom, joinRoom, remoteConfigured } from "@/lib/remote";
import { beamTextAt, beamTextHoldAlpha } from "@/lib/beamText";
import { applyWarp, cleanWarp, defaultWarp, loadWarp, saveWarp } from "@/lib/beamWarp";
import { cleanBeamSpeed, createBeamClock, loadBeamSpeed, saveBeamSpeed } from "@/lib/beamClock";

const SplitText = dynamic(() => import("@/components/SplitText"), { ssr: false });
const GradientText = dynamic(() => import("@/components/GradientText"), { ssr: false });

const BEAM_COLORS = ["#5227FF", "#FF9FFC", "#B497CF"];

// ───────── 텍스트 빔: /beam/text?room=… ─────────
// 메인 화면과 같은 방 신호를 받아, 검은 바탕에 영어 문구만 보여 준다
// 등장할 때는 글자가 아래에서 올라오고, 고민 중에는 그라데이션이 흐른다
export default function BeamText() {
  const pinRef = useRef(null);
  const fitRef = useRef(null);
  const wordRef = useRef(null);
  const lineRef = useRef({ text: "", hop: false });
  const [line, setLine] = useState({ text: "", hop: false });

  useEffect(() => {
    const room = cleanRoom(new URLSearchParams(location.search).get("room"));
    let link = null, alive = true, st = null, recv = 0, screens = 0, live = false;
    let warp = room ? loadWarp(room) : defaultWarp();
    let map = { live: false, test: false, preview: false };
    let prevLabel = null, hold = null, raf = 0;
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
    };
    paint();
    addEventListener("resize", paint);

    const tell = () => {
      link?.send("beam:warp", { ...warp, aspect: innerWidth / Math.max(1, innerHeight) });
      link?.send("beam:map", map);
      link?.send("beam:speed", { v: clock.getSpeed() });
    };

    if (room && remoteConfigured()) {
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
        },
      }).then((l) => { if (alive) { link = l; if (live) { l.send("hello"); tell(); } } else l.close(); }, (err) => console.error(err));
    } else {
      console.warn(room ? "Supabase 환경변수가 없습니다." : "/beam/text?room=방이름 으로 열어 주세요.");
    }

    const scene = () => clock.read(st, recv, live, screens);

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
        el.dataset.beam = text && alpha > 0.02 ? (hop ? "think" : "still") : "";
        el.dataset.text = text;
        el.dataset.blur = blur > 0.04 ? blur.toFixed(2) : "";
      }
      if (lineRef.current.text !== text || lineRef.current.hop !== hop) {
        const next = { text, hop };
        lineRef.current = next;
        setLine(next);
      }
    };

    const frame = (now) => {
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
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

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
      cancelAnimationFrame(raf);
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
        <title>Robot Arm · Beam Text</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
        <meta name="theme-color" content="#000000" />
        <link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
        {[400, 500].map((w) => (
          <link key={w} rel="preload" href={`/fonts/WantedSans-${w}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </Head>
      <main className="beam beam-text-page">
        <div className="beam-pin" ref={pinRef}>
          <div className="beam-fit" ref={fitRef}>
            <div className="beam-word" ref={wordRef}>
              {line.text ? (
                line.hop ? (
                  <SplitText
                    key={line.text}
                    text={line.text}
                    className="beam-split"
                    effect="rise"
                    splitType="chars"
                    delay={50}
                    duration={1.25}
                    staggerFrom="start"
                    trigger="load"
                    hoverEffect="none"
                    loop={false}
                    mask={false}
                    textAlign="center"
                    tag="span"
                    color="#b5a0eb"
                  />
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
                    <SplitText
                      key={line.text}
                      text={line.text}
                      className="beam-split"
                      effect="rise"
                      splitType="chars"
                      delay={50}
                      duration={1.25}
                      staggerFrom="start"
                      trigger="load"
                      hoverEffect="none"
                      loop={false}
                      mask={false}
                      textAlign="center"
                      tag="span"
                    />
                  </GradientText>
                )
              ) : null}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
