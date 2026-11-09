// 「はじめて学ぶ」の解説（AIなしの簡易版）と、入力の検査

import { describe, expect, it } from "vitest";
import { unitById } from "@/lib/catalog";
import { ExplainRequest } from "@/lib/contracts";
import { offlineExplain } from "@/lib/offline";
import { labelSteps } from "@/lib/stepLabel";

describe("はじめて学ぶ", () => {
  const unit = unitById("math-expand")!;

  it("簡易版は全手順を順番どおりに返し、苦手の印は付けない", () => {
    const res = offlineExplain(unit, { unitId: unit.id, weakSteps: ["s1"], mode: "intro" });
    expect(res.sections.map((s) => s.stepId)).toEqual(unit.steps.map((s) => s.id));
    expect(res.sections.every((s) => !s.text.includes("間違えやすい"))).toBe(true);
  });

  it("mode は review / intro だけ受け付け、省略もできる", () => {
    expect(ExplainRequest.safeParse({ unitId: "x", weakSteps: [], mode: "intro" }).success).toBe(true);
    expect(ExplainRequest.safeParse({ unitId: "x", weakSteps: [] }).success).toBe(true);
    expect(ExplainRequest.safeParse({ unitId: "x", weakSteps: [], mode: "other" }).success).toBe(false);
  });
});

describe("手順の名前の言いかえ", () => {
  const unit = unitById("math-expand")!;
  it("s1 などを「手順1」に直し、ほかの文字は変えない", () => {
    expect(labelSteps(unit, "s1 の4つの積と、s2 の式（s10 や xs1 はそのまま）")).toBe("手順1 の4つの積と、手順2 の式（s10 や xs1 はそのまま）");
  });
});

describe("説明の見本", () => {
  it("mode sample を受け付け、AIなしの簡易版は空を返す（画面が用意済みの見本に切り替える）", () => {
    const unit = unitById("math-factorize")!;
    expect(ExplainRequest.safeParse({ unitId: unit.id, weakSteps: [], mode: "sample" }).success).toBe(true);
    expect(offlineExplain(unit, { unitId: unit.id, weakSteps: [], mode: "sample" }).sections).toEqual([]);
  });
});
