// ホームの上に出す数字：続きの単元・連続日数・この1週間。数えるのはプログラム（記録から毎回計算）。

import type { LearnEvent } from "@/lib/types";

const DAY = 24 * 60 * 60 * 1000;
// 端末の時刻での日付（0時で切りかわる）
const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

// 最後に学んだ単元と、その時刻
export function lastUnit(events: LearnEvent[]): { unitId: string; at: number } | null {
  let best: LearnEvent | null = null;
  for (const e of events) if (!best || e.at > best.at) best = e;
  return best ? { unitId: best.unitId, at: best.at } : null;
}

// 何日続けて学んだか。今日まだ学んでいなくても、昨日まで続いていれば数える（今日やれば続く）
export function streak(events: LearnEvent[], now = Date.now()): number {
  const days = new Set(events.map((e) => dayKey(e.at)));
  let t = days.has(dayKey(now)) ? now : now - DAY;
  let n = 0;
  while (days.has(dayKey(t))) {
    n++;
    t -= DAY;
  }
  return n;
}

// 直近7日：解いた問題の数・説明できた手順の数・学んだ日数
export function thisWeek(events: LearnEvent[], now = Date.now()) {
  const recent = events.filter((e) => now - e.at < 7 * DAY);
  return {
    solved: recent.filter((e) => e.kind === "answer").length,
    explained: recent.filter((e) => e.kind === "explain" && e.status === "said").length,
    days: new Set(recent.map((e) => dayKey(e.at))).size,
  };
}

// 「3日前」のような言い方
export function ago(at: number, now = Date.now()): string {
  const d = Math.floor((now - at) / DAY);
  if (dayKey(at) === dayKey(now)) return "今日";
  if (d <= 1) return "昨日";
  if (d < 7) return `${d}日前`;
  if (d < 30) return `${Math.floor(d / 7)}週間前`;
  return `${Math.floor(d / 30)}か月前`;
}

// 直近7日に解いた問題（新しい順）。ホームの「今週 解いた」を押したときの一覧
export function weekAnswers(events: LearnEvent[], now = Date.now()) {
  return events
    .filter((e): e is Extract<LearnEvent, { kind: "answer" }> => e.kind === "answer" && now - e.at < 7 * DAY)
    .sort((a, b) => b.at - a.at);
}
