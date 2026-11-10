// 分数を見つけて、分子と分母に分ける（画面で縦の分数にするため）
import { describe, expect, it } from "vitest";
import { splitFractions } from "@/lib/mathText";

const f = (num: string, den: string) => ({ num, den });

describe("分数を見つける", () => {
  it("ふつうの分数・符号は外に残す", () => {
    expect(splitFractions("3/4")).toEqual([f("3", "4")]);
    expect(splitFractions("x = −8/7")).toEqual(["x = −", f("8", "7")]);
  });
  it("かっこでくくった分子・分母は中身を使う", () => {
    expect(splitFractions("x = (3 ± √7) / 2")).toEqual(["x = ", f("3 ± √7", "2")]);
    expect(splitFractions("(x² − 4)/(x − 2)")).toEqual([f("x² − 4", "x − 2")]);
    expect(splitFractions("(√6 + √2)/4")).toEqual([f("√6 + √2", "4")]);
  });
  it("√ や文字のついた数", () => {
    expect(splitFractions("4√3/3")).toEqual([f("4√3", "3")]);
    expect(splitFractions("−√3/2")).toEqual(["−", f("√3", "2")]);
    expect(splitFractions("π/2 回転")).toEqual([f("π", "2"), " 回転"]);
  });
  it("分数だけのかっこ「(1/3)x」は外す", () => {
    expect(splitFractions("y = (1/3)x + 8/3")).toEqual(["y = ", f("1", "3"), "x + ", f("8", "3")]);
  });
  it("分数がなければそのまま", () => {
    expect(splitFractions("x² − 2x − 15")).toEqual(["x² − 2x − 15"]);
    expect(splitFractions("2 : 3")).toEqual(["2 : 3"]);
  });
});
