// 間違いの回数を数える。数えるのはプログラム。AIに数えさせない。

import type { LearnEvent, Source } from "@/lib/types";

export type Tally = { unitId: string; stepId: string; count: number; sources: Set<Source> };

export function tallyMistakes(events: LearnEvent[]): Tally[] {
  const map = new Map<string, Tally>();
  for (const e of events) {
    if (e.kind === "term") continue;
    const stepId = e.kind === "answer" ? e.stepId : e.status === "said" ? null : e.stepId;
    if (!stepId) continue;
    const source: Source = e.kind === "answer" ? e.source : "対話";
    const key = `${e.unitId}/${stepId}`;
    const cur = map.get(key) ?? { unitId: e.unitId, stepId, count: 0, sources: new Set<Source>() };
    cur.count++;
    cur.sources.add(source);
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

// 直近 days 日の記録だけにする（前にまちがえて、もう解けている所を数え続けないため）
export const RECENT_DAYS = 30;
export function recentEvents<E extends { at: number }>(events: E[], now: number, days = RECENT_DAYS): E[] {
  const from = now - days * 86400000;
  return events.filter((e) => e.at >= from);
}

// 診断問題1問で試される手順（選択肢に出てくる、ミスの手順の集合）
export const testedSteps = (options: { mistakeStep: string | null }[]) => [
  ...new Set(options.map((o) => o.mistakeStep).filter((s): s is string => s !== null)),
];
