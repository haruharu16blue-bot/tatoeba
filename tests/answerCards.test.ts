// どの単元の演習も、カードで答えを組み立てられるか
import { describe, expect, it } from "vitest";
import { cardSetup, exponentRange, judgeCards, sameAnswer, showTokens, tokenize } from "@/lib/answerCards";
import { UNITS } from "@/lib/catalog";
import { practiceFor } from "@/lib/practice";
import { seeded } from "@/lib/rng";

const t = (s: string) => tokenize(s)!;

describe("記号に分ける", () => {
  it("右上の数字は ^ と数字にする・言葉は組み立てない", () => {
    expect(t("x² − 4")).toEqual(["x", "^", "2", "−", "4"]);
    expect(tokenize("必要十分条件")).toBeNull();
    expect(tokenize("has lived")).toBeNull();
    expect(t("12xy")).toEqual(["1", "2", "x", "y"]);
  });
  it("同じ答えの書き方のちがいは問わない", () => {
    expect(sameAnswer(t("−2x+x^2−15"), t("x² − 2x − 15"))).toBe(true);
    expect(sameAnswer(t("2(x−4)(x+4)"), t("2(x + 4)(x − 4)"))).toBe(true);
    expect(sameAnswer(t("−1/2,2"), t("2, −1/2"), true)).toBe(true);
    // 係数の並びは順番が大事
    expect(sameAnswer(t("1,2,2"), t("2, 1, 2"))).toBe(false);
    expect(sameAnswer(t("(9,4)"), t("(4, 9)"))).toBe(false);
  });
  it("表示の形", () => {
    expect(showTokens(t("x^2−2x−15"))).toBe("x² − 2x − 15");
    expect(showTokens(t("x=−1/2"))).toBe("x = −1/2");
    expect(showTokens(t("−3+3i"))).toBe("−3 + 3i");
  });
});

describe("累乗をまとめて消す", () => {
  const c = t("x^12+3");
  it("指数の数字や ^ なら累乗全体の範囲を返す", () => {
    expect(exponentRange(c, 1)).toEqual([1, 4]);
    expect(exponentRange(c, 2)).toEqual([1, 4]);
    expect(exponentRange(c, 3)).toEqual([1, 4]);
  });
  it("累乗でないカードは null（ふつうの数字も）", () => {
    expect(exponentRange(c, 0)).toBeNull();
    expect(exponentRange(c, 4)).toBeNull();
    expect(exponentRange(c, 5)).toBeNull();
    expect(exponentRange(t("2x"), 0)).toBeNull();
  });
  it("数字を待っている ^ だけのときは ^ だけ", () => {
    expect(exponentRange(["x", "^"], 1)).toEqual([1, 2]);
  });
});

describe("全単元の演習", () => {
  const ready = UNITS.filter((u) => u.ready);
  it("カードで組めるときは、正解とどのまちがいの選択肢も作れて、手順も選択肢と同じに見分ける", () => {
    const withCards = new Set<string>();
    for (const u of ready) {
      for (let seed = 1; seed <= 80; seed++) {
        const p = practiceFor(u, seeded(seed));
        if (!p) continue;
        const setup = cardSetup(p);
        if (!setup) continue;
        withCards.add(u.id);
        const usable = new Set([...setup.keys, ..."0123456789"]);
        for (const tok of [setup.answer, ...setup.options.map((o) => o.tokens)].flat()) {
          expect(usable.has(tok), `${u.id}: ${p.display} のカードに「${tok}」がない`).toBe(true);
        }
        expect(judgeCards(u, setup, setup.answer).kind, `${u.id}: ${p.answer}`).toBe("correct");
        for (const o of setup.options) {
          if (!o.mistakeStep) continue;
          const j = judgeCards(u, setup, o.tokens);
          expect(j.kind, `${u.id}: ${p.display} / ${o.tokens.join("")}`).toBe("known");
          if (j.kind === "known") {
            // 同じ答えになる選択肢が2つあるとき以外は、選択肢と同じ手順
            const same = setup.options.filter((x) => x.mistakeStep && sameAnswer(x.tokens, o.tokens, setup.prefix.at(-1) === "="));
            if (same.length === 1) expect(j.stepId).toBe(o.mistakeStep);
          }
        }
      }
    }
    console.log(`カードで組める単元：${withCards.size} / ${ready.length}`);
    console.log("組めない単元：" + ready.filter((u) => !withCards.has(u.id)).map((u) => u.title).join("・"));
    expect(withCards.size).toBeGreaterThanOrEqual(30);
  });
});
