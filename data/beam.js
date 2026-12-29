// ───────── 빔 화면 (/beam): 메인 화면의 어느 단계에서 언제 켜지는지 ─────────
// 키는 data/slides.js의 label. at·for는 그 장면이 들어온 뒤 흐른 시간(ms, 메인 화면 엔진 시계)
// for가 없으면 다음 단계로 넘어갈 때까지 켜 둔다. 여기 없는 단계는 검은 화면
export const BEAM = {
  // 씬 6: 멈춰서 읽는 약 3초 동안 켜 두고, 그다음 천천히 끈다. 첫 메모가 나오는 순간(READ_LEAD 1200)부터
  Follow: { mode: "think", at: 1200, for: 3000, done: "Decided" },
  // 씬 7-2: 놓친 메모 3장이 나오는 순간(Missed의 splitAt 8600)부터 끝까지
  Missed: { mode: "doubt", at: 8600, done: "Decided" },
  // 씬 11: 물러나 멈춘 동안 켜고, 붙이러 가는 Placed로 넘어가면 끈다
  Place: { mode: "ponder", at: 800, done: "Decided" },
};

// 텍스트 빔 (/beam/text): 고민 중과 결정 순간의 영어 문구
export const BEAM_TEXT = {
  think: "Thinking",
  ponder: "Thinking",
  doubt: "Wait",
  done: "Decided",
  decided: "Decided",
};
