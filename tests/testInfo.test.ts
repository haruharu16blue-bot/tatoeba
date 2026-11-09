import { describe, expect, it } from "vitest";
import { draftToTest } from "@/app/components/TestForm";
import { EventsSchema } from "@/lib/store";
import { groupByTest, pastTestNames, testDate, testTitle, today } from "@/lib/testInfo";
import type { LearnEvent, TestInfo } from "@/lib/types";

const mid: TestInfo = { kind: "中間", name: "2学期中間", date: "2026-10-20" };
const quiz: TestInfo = { kind: "小テスト", name: "", date: "2026-11-05", score: 8 };

const ans = (id: string, unitId: string, stepId: string | null, test?: TestInfo, at = 1): LearnEvent => ({
  id,
  at,
  kind: "answer",
  unitId,
  source: "撮影",
  stepId,
  tested: stepId ? [stepId] : [],
  ...(test ? { test } : {}),
});

describe("テストの情報", () => {
  it("テストごとにまとめ、新しいテストを先に出す", () => {
    const events = [ans("a", "u1", "s1", mid), ans("b", "u1", "s2", mid), ans("c", "u2", "s1", quiz), ans("d", "u1", "s1"), ans("e", "u1", "s1", mid)];
    const g = groupByTest(events);
    expect(g.map((x) => x.test.date)).toEqual(["2026-11-05", "2026-10-20"]);
    expect(g[1].mistakes).toHaveLength(3);
    // 同じ手順は1つにまとめる
    expect(g[1].units).toEqual([{ unitId: "u1", stepIds: ["s1", "s2"] }]);
  });

  it("名前が無ければ種類、名前に種類が入っていればそのまま", () => {
    expect(testTitle(quiz)).toBe("小テスト");
    expect(testTitle(mid)).toBe("2学期中間");
    expect(testTitle({ kind: "模試", name: "進研", date: "2026-01-01" })).toBe("進研（模試）");
    expect(testDate("2026-11-05")).toBe("11月5日");
  });

  it("前に書いた名前を候補に出す", () => {
    expect(pastTestNames([ans("a", "u1", "s1", mid), ans("c", "u2", "s1", quiz)])).toEqual(["2学期中間"]);
  });

  it("入力欄の内容を記録の形にする（種類が無ければ付けない・点数は数だけ）", () => {
    expect(draftToTest({ kind: null, name: "x", date: "2026-11-05", score: "" })).toBeUndefined();
    expect(draftToTest({ kind: "期末", name: " 1学期期末 ", date: "2026-07-01", score: "72" })).toEqual({
      kind: "期末",
      name: "1学期期末",
      date: "2026-07-01",
      score: 72,
    });
    expect(draftToTest({ kind: "期末", name: "", date: "bad", score: "" })?.date).toBe(today());
  });

  it("テストの付いた記録を保存の形として読める", () => {
    expect(EventsSchema.safeParse([ans("a", "u1", "s1", quiz)]).success).toBe(true);
    expect(EventsSchema.safeParse([ans("a", "u1", "s1", { ...quiz, date: "11/5" })]).success).toBe(false);
  });
});

describe("直近の記録", () => {
  it("30日より前の記録は数えない", async () => {
    const { recentEvents, tallyMistakes } = await import("@/lib/engine/tally");
    const now = 100 * 86400000;
    const events = [ans("old", "u1", "s1", undefined, now - 31 * 86400000), ans("new", "u1", "s2", undefined, now - 29 * 86400000)];
    expect(recentEvents(events, now).map((e) => e.id)).toEqual(["new"]);
    expect(tallyMistakes(recentEvents(events, now)).map((t) => t.stepId)).toEqual(["s2"]);
  });
});
