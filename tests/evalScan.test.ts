// 写真の読み取りの精度の計算
import { describe, expect, it } from "vitest";
import { matchItems, normalize, scoreCase, similarity, truthCorrect } from "@/lib/evalScan";

const r = (problem: string, mark: "circle" | "cross" | "check" | "none", correct: boolean, unitId: string | null = null) => ({ problem, mark, correct, unitId, stepId: null });

describe("問題文のくらべ方", () => {
  it("問番号・空白・マイナスの書き方のちがいは気にしない", () => {
    expect(normalize("問1　(x − 3)(x + 5) を展開せよ。")).toBe(normalize("(x-3)(x+5)を展開せよ"));
    expect(similarity("問2 x² − 7x + 12 を因数分解せよ。", "x²-7x+12を因数分解せよ")).toBe(1);
  });
  it("ちがう問題は似ていないとみなす", () => {
    expect(similarity("sin 30° の値を求めよ", "水 36 g の物質量は何 mol か")).toBeLessThan(0.5);
  });
});

describe("組にして数える", () => {
  const truth = [
    { problem: "(x + 3)(x − 5) を展開せよ。", mark: "circle" as const, unitId: "math-expand" },
    { problem: "x² − 7x + 12 を因数分解せよ。", mark: "cross" as const, unitId: "math-factorize" },
    { problem: "|x − 2| = 5 を解け。", mark: "check" as const, unitId: "math-absolute-value" },
  ];
  it("順番がちがっても、問題文で組にする", () => {
    const m = matchItems(truth, [r("x²−7x+12を因数分解せよ", "cross", false), r("(x+3)(x−5)を展開せよ", "circle", true)]);
    expect(m.pairs).toHaveLength(2);
    expect(m.missed.map((t) => t.unitId)).toEqual(["math-absolute-value"]);
  });
  it("読まれなかった「まちがえた問題」は見逃しに数える", () => {
    const s = scoreCase({ id: "t", checkMeans: "wrong", personal: ["山田 太郎", "山田"], items: truth }, [
      r("(x+3)(x−5)を展開せよ", "circle", true, "math-expand"),
      r("x²−7x+12を因数分解せよ", "circle", true, "math-factorize"),
    ]);
    expect(s.found).toBe(2);
    expect(s.markOk).toBe(1);
    expect(s.unitOk).toBe(2);
    // ×を○と読んだ1件 ＋ 読まれなかった✓（＝まちがい）1件
    expect(s.wrongAsRight).toBe(2);
    expect(s.personalLeak).toEqual([]);
  });
  it("名前が出ていたら数える", () => {
    const s = scoreCase({ id: "t", checkMeans: "wrong", personal: ["山田 太郎", "山田"], items: truth.slice(0, 1) }, [r("山田 (x+3)(x−5)を展開せよ", "circle", true)]);
    expect(s.personalLeak).toEqual(["山田"]);
  });
  it("✓の意味で正誤が変わる", () => {
    expect(truthCorrect("check", "wrong")).toBe(false);
    expect(truthCorrect("check", "correct")).toBe(true);
    expect(truthCorrect("none", "wrong")).toBe(true);
  });
});
