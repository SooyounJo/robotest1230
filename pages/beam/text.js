import Head from "next/head";
import { useEffect, useRef } from "react";
import { cleanRoom, joinRoom, remoteConfigured } from "@/lib/remote";
import { beamScanAt } from "@/lib/beamText";
import { cleanBeamLook, loadBeamLook, mountBeamScan, saveBeamLook, SCAN_GRAD, scanBoxSize, scanWordLook } from "@/lib/beamScan";
import { applyWarp, cleanWarp, defaultWarp, loadWarp, saveWarp } from "@/lib/beamWarp";
import { cleanBeamSpeed, createBeamClock, loadBeamSpeed, saveBeamSpeed } from "@/lib/beamClock";
import { createBeamPreview, isBeamPreview } from "@/lib/beamPreview";

// ───────── 텍스트 빔: /beam/text?room=… ─────────
// 메인 화면과 같은 방 신호를 받는다. Thinking 문구는 없고, 스캔 박스·격자 뒤에 Check / Missed / Decided만 남는다
export default function BeamText() {
  const pinRef = useRef(null);
  const fitRef = useRef(null);
  const canvasRef = useRef(null);
  const wordRef = useRef(null);
  const mainRef = useRef(null);
  const glowRef = useRef(null);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const room = cleanRoom(q.get("room"));
    const demo = isBeamPreview();
    const demoScene = demo ? createBeamPreview() : null;
    let scanLook = demo ? cleanBeamLook(q.get("look")) : (room ? loadBeamLook(room) : "1");
    let link = null, alive = true, st = null, recv = 0, screens = 0, live = false;
    let warp = room ? loadWarp(room) : defaultWarp();
    let map = { live: false, test: false, preview: false };
    let raf = 0, previewAt = 0;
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
      link?.send("beam:ask");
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
          if (e === "beam:scan" && d) {
            scanLook = cleanBeamLook(d.look);
            if (room) saveBeamLook(room, scanLook);
          }
        },
      }).then((l) => { if (alive) { link = l; if (live) { l.send("hello"); tell(); } } else l.close(); }, (err) => console.error(err));
    } else if (!demo) {
      console.warn(room ? "Supabase 환경변수가 없습니다." : "/beam/text?room=방이름 으로 열어 주세요.");
    }

    const scene = () => (demo ? demoScene() : clock.read(st, recv, live, screens));
    const scan = mountBeamScan(canvasRef.current);

    const placeWord = (text, mode) => {
      const word = wordRef.current, main = mainRef.current, glow = glowRef.current, fit = fitRef.current;
      if (!word || !main || !glow || !fit) return;
      const W = fit.clientWidth, Hh = fit.clientHeight, u = Math.min(W, Hh);
      const side = scanBoxSize(scanLook) * u;
      const right = W * 0.5 - side * 0.5 - side * 0.08;
      word.style.left = `${right}px`;
      word.style.top = `${Hh * 0.5}px`;
      let fs = Math.max(28, u * 0.12);
      word.style.fontSize = `${fs}px`;
      main.textContent = glow.textContent = text;
      main.style.backgroundImage = glow.style.backgroundImage = SCAN_GRAD[mode] || SCAN_GRAD[0];
      const roomPx = right - W * 0.03;
      const w0 = word.offsetWidth;
      if (w0 > roomPx && roomPx > 20) {
        fs *= roomPx / w0;
        word.style.fontSize = `${fs}px`;
      }
    };

    const showWord = (text, mode, look, abs) => {
      const word = wordRef.current, main = mainRef.current, glow = glowRef.current;
      if (!word || !main || !glow) return;
      if (!text || !look?.show) {
        word.style.opacity = "0";
        word.dataset.text = "";
        return;
      }
      if (word.dataset.text !== text || word.dataset.mode !== String(mode) || word.dataset.look !== scanLook) {
        word.dataset.text = text;
        word.dataset.mode = String(mode);
        word.dataset.look = scanLook;
        placeWord(text, mode);
      }
      word.style.opacity = String(look.opacity);
      word.style.filter = look.blur > 0.01 ? `blur(${look.blur.toFixed(3)}em)` : "none";
      word.style.transform = `translate(calc(-100% + ${look.shift.toFixed(3)}em), -50%)`;
      for (const n of [main, glow]) {
        n.style.webkitMaskPosition = n.style.maskPosition = look.mask;
        n.style.backgroundPosition = look.flow;
        n.style.color = `rgba(255,255,255,${look.white})`;
      }
      glow.style.opacity = String(0.55 + 0.2 * Math.sin(abs * 1.9));
    };

    const frame = (now) => {
      const s = scene();
      let scanState = null, word = null, mode = 0, look = null;
      if (map.live && map.preview) {
        if (!previewAt) previewAt = now;
        const t = ((now - previewAt) / 1000) % 8;
        scanState = { t, mode: 0, alpha: 1, look: scanLook };
        look = scanWordLook(t, 0, 1);
        word = look.show ? "Decided" : null;
      } else if (s) {
        scanState = beamScanAt(s.label, s.age);
        if (scanState) {
          scanState.look = scanLook;
          mode = scanState.mode;
          look = scanWordLook(scanState.t, mode, scanState.alpha);
          if (look.show) word = scanState.done;
        }
      } else {
        previewAt = 0;
      }
      scan.draw(scanState);
      showWord(word, mode, look, scanState ? scanState.t : 0);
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
      scan.stop();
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
            <canvas ref={canvasRef} />
            <div className="beam-scan-word" ref={wordRef}>
              <span className="glow" ref={glowRef} aria-hidden="true" />
              <span className="main" ref={mainRef} />
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
