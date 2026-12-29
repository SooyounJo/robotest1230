import { BEAM, BEAM_TEXT } from "@/data/beam";
import { beamAt } from "@/lib/beam";

// ───────── 텍스트 빔: 지금 보여 줄 영어 문구 ─────────
// 고민하는 동안은 Thinking / Wait가 뜨고, Place에서 결정되면 Decided가 뜬다
const TEXT_FADE_OUT = 700;
const TEXT_IN = 280, TEXT_HOLD = 2200, TEXT_OUT = 340;
const TEXT_FOR = TEXT_IN + TEXT_HOLD + TEXT_OUT;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };

function holdAlpha(t) {
  if (t < 0 || t >= TEXT_FOR) return 0;
  if (t < TEXT_IN) return ease(t / TEXT_IN);
  if (t < TEXT_IN + TEXT_HOLD) return 1;
  return 1 - ease((t - TEXT_IN - TEXT_HOLD) / TEXT_OUT);
}

export function beamTextAt(label, age, prevLabel) {
  const live = beamAt(label, age);
  const spec = BEAM[label];
  if (live && spec?.for && live.t > spec.for) {
    const u = (live.t - spec.for) / TEXT_FADE_OUT;
    if (u < 1) {
      return { text: BEAM_TEXT[live.mode] || BEAM_TEXT.think, hop: false, alpha: 1 - ease(u) };
    }
  } else if (live && live.alpha > 0.02) {
    const hop = (live.settle || 0) < 0.55;
    return { text: BEAM_TEXT[live.mode] || BEAM_TEXT.think, hop, alpha: live.alpha };
  }

  if (spec?.for) {
    const a = holdAlpha(age - (spec.at + spec.for + TEXT_FADE_OUT));
    if (a > 0) return { text: spec.done || BEAM_TEXT.done, hop: false, alpha: a };
  }

  if (label === "Placed" && prevLabel !== "Placed") {
    return { text: BEAM_TEXT.decided, hop: false, alpha: 1, hold: true };
  }

  if (prevLabel && BEAM[prevLabel] && !BEAM[prevLabel].for && label !== prevLabel && label !== "Placed") {
    return { text: BEAM[prevLabel].done || BEAM_TEXT.done, hop: false, alpha: 1, hold: true };
  }

  return null;
}

export function beamTextHoldAlpha(elapsed) {
  return holdAlpha(elapsed);
}
