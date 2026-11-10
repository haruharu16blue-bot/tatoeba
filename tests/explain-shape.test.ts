// 解説を「やること・式・なぜ・よくあるまちがい」に分けて返す
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai", () => ({ runAI: vi.fn(), isAvailable: () => true }));
const { runAI } = await import("@/lib/ai");
const { runExplain, EXPLAIN_SYSTEM, INTRO_SYSTEM } = await import("@/lib/server/explain");

describe("解説の形", () => {
  it("手順の順に並べ、苦手な手順にだけよくあるまちがいを残す", async () => {
    vi.mocked(runAI).mockResolvedValue({
      sections: [
        { stepId: "s3", do: "同類項をまとめる", calc: "x² − 5x + 3x − 15 → x² − 2x − 15", why: "s2 で出た項をまとめるため。", pitfall: "符号を落とす" },
        { stepId: "s1", do: "全部の組をかける", calc: "(x + 3)(x − 5) → x² − 5x + 3x − 15", why: "かけ忘れを防ぐ。", pitfall: "ここは書かない" },
      ],
    });
    const res = await runExplain({ unitId: "math-expand", weakSteps: ["s3"] }, { userId: "t" });
    expect(res.sections.map((s) => s.stepId)).toEqual(["s1", "s2", "s3"]);
    const [s1, s2, s3] = res.sections;
    expect(s1.do).toBe("全部の組をかける");
    expect(s1.pitfall).toBe(""); // 苦手でない手順には出さない
    expect(s3.pitfall).toBe("符号を落とす");
    expect(s3.why).toContain("手順2"); // s2 は「手順2」に直す
    expect(s2.do).toBeUndefined(); // AIが書かなかった手順は手順名だけ
    expect(s3.text).toContain("x² − 2x − 15");
  });

  it("どちらの指示にも、文章で書かず分けること・中学の計算は説明しないことが入っている", () => {
    for (const sys of [EXPLAIN_SYSTEM, INTRO_SYSTEM]) {
      expect(sys).toContain("文章で書かずに");
      expect(sys).toContain("中学で習う計算");
    }
  });
});
