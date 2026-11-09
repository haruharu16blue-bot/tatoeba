// 用語の一覧と、文から用語を見つける処理
import { describe, expect, it } from "vitest";
import { unitById } from "@/lib/catalog";
import { GLOSSARY, splitTerms } from "@/lib/glossary";

const words = (text: string) => splitTerms(text).flatMap((p) => (typeof p === "string" ? [] : [p.term.term]));

describe("用語の一覧", () => {
  it("言葉が重ならず、意味が書いてあり、習う単元は実在する", () => {
    const all = GLOSSARY.flatMap((t) => [t.term, ...(t.aka ?? [])]);
    expect(new Set(all).size).toBe(all.length);
    for (const t of GLOSSARY) {
      expect(t.meaning.length).toBeGreaterThan(5);
      if (t.unit) expect(unitById(t.unit), `${t.term} → ${t.unit}`).toBeDefined();
    }
  });
});

describe("文から用語を見つける", () => {
  it("長い言葉を優先する（因数分解は因数より先）", () => {
    expect(words("この式を因数分解すると、因数は2つ")).toEqual(["因数分解", "因数"]);
  });

  it("同じ用語は1つの文で最初の1回だけ", () => {
    expect(words("同類項をまとめる。同類項は文字が同じ項")).toEqual(["同類項", "項"]);
  });

  it("分けた文をつなぐと元の文に戻る", () => {
    const text = "−5x と 3x は同類項なので、係数どうしを計算します。判別式D を使う。";
    const joined = splitTerms(text).map((p) => (typeof p === "string" ? p : p.word)).join("");
    expect(joined).toBe(text);
    expect(words(text)).toEqual(["同類項", "係数", "判別式"]);
  });

  it("用語が無ければそのまま", () => {
    expect(splitTerms("x = 3 です")).toEqual(["x = 3 です"]);
  });
});
