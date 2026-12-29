// ───────── 빔 화면 (/beam): 메인 화면의 어느 단계에서 언제 켜지는지 ─────────
// 키는 data/slides.js의 label. at·for는 그 장면이 들어온 뒤 흐른 시간(ms, 메인 화면 엔진 시계)
// for가 없으면 다음 단계로 넘어갈 때까지 켜 둔다. 여기 없는 단계는 검은 화면
export const BEAM = {
  // 씬 6: 첫 메모가 나오는 순간(READ_LEAD 1200)부터 Thinking, 그다음 Check, 장면 안에서 끈다
  Follow: { mode: "think", at: 1200, for: 3000, done: "Check" },
  // 씬 7-2: 놓친 메모가 나오는 순간(splitAt 8600)부터 Thinking, 그다음 Missed, 장면 안에서 끈다
  Missed: { mode: "think", at: 8600, for: 2800, done: "Missed" },
  // 씬 11: 물러나 멈춘 동안 Thinking, 다시 보기 시작(splitAt 5200)에 Decided, 그다음 끈다
  Place: { mode: "ponder", at: 800, for: 4400, done: "Decided" },
};

// 텍스트 빔 (/beam/text): 고민 중과 결정 순간의 영어 문구
export const BEAM_TEXT = {
  think: "Thinking",
  ponder: "Thinking",
  doubt: "Wait",
  done: "Decided",
  decided: "Decided",
};
