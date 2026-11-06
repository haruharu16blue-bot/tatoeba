// AI 接続の土台のテスト（実際の AI は呼ばない）

import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createBudget, today } from "@/lib/ai/budget";
import { parseRoute, routeFor } from "@/lib/ai/config";
import { errorMessage, isAvailable, runAI } from "@/lib/ai";
import { memoryKv } from "@/lib/ai/kv";
import { costUsd } from "@/lib/ai/pricing";
import { LimitError } from "@/lib/ai/types";
import { unitById } from "@/lib/catalog";
import { explanationStatus, reviewedExplanation, type UnitExplanations } from "@/lib/explanations";

describe("どの機能に、どの会社・モデルを使うか", () => {
  it("「会社:モデル」を読む", () => {
    expect(parseRoute("openai:gpt-6.1-sol")).toEqual({ provider: "openai", model: "gpt-6.1-sol" });
    expect(parseRoute("mock")).toEqual({ provider: "mock", model: "mock" });
  });
  it("知らない会社・モデル名なしは止める", () => {
    expect(() => parseRoute("foo:bar")).toThrow();
    expect(() => parseRoute("google")).toThrow();
  });
  it(".env で機能ごとに上書きでき、AI_MOCK=1 なら全部モック", () => {
    expect(routeFor("dialogue", { AI_DIALOGUE: "google:gemini-3.8-flash" })).toEqual({ provider: "google", model: "gemini-3.8-flash" });
    expect(routeFor("scan", { AI_MOCK: "1", AI_SCAN: "openai:gpt-6.1-sol" }).provider).toBe("mock");
  });
  it("初期値は3社に分かれている（会社の偏りを作らない）", () => {
    const providers = new Set((["dialogue", "scan", "explain-gen"] as const).map((fn) => routeFor(fn, {}).provider));
    expect(providers.size).toBeGreaterThan(1);
  });
});

describe("料金", () => {
  it("トークン数から金額を出す（Sonnet 5.5：入力$2・出力$10 / 100万）", () => {
    expect(costUsd("claude-sonnet-5-5", { inputTokens: 1_000_000, outputTokens: 100_000 })).toBeCloseTo(3);
  });
  it("料金表に無いモデルは高めに見積もる", () => {
    expect(costUsd("unknown-model", { inputTokens: 1_000_000, outputTokens: 0 })).toBe(10);
  });
});

describe("料金の上限", () => {
  const env = { DAILY_BUDGET_USD: "0.01", PER_USER_DAILY_CALLS: "2" };
  it("1人あたりの回数を超えたら止める", async () => {
    const b = createBudget(memoryKv(), env);
    await b.record("u1", 0);
    await b.record("u1", 0);
    await expect(b.check("u1")).rejects.toBeInstanceOf(LimitError);
    await expect(b.check("u2")).resolves.toBeUndefined();
  });
  it("アプリ全体の1日の金額を超えたら、誰でも止める", async () => {
    const b = createBudget(memoryKv(), env);
    await b.record("u1", 0.02);
    await expect(b.check("u3")).rejects.toThrow("今日のAIの利用上限");
  });
  it("日付は日本時間で切り替わる", () => {
    expect(today(Date.UTC(2026, 10, 5, 15, 30))).toBe("2026-11-06");
  });
  it("保存先の数は時間が過ぎると消える", async () => {
    let t = 0;
    const store = memoryKv(() => t);
    await store.incr("k", 5, 10);
    t = 11_000;
    expect(await store.get("k")).toBe(0);
  });
});

describe("AI を呼ぶ入口（モック）", () => {
  const schema = z.object({ answer: z.string() });
  it("モックのときは、各機能が用意した見本の答えを返す", async () => {
    const out = await runAI({ fn: "dialogue", userId: "t", route: { provider: "mock", model: "mock" }, system: "", user: "", schema, mock: () => ({ answer: "見本" }) });
    expect(out.answer).toBe("見本");
  });
  it("見本の答えも形を検査する", async () => {
    await expect(
      runAI({ fn: "dialogue", userId: "t", route: { provider: "mock", model: "mock" }, system: "", user: "", schema, mock: () => ({ wrong: 1 }) as never }),
    ).rejects.toThrow();
  });
  it("キーが無い会社は使えない扱い", () => {
    const saved = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    expect(isAvailable("dialogue", { provider: "openai", model: "gpt-6.1-sol" })).toBe(false);
    expect(isAvailable("dialogue", { provider: "mock", model: "mock" })).toBe(true);
    if (saved) process.env.OPENAI_API_KEY = saved;
  });
  it("会社ごとのエラーを、HTTPの番号でそろえて日本語にする", () => {
    expect(errorMessage({ status: 429 })).toContain("混み合っています");
    expect(errorMessage({ status: 401 })).toContain("APIキー");
  });
});

describe("事前に作った解説", () => {
  const unit = unitById("math-linear-equation")!;
  const make = (reviewed: boolean[]): Record<string, UnitExplanations> => ({
    [unit.id]: {
      unitId: unit.id,
      steps: Object.fromEntries(
        unit.steps.map((s, i) => [s.id, { normal: `N${s.id}`, detailed: `D${s.id}`, reviewed: reviewed[i], model: "m", generatedAt: "" }]),
      ),
    },
  });
  it("全手順が確認済みなら使う。苦手な手順は厚い説明", () => {
    const res = reviewedExplanation(unit, ["e2"], make([true, true, true]))!;
    expect(res.sections.map((s) => s.text)).toEqual(["Ne1", "De2", "Ne3"]);
  });
  it("1つでも未確認なら使わない（AIか簡易版に回す）", () => {
    expect(reviewedExplanation(unit, [], make([true, false, true]))).toBeNull();
  });
  it("確認の進み具合を数える", () => {
    expect(explanationStatus(unit, make([true, false, true]))).toEqual({ total: 3, drafted: 3, reviewed: 2 });
  });
});
