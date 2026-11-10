// 式の展開：組み立てた式の読み取りと、どこでまちがえたかの見分け
import { describe, expect, it } from "vitest";
import { unitById } from "@/lib/catalog";
import { collect, diagnoseExpand, parseExpandProblem, parseTerms, termHint } from "@/lib/expr";
import { seeded } from "@/lib/rng";

const p = (s: string) => parseExpandProblem(s)!;

describe("式を読む", () => {
  it("画面の書き方（− ・ ²）も読める", () => {
    expect(collect(parseTerms("x² − 2x − 15")!)).toEqual(new Map([["x^2", 1], ["x", -2], ["", -15]]));
    expect(collect(parseTerms("9x²-4y²")!)).toEqual(new Map([["x^2", 9], ["y^2", -4]]));
    expect(parseTerms("−x")).toEqual([{ key: "x", coef: -1 }]);
    // カードの ^ で書いた累乗
    expect(collect(parseTerms("16x^2−16y^2")!)).toEqual(new Map([["x^2", 16], ["y^2", -16]]));
    expect(parseTerms("x^")).toBeNull();
    expect(parseTerms("3^2")).toBeNull();
  });
  it("式の形でなければ null", () => {
    expect(parseTerms("")).toBeNull();
    expect(parseTerms("x+")).toBeNull();
    expect(parseTerms("3²")).toBeNull();
    expect(parseTerms("+-3")).toBeNull();
  });
  it("問題文から、かけ算の組と答えを作る", () => {
    const q = p("(x + 3)(x − 5) を展開すると？");
    expect(q.pairs).toHaveLength(4);
    expect(q.answer).toEqual(new Map([["x^2", 1], ["x", -2], ["", -15]]));
    expect(p("(2x − 3)² を展開すると？").answer).toEqual(new Map([["x^2", 4], ["x", -12], ["", 9]]));
    expect(p("(3x + 2y)(3x − 2y) を展開すると？").answer).toEqual(new Map([["x^2", 9], ["y^2", -4]]));
  });
});

describe("どこでまちがえたか", () => {
  const q = p("(x + 3)(x − 5) を展開すると？");
  const d = (s: string) => diagnoseExpand(q, s)!;

  it("正解", () => {
    expect(d("x² − 2x − 15").correct).toBe(true);
    expect(d("−15 + x² − 2x").correct).toBe(true); // 並びは問わない
  });
  it("数だけの項の符号だけちがう → かけたときの符号", () => {
    const r = d("x² − 2x + 15");
    expect(r.stepId).toBe("s2");
    const t = r.terms.find((x) => x.kind !== "ok")!;
    expect(t.kind).toBe("sign");
    expect(termHint(t)).toContain("3×(−5)");
  });
  it("x の項の符号だけちがう → まとめる所", () => {
    const r = d("x² + 2x − 15");
    expect(r.terms.find((x) => x.key === "x")!.kind).toBe("sign");
    expect(r.stepId).toBe("s3");
  });
  it("項が無い → かけ忘れ", () => {
    expect(d("x² − 15").stepId).toBe("s1");
  });
  it("まとめずに残した → まとめる", () => {
    const r = d("x² − 5x + 3x − 15");
    expect(r.terms.find((x) => x.key === "x")!.kind).toBe("unmerged");
    expect(r.stepId).toBe("s3");
  });
  it("いちばん前の手順を記録に使う", () => {
    expect(d("x² + 15").stepId).toBe("s1"); // 抜け と 符号 → 抜け
  });
  it("読めない式は null", () => {
    expect(diagnoseExpand(q, "x++")).toBeNull();
  });

  it("演習の選択肢と同じ手順に見分ける（作り方がそろっている）", () => {
    const unit = unitById("math-expand")!;
    for (let seed = 1; seed <= 200; seed++) {
      const pr = unit.makePractice!(seeded(seed));
      const prob = parseExpandProblem(pr.display);
      expect(prob, pr.display).not.toBeNull();
      expect(diagnoseExpand(prob!, pr.answer)!.correct, pr.display).toBe(true);
      for (const o of pr.options) {
        if (!o.mistakeStep) continue;
        expect(diagnoseExpand(prob!, o.label)!.stepId, `${pr.display} / ${o.label}`).toBe(o.mistakeStep);
      }
    }
  });
});
