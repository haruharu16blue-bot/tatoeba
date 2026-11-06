// 単元データと、プログラムで作る演習の検査。
// 「AIが作った演習の答えが間違う → 数学は答えをプログラムで計算する」（企画シート p.13）を、さらにテストで確かめる。

import { describe, expect, it } from "vitest";
import { catalogProblems, UNITS } from "@/lib/catalog";
import { practiceFor } from "@/lib/practice";
import { seeded } from "@/lib/rng";
import { balanced, chemChoices, REACTIONS, solveCoefficients } from "@/lib/units/chem-equation";
import { linearChoices } from "@/lib/units/linear-equation";
import { lineChoices } from "@/lib/units/linear-function";
import { quadraticChoices } from "@/lib/units/quadratic";

// "x = (−3 ± √17) / 4" や "x = 1/2, −2" を数の組にする
function roots(label: string): number[] {
  const body = label.replace(/^x = /, "").replace(/−/g, "-");
  const toJs = (s: string) => s.replace(/(\d)√(\d+)/g, "$1*Math.sqrt($2)").replace(/√(\d+)/g, "Math.sqrt($1)");
  const parts = body.includes("±") ? ["+", "-"].map((op) => body.replace("±", op)) : body.split(",");
  return parts.map((p) => Function(`return (${toJs(p.trim())})`)() as number).sort((a, b) => a - b);
}

// "y = −(1/2)x + 4" を [傾き, 切片] にする
function line(label: string): [number, number] {
  const body = label.replace(/^y = /, "").replace(/−/g, "-").replace(/\s/g, "");
  const m = body.match(/^(-?)(?:\((\d+)\/(\d+)\)|(\d*))x([+-]\d+(?:\/\d+)?)?$|^(-?\d+(?:\/\d+)?)$/);
  if (!m) throw new Error(`読めない式: ${label}`);
  const num = (s: string) => (s.includes("/") ? Number(s.split("/")[0]) / Number(s.split("/")[1]) : Number(s));
  if (m[6] !== undefined) return [0, num(m[6])];
  const mag = m[2] ? Number(m[2]) / Number(m[3]) : m[4] ? Number(m[4]) : 1;
  return [(m[1] ? -1 : 1) * mag, m[5] ? num(m[5]) : 0];
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe("単元データ", () => {
  it("食い違いがない（未登録のスキル・正解が1つでない診断問題など）", () => {
    expect(catalogProblems()).toEqual([]);
  });

  for (const unit of UNITS.filter((u) => u.ready)) {
    it(`${unit.title}：演習は選択肢4つ・正解1つ・答えと一致・手順は実在`, () => {
      const stepIds = new Set(unit.steps.map((s) => s.id));
      for (let seed = 0; seed < 300; seed++) {
        const p = practiceFor(unit, seeded(seed))!;
        expect(new Set(p.options.map((o) => o.label)).size).toBe(4);
        const right = p.options.filter((o) => o.mistakeStep === null);
        expect(right).toHaveLength(1);
        expect(right[0].label).toBe(p.answer);
        for (const o of p.options) if (o.mistakeStep) expect(stepIds.has(o.mistakeStep)).toBe(true);
      }
    });

    it(`${unit.title}：同じ種からは同じ問題`, () => {
      expect(practiceFor(unit, seeded(42))).toEqual(practiceFor(unit, seeded(42)));
    });
  }
});

describe("二次方程式", () => {
  it("正解は方程式を満たす。誤答は満たさないか、値は同じでも約分していない形", () => {
    let checked = 0;
    for (const a of [1, 2, 3])
      for (let b = -6; b <= 6; b++)
        for (let c = -3; c <= 3; c++) {
          const made = quadraticChoices(a, b, c);
          if (!made) continue;
          checked++;
          const f = (x: number) => a * x * x + b * x + c;
          expect(roots(made.answer).every((x) => near(f(x), 0))).toBe(true);
          for (const o of made.options.filter((o) => o.mistakeStep)) {
            const ok = roots(o.label).every((x) => near(f(x), 0));
            // 「ルートを簡単にして約分する」のミスは、値は合っているが形が違う
            if (o.mistakeStep === "s5") expect(ok && o.label !== made.answer).toBe(true);
            else expect(ok).toBe(false);
          }
        }
    expect(checked).toBeGreaterThan(50);
  });

  it("答えは最も簡単な形（x² − 4x + 1 = 0 → 2 ± √3）", () => {
    expect(quadraticChoices(1, -4, 1)!.answer).toBe("x = 2 ± √3");
    expect(quadraticChoices(2, 3, -2)!.answer).toBe("x = 1/2, −2");
  });
});

describe("一次方程式", () => {
  it("正解は方程式を満たし、誤答は満たさない", () => {
    for (let x = -6; x <= 6; x++)
      for (const a of [2, 3, 5])
        for (const c of [-2, 0, 1])
          for (const b of [-5, 3]) {
            const d = (a - c) * x + b;
            const made = linearChoices(a, b, c, d);
            if (!made) continue;
            const value = (label: string) => {
              const [n, den] = label.replace("x = ", "").replace("−", "-").split("/").map(Number);
              return den ? n / den : n;
            };
            expect(near(a * value(made.answer) + b, c * value(made.answer) + d)).toBe(true);
            for (const o of made.options.filter((o) => o.mistakeStep)) {
              const v = value(o.label);
              expect(near(a * v + b, c * v + d)).toBe(false);
            }
          }
  });
});

describe("2点を通る直線", () => {
  it("正解は2点を通り、誤答は2点の両方は通らない", () => {
    for (const [x1, y1, x2, y2] of [
      [1, 3, 3, 7],
      [-1, 5, 2, -1],
      [0, -2, 2, 4],
      [-3, 4, -1, 0],
      [2, 1, 5, 2],
    ]) {
      const made = lineChoices(x1, y1, x2, y2)!;
      const passes = (label: string) => {
        const [a, b] = line(label);
        return near(a * x1 + b, y1) && near(a * x2 + b, y2);
      };
      expect(passes(made.answer)).toBe(true);
      for (const o of made.options.filter((o) => o.mistakeStep)) expect(passes(o.label)).toBe(false);
    }
  });

  it("書き方：y = 2x + 1、y = −(1/2)x + 4", () => {
    expect(lineChoices(1, 3, 3, 7)!.answer).toBe("y = 2x + 1");
    expect(lineChoices(0, 4, 2, 3)!.answer).toBe("y = −(1/2)x + 4");
  });
});

describe("化学反応式", () => {
  it("教科書どおりの係数になる", () => {
    const find = (l: string) => REACTIONS.find((r) => r.left[0] === l)!;
    expect(solveCoefficients(find("H2"))).toEqual([2, 1, 2]);
    expect(solveCoefficients(find("CH4"))).toEqual([1, 2, 1, 2]);
    expect(solveCoefficients(find("Fe"))).toEqual([4, 3, 2]);
    expect(solveCoefficients(find("C2H6"))).toEqual([2, 7, 4, 6]);
    expect(solveCoefficients(find("KClO3"))).toEqual([2, 2, 3]);
  });

  it("すべての反応で、正解は釣り合い、誤答は「釣り合わない」か「最も簡単でない」", () => {
    for (const r of REACTIONS) {
      const made = chemChoices(r)!;
      expect(made).not.toBeNull();
      const nums = (label: string) => label.split(", ").map(Number);
      expect(balanced(r, nums(made.answer))).toBe(true);
      for (const o of made.options.filter((o) => o.mistakeStep)) {
        const c = nums(o.label);
        const isMinimalBalanced = balanced(r, c) && c.join() === made.answer.replace(/ /g, "");
        expect(isMinimalBalanced).toBe(false);
      }
    }
  });
});
