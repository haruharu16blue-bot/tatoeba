// 答え漏れ検査のテスト。AIの問いに答えが混ざっていたら、表記がゆれていても止める。

import { describe, expect, it } from "vitest";
import { answerPieces, checkLeak, normalize } from "@/lib/guard";

const leak = (q: string, answer: string, steps: { text: string; giveaways?: string[] }[] = []) =>
  checkLeak(q, answer, steps).leaked;

describe("表記ゆれをそろえる", () => {
  it("全角・マイナス記号・空白・² をそろえる", () => {
    expect(normalize("ｘ ＝ ２ ± √３")).toBe("x=2±√3");
    expect(normalize("x² − 4x")).toBe("x2-4x");
  });
});

describe("答えの漏れ", () => {
  it("そのまま書いたら止める", () => {
    expect(leak("答えは x = 2 ± √3 だよね？", "x = 2 ± √3")).toBe(true);
  });
  it("全角や空白の違いでも止める", () => {
    expect(leak("２±√３になる？", "x = 2 ± √3")).toBe(true);
  });
  it("± を + か − に分けて言っても止める", () => {
    expect(leak("片方は 2+√3 だね", "x = 2 ± √3")).toBe(true);
    expect(leak("2 − √3 の方は？", "x = 2 ± √3")).toBe(true);
  });
  it("解が2つの答えは、片方だけでも止める", () => {
    expect(leak("x = −2 は合ってる？", "x = 1/2, −2")).toBe(true);
    expect(leak("1/2 になった？", "x = 1/2, −2")).toBe(true);
  });
  it("短い数だけの答えは、x= が付いたときだけ止める（「3回目」などで誤検知しない）", () => {
    expect(leak("x = 3 になるかな？", "x = 3")).toBe(true);
    expect(leak("3回目の説明、いいね。b はいくつ？", "x = 3")).toBe(false);
  });
  it("英語や化学の答えも止める", () => {
    expect(leak("has lived を使うのはなぜ？", "has lived")).toBe(true);
    expect(leak("2, 1, 2 で合ってる？", "2, 1, 2")).toBe(true);
    expect(leak("H の数は左右で同じ？", "2, 1, 2")).toBe(false);
  });
  it("答えに触れない問いは通す", () => {
    expect(leak("x² − 4x + 1 = 0 なら、b はいくつ？ 符号も含めて考えてみて。", "x = 2 ± √3")).toBe(false);
  });
  it("断片の作り方", () => {
    expect(answerPieces("x = 2 ± √3")).toEqual(expect.arrayContaining(["x=2±√3", "2±√3", "2+√3", "2-√3"]));
  });
});

describe("手順の漏れ", () => {
  const steps = [{ text: "式を ax²+bx+c=0 の形に整える", giveaways: ["右辺を0にする"] }];
  it("まだ言えていない手順の文言をそのまま言ったら止める", () => {
    expect(leak("まず式をax²+bx+c=0の形に整えるといいよ", "x = 2 ± √3", steps)).toBe(true);
    expect(leak("右辺を0にすると？", "x = 2 ± √3", steps)).toBe(true);
  });
  it("遠回しな問いは通す", () => {
    expect(leak("もし式が 2x² = 3x + 1 のままだったら、そのまま a, b, c を読める？", "x = 2 ± √3", steps)).toBe(false);
  });
  it("理由を返す", () => {
    expect(checkLeak("右辺を0にする", "x = 1", steps).reason).toBe("手順「右辺を0にする」");
  });
});
