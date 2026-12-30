import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import { cleanRoom, joinRoom, remoteConfigured } from "@/lib/remote";
import { BEAM_LOOKS, cleanBeamLook, loadBeamLook, saveBeamLook } from "@/lib/beamScan";
import { BEAM_STYLES, cleanBeamStyle, loadBeamStyle, saveBeamStyle } from "@/lib/beamStyle";

// ───────── 폰 빔 스타일: /control/beam-style?room=… ─────────
// 리모컨 하단의 ‘빔 스타일 변경’으로 들어온다. 빔 텍스트와 빔 화면의 스타일을 같은 방으로 보낸다
export default function BeamStyle() {
  const [room, setRoom] = useState(undefined);
  useEffect(() => { setRoom(cleanRoom(new URLSearchParams(location.search).get("room"))); }, []);
  return (
    <>
      <Head>
        <title>Robot Arm · Beam Style</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#111318" />
        <link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
        {[400, 500].map((w) => (
          <link key={w} rel="preload" href={`/fonts/WantedSans-${w}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </Head>
      <main className="ctl ctl-map ctl-style">
        {room === undefined ? null : !remoteConfigured() ? (
          <p className="ctl-note bad">Supabase 환경변수(NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_ANON_KEY)가 없습니다.</p>
        ) : room ? <StylePick room={room} /> : <p className="ctl-note">방 이름이 있는 리모컨에서 빔 스타일 변경을 열어 주세요.</p>}
      </main>
    </>
  );
}

function StylePick({ room }) {
  const [conn, setConn] = useState("connecting");
  const [beams, setBeams] = useState(0);
  const [look, setLook] = useState("1");
  const [style, setStyle] = useState("1");
  const lookRef = useRef("1");
  const styleRef = useRef("1");
  const link = useRef(null);

  useEffect(() => {
    const nextLook = loadBeamLook(room);
    const nextStyle = loadBeamStyle(room);
    lookRef.current = nextLook;
    styleRef.current = nextStyle;
    setLook(nextLook);
    setStyle(nextStyle);
  }, [room]);

  useEffect(() => {
    let alive = true;
    joinRoom(room, "control", {
      onStatus: setConn,
      onPeers: (p) => {
        setBeams(p.beam);
        if (p.beam) {
          link.current?.send("beam:scan", { look: lookRef.current });
          link.current?.send("beam:style", { style: styleRef.current });
        }
      },
      onMessage: (e, d) => {
        if (e === "beam:ask") {
          link.current?.send("beam:scan", { look: lookRef.current });
          link.current?.send("beam:style", { style: styleRef.current });
        }
        if (e === "beam:scan" && d) {
          const next = cleanBeamLook(d.look);
          lookRef.current = next;
          setLook(next);
          saveBeamLook(room, next);
        }
        if (e === "beam:style" && d) {
          const next = cleanBeamStyle(d.style);
          styleRef.current = next;
          setStyle(next);
          saveBeamStyle(room, next);
        }
      },
    }).then((l) => {
      if (!alive) { l.close(); return; }
      link.current = l;
      l.send("beam:scan", { look: lookRef.current });
      l.send("beam:style", { style: styleRef.current });
    });
    return () => { alive = false; link.current?.close(); };
  }, [room]);

  const sendLook = (v) => {
    const next = cleanBeamLook(v);
    lookRef.current = next;
    setLook(next);
    saveBeamLook(room, next);
    link.current?.send("beam:scan", { look: next });
  };
  const sendStyle = (v) => {
    const next = cleanBeamStyle(v);
    styleRef.current = next;
    setStyle(next);
    saveBeamStyle(room, next);
    link.current?.send("beam:style", { style: next });
  };

  const online = conn === "live" && beams > 0;

  return (
    <>
      <header className="ctl-head">
        <a className="ctl-back" href={`/control?room=${room}`}>리모컨</a>
        <span className={online ? "ctl-dot on" : conn === "error" ? "ctl-dot bad" : "ctl-dot"} />
        <span>{conn === "error" ? "연결 실패" : conn !== "live" ? "연결 중…" : beams ? "빔 연결됨" : "빔 기다리는 중"}</span>
        <span className="ctl-room">방 {room}</span>
      </header>

      <section className="ctl-card">
        <div className="ctl-opt">
          <span className="ctl-k ctl-k-wide">빔 텍스트</span>
          <div className="ctl-seg" role="group" aria-label="빔 텍스트 스타일">
            {BEAM_LOOKS.map((x) => (
              <button type="button" key={x.id} aria-pressed={look === x.id} onClick={() => sendLook(x.id)}>{x.label}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="ctl-card">
        <div className="ctl-opt">
          <span className="ctl-k ctl-k-wide">빔</span>
          <div className="ctl-seg" role="group" aria-label="빔 스타일">
            {BEAM_STYLES.map((x) => (
              <button type="button" key={x.id} aria-pressed={style === x.id} onClick={() => sendStyle(x.id)}>{x.label}</button>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
