// 数学の問題の作り方を、たくさん作って検査する。
// ・毎回作れる（作り直しが尽きない）・選択肢が3〜5個で重ならない・正解がちょうど1つ
// ・おかしな文字（NaN・undefined・Infinity）が出ない ・種を変えると数字が変わる

import { describe, expect, it } from "vitest";
import { UNITS } from "@/lib/catalog";
import { validateQuestion } from "@/lib/questions";
import { seeded } from "@/lib/rng";

const MATH = UNITS.filter((u) => u.makeDiagnostic);
const BAD = /NaN|undefined|Infinity|\[object/;

describe("数学の問題の作り方", () => {
  it("新しい数学の単元がすべて作り方を持っている", () => {
    expect(MATH.length).toBeGreaterThanOrEqual(39);
  });

  for (const unit of MATH) {
    it(`${unit.title}：300回作っても壊れない`, () => {
      for (let seed = 0; seed < 300; seed++) {
        const qs = [...unit.makeDiagnostic!(seeded(seed)), (() => {
          const p = unit.makePractice!(seeded(seed + 10000));
          return { prompt: p.display, options: p.options };
        })()];
        for (const q of qs) {
          expect(validateQuestion(unit, q), `${seed}: ${q.prompt}`).toEqual([]);
          for (const t of [q.prompt, ...q.options.map((o) => o.label)]) expect(t, `${seed}: ${q.prompt}`).not.toMatch(BAD);
        }
      }
    });

    it(`${unit.title}：種を変えると問題が変わる`, () => {
      const prompts = new Set<string>();
      for (let seed = 0; seed < 30; seed++) prompts.add(unit.makeDiagnostic!(seeded(seed)).map((q) => q.prompt).join("|"));
      expect(prompts.size).toBeGreaterThan(5);
    });
  }
});
