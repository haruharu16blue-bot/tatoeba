// 答案に付ける「どのテストか」。本人が書いた情報で、まちがいをテストごとにまとめる。

import type { LearnEvent, TestInfo, TestKind } from "@/lib/types";

export const TEST_KINDS = ["中間", "期末", "小テスト", "模試", "宿題", "その他"] as const satisfies readonly TestKind[];

// 今日の日付（端末の時刻で YYYY-MM-DD）
export function today(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

// 画面に出す名前。名前が無ければ種類を使う
export function testTitle(t: TestInfo): string {
  const name = t.name.trim();
  if (!name) return t.kind;
  return name.includes(t.kind) || t.kind === "その他" ? name : `${name}（${t.kind}）`;
}

// 「11月5日」の形
export function testDate(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}月${d}日`;
}

// 同じテストかどうか（種類・名前・日付が同じなら同じテスト）
const keyOf = (t: TestInfo) => `${t.date}|${t.kind}|${t.name.trim()}`;

type AnswerEvent = Extract<LearnEvent, { kind: "answer" }>;

export type TestGroup = {
  key: string;
  test: TestInfo;
  mistakes: AnswerEvent[];
  // 単元ごとのまちがえた手順（やり直しボタン用）
  units: { unitId: string; stepIds: string[] }[];
};

// テストごとにまとめる（新しいテストから）
export function groupByTest(events: LearnEvent[]): TestGroup[] {
  const map = new Map<string, TestGroup>();
  for (const e of events) {
    if (e.kind !== "answer" || !e.test) continue;
    const k = keyOf(e.test);
    const g = map.get(k) ?? { key: k, test: e.test, mistakes: [], units: [] };
    map.set(k, g);
    // 点数は後から書いた記録を優先
    if (e.test.score !== undefined) g.test = e.test;
    if (!e.stepId) continue;
    g.mistakes.push(e);
    const u = g.units.find((x) => x.unitId === e.unitId) ?? (g.units.push({ unitId: e.unitId, stepIds: [] }), g.units.at(-1)!);
    if (!u.stepIds.includes(e.stepId)) u.stepIds.push(e.stepId);
  }
  return [...map.values()].sort((a, b) => (a.test.date === b.test.date ? 0 : a.test.date < b.test.date ? 1 : -1));
}

// 前に書いたテストの名前（入力の候補。新しい順・重なりなし）
export function pastTestNames(events: LearnEvent[]): string[] {
  const names: string[] = [];
  for (const g of groupByTest(events)) {
    const n = g.test.name.trim();
    if (n && !names.includes(n)) names.push(n);
  }
  return names.slice(0, 8);
}
