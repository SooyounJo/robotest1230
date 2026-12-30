import { BEAM } from "@/data/beam";

// ───────── 빔 디자인 확인용 임시 루프 ─────────
// /beam?preview=1 · /beam/text?preview=1 에서 TV 없이 블롭과 문구 움직임을 반복해서 본다
const GAP = 900;
const TEXT_FADE_OUT = 700;
const TEXT_FOR = 280 + 2200 + 340;
const ORDER = ["Follow", "Missed", "Place"];

export function isBeamPreview() {
  return new URLSearchParams(location.search).get("preview") === "1";
}

export function createBeamPreview() {
  const steps = ORDER.map((label) => {
    const spec = BEAM[label];
    const start = spec.at;
    const end = spec.at + spec.for + TEXT_FADE_OUT + TEXT_FOR;
    return { label, start, dur: end - start + GAP };
  });
  const total = steps.reduce((n, s) => n + s.dur, 0);
  const t0 = performance.now();
  return () => {
    let t = (performance.now() - t0) % total;
    for (const s of steps) {
      if (t < s.dur) return { label: s.label, age: s.start + t };
      t -= s.dur;
    }
    return { label: steps[0].label, age: steps[0].start };
  };
}
