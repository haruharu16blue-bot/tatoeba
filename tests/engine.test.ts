// 記録から得意度・先回り予測を計算するエンジンのテスト

import { describe, expect, it } from "vitest";
import { HALF_LIFE_DAYS, scoreSkills, scoreSteps } from "@/lib/engine/mastery";
import { orderDiagnostic, recommend } from "@/lib/engine/predict";
import { tallyMistakes, testedSteps } from "@/lib/engine/tally";
import { migrateV1 } from "@/lib/store";
import type { LearnEvent } from "@/lib/types";

const NOW = Date.UTC(2026, 10, 5);
const DAY = 24 * 60 * 60 * 1000;
let n = 0;
const wrong = (unitId: string, stepId: string, daysAgo = 0): LearnEvent => ({
  id: `e${n++}`,
  at: NOW - daysAgo * DAY,
  kind: "answer",
  unitId,
  source: "診断",
  stepId,
  tested: [stepId],
});
const right = (unitId: string, tested: string[], daysAgo = 0): LearnEvent => ({
  id: `e${n++}`,
  at: NOW - daysAgo * DAY,
  kind: "answer",
  unitId,
  source: "演習",
  stepId: null,
  tested,
});
const told = (unitId: string, stepId: string, status: "said" | "vague" | "missing"): LearnEvent => ({
  id: `e${n++}`,
  at: NOW,
  kind: "explain",
  unitId,
  stepId,
  status,
});

describe("得意度", () => {
  it("間違えた手順は「苦手」、記録のない手順は出てこない", () => {
    const s = scoreSteps([wrong("math-quadratic", "s2"), wrong("math-quadratic", "s2")], NOW);
    expect(s.get("math-quadratic/s2")!.level).toBe("weak");
    expect(s.get("math-quadratic/s2")!.mistakes).toBe(2);
    expect(s.has("math-quadratic/s1")).toBe(false);
  });

  it("古い記録は半減期で軽くなる", () => {
    const fresh = scoreSteps([wrong("math-quadratic", "s2", 0)], NOW).get("math-quadratic/s2")!;
    const old = scoreSteps([wrong("math-quadratic", "s2", HALF_LIFE_DAYS)], NOW).get("math-quadratic/s2")!;
    expect(old.neg).toBeCloseTo(fresh.neg / 2);
  });

  it("対話で説明できると、間違いを取り返して「苦手」→「あやしい」→「得意」と上がる", () => {
    const level = (events: LearnEvent[]) => scoreSteps(events, NOW).get("math-quadratic/s5")!.level;
    const base = [wrong("math-quadratic", "s5")];
    expect(level(base)).toBe("weak");
    const better = [...base, told("math-quadratic", "s5", "said"), right("math-quadratic", ["s5"])];
    expect(level(better)).toBe("shaky");
    const said = () => told("math-quadratic", "s5", "said");
    expect(level([...better, said(), said(), said()])).toBe("solid");
  });

  it("スキルは単元をまたいで合計する（二次方程式 s2 と 一次方程式 e2 はどちらも「符号」）", () => {
    const sk = scoreSkills([wrong("math-quadratic", "s2"), wrong("math-linear-equation", "e2")], NOW);
    expect(sk.get("sign")!.mistakes).toBe(2);
  });

  it("知らない単元・手順の記録は無視する（古いデータが残っていても壊れない）", () => {
    expect(scoreSteps([wrong("math-old-unit", "zz")], NOW).size).toBe(0);
  });
});

describe("先回り予測", () => {
  it("二次方程式で符号を間違えると、まだ解いていない「符号」を使う単元を先回りで出す", () => {
    const recs = recommend([wrong("math-quadratic", "s2"), wrong("math-quadratic", "s2")], NOW);
    const ahead = recs.filter((r) => r.kind === "ahead").map((r) => r.unitId);
    expect(ahead).toEqual(expect.arrayContaining(["math-linear-equation", "math-linear-function"]));
    const review = recs.find((r) => r.unitId === "math-quadratic")!;
    expect(review.kind).toBe("review");
    expect(review.focusSteps).toEqual(["s2"]);
    // 理由に「どの力でつまずいたか」が入る
    expect(recs[0].reason).toContain("符号");
  });

  it("得意なら何も出さない", () => {
    const events = [right("math-quadratic", ["s1", "s2", "s3", "s4", "s5"]), right("math-quadratic", ["s1", "s2", "s3", "s4", "s5"]), right("math-quadratic", ["s1", "s2", "s3", "s4", "s5"])];
    expect(recommend(events, NOW)).toEqual([]);
  });

  it("国語と社会も「根拠」でつながる", () => {
    const recs = recommend([wrong("japanese-argument", "j2"), wrong("japanese-argument", "j2")], NOW);
    expect(recs.map((r) => r.unitId)).toContain("social-cause-effect");
  });

  it("診断は重点手順を試す問題から並べる", () => {
    const qs = [
      { id: 1, options: [{ mistakeStep: "s1" }, { mistakeStep: null }] },
      { id: 2, options: [{ mistakeStep: "s5" }, { mistakeStep: null }] },
    ];
    expect(orderDiagnostic(qs, ["s5"]).map((q) => q.id)).toEqual([2, 1]);
    expect(orderDiagnostic(qs, []).map((q) => q.id)).toEqual([1, 2]);
  });
});

describe("数える", () => {
  it("間違いと、対話で言えなかった手順を数える", () => {
    const t = tallyMistakes([wrong("math-quadratic", "s2"), told("math-quadratic", "s2", "missing"), told("math-quadratic", "s3", "said")]);
    expect(t).toHaveLength(1);
    expect(t[0].count).toBe(2);
    expect([...t[0].sources]).toEqual(["診断", "対話"]);
  });

  it("選択肢から、試される手順を取り出す", () => {
    expect(testedSteps([{ mistakeStep: "s1" }, { mistakeStep: null }, { mistakeStep: "s1" }, { mistakeStep: "s2" }])).toEqual(["s1", "s2"]);
  });

  it("v1 の記録を出来事に移せる", () => {
    const ev = migrateV1([
      { id: "a", unitId: "math-quadratic", stepId: "s2", source: "診断", at: 1 },
      { id: "b", unitId: "math-quadratic", stepId: "s3", source: "対話", at: 2 },
    ]);
    expect(ev[0]).toMatchObject({ kind: "answer", stepId: "s2", tested: ["s2"] });
    expect(ev[1]).toMatchObject({ kind: "explain", stepId: "s3", status: "missing" });
  });
});
