// ホームの数字（続き・連続日数・この1週間）と検索
import { describe, expect, it } from "vitest";
import { searchUnits } from "@/lib/catalog";
import { ago, lastUnit, streak, thisWeek } from "@/lib/engine/activity";
import type { LearnEvent } from "@/lib/types";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date(2026, 10, 9, 15, 0).getTime();
const ev = (daysAgo: number, extra: Partial<LearnEvent> = {}): LearnEvent =>
  ({ id: `${daysAgo}-${Math.random()}`, at: now - daysAgo * DAY, kind: "answer", unitId: "math-expand", source: "演習", stepId: null, tested: [], ...extra }) as LearnEvent;

describe("ホームの数字", () => {
  it("連続日数：今日からさかのぼって数え、今日まだでも昨日まで続いていれば数える", () => {
    expect(streak([ev(0), ev(1), ev(2), ev(4)], now)).toBe(3);
    expect(streak([ev(1), ev(2)], now)).toBe(2);
    expect(streak([ev(3)], now)).toBe(0);
    expect(streak([], now)).toBe(0);
  });
  it("この1週間：解いた問題・説明できた手順・学んだ日", () => {
    const es = [ev(0), ev(1), ev(8), ev(2, { kind: "explain", stepId: "s1", status: "said" } as Partial<LearnEvent>), ev(2, { kind: "explain", stepId: "s2", status: "vague" } as Partial<LearnEvent>)];
    expect(thisWeek(es, now)).toEqual({ solved: 2, explained: 1, days: 3 });
  });
  it("続き：いちばん新しい記録の単元", () => {
    expect(lastUnit([ev(3), ev(1, { unitId: "math-factorize" })])?.unitId).toBe("math-factorize");
    expect(lastUnit([])).toBeNull();
  });
  it("何日前の言い方", () => {
    expect(ago(now - 60_000, now)).toBe("今日");
    expect(ago(now - 3 * DAY, now)).toBe("3日前");
    expect(ago(now - 14 * DAY, now)).toBe("2週間前");
  });
});

describe("単元の検索", () => {
  it("単元名でも、用語でも見つかる", () => {
    expect(searchUnits("因数").map((r) => r.unit.id)).toEqual(expect.arrayContaining(["math-factorize", "math-factor-theorem"]));
    const viaTerm = searchUnits("判別式");
    expect(viaTerm[0]).toMatchObject({ unit: { id: "math-quadratic" }, via: "判別式" });
    expect(searchUnits("  ")).toEqual([]);
  });
});

describe("はしごの段階", () => {
  const A = (at: number, stepId: string | null, tested = ["s1", "s2", "s3"]): LearnEvent =>
    ({ id: `a${at}`, at, kind: "answer", unitId: "math-expand", source: "演習", stepId, tested }) as LearnEvent;
  const X = (at: number, stepId: string, status: "said" | "vague" | "missing"): LearnEvent =>
    ({ id: `x${at}${stepId}`, at, kind: "explain", unitId: "math-expand", stepId, status }) as LearnEvent;

  it("まちがえ → 正解 → 説明 の順に段階が上がり、理由も言える", async () => {
    const { stepStates, stepReason } = await import("@/lib/engine/ladder");
    const k = "math-expand/s2";
    expect(stepStates([A(1, "s2")]).get(k)?.stage).toBe("missed");
    expect(stepReason(stepStates([A(1, "s2"), A(2, "s2")]).get(k)!)).toBe("2回まちがえ");
    const solved = stepStates([A(1, "s2"), A(2, null), A(3, null)]).get(k)!;
    expect(solved.stage).toBe("solving");
    expect(stepReason(solved)).toBe("2問続けて正解・説明はまだ");
    expect(stepStates([A(1, "s2"), A(2, null), X(3, "s2", "said")]).get(k)?.stage).toBe("explained");
    // 説明できたあとでまちがえたら、まちがえ中に戻る
    expect(stepStates([X(1, "s2", "said"), A(2, "s2")]).get(k)?.stage).toBe("missed");
  });

  it("単元の段階：1つでもまちがえ中ならそれを言い、全部説明できたら説明できる", async () => {
    const { stepStates, unitState } = await import("@/lib/engine/ladder");
    const { unitById } = await import("@/lib/catalog");
    const u = unitById("math-expand")!;
    const missed = unitState(u, stepStates([A(1, null), A(2, "s2")]));
    expect(missed.stage).toBe("missed");
    expect(missed.reason).toContain(u.steps[1].text);
    const all = unitState(u, stepStates(u.steps.map((s, i) => X(i + 1, s.id, "said"))));
    expect(all).toMatchObject({ stage: "explained", progress: 1 });
  });
});
