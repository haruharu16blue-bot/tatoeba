// 説明の判定：問題で正しくできている手順は、AIに「短くても言えた」と伝える
import { describe, expect, it, vi } from "vitest";
import { DialogueRequest } from "@/lib/contracts";

vi.mock("@/lib/ai", () => ({ runAI: vi.fn().mockResolvedValue({ steps: [], focus: null, question: "x" }) }));
const { runAI } = await import("@/lib/ai");
const { judgeWithAI } = await import("@/lib/server/dialogue");
const { unitById } = await import("@/lib/catalog");

describe("解けている手順", () => {
  it("手順リストに印を付け、指示に『なぜ』を求めない決まりがある", async () => {
    const unit = unitById("math-expand")!;
    const req = DialogueRequest.parse({
      unitId: unit.id,
      problem: "(x + 3)(x - 5) を展開すると？",
      answer: "x² - 2x - 15",
      turns: [{ student: "全部かけて、符号に気をつけてまとめる" }],
      prev: null,
      solved: ["s2"],
    });
    await judgeWithAI(unit, req, null, { userId: "t" });
    const call = vi.mocked(runAI).mock.calls[0][0] as { system: string; user: string };
    expect(call.user).toContain("s2: かけたときの符号を決める（問題では正しくできている）");
    expect(call.user).not.toContain("s1: すべての項どうしをかける（かけ忘れをなくす）（");
    expect(call.system).toContain("「なぜ」成り立つかは求めません");
    // 印があっても、触れていない手順・関係のない文は said にしない
    expect(call.system).toContain("印があっても missing");
  });

  it("solved は無くてもよい（古い画面から送られても通る）", () => {
    expect(DialogueRequest.safeParse({ unitId: "math-expand", problem: "p", answer: "a", turns: [{ student: "s" }], prev: null }).success).toBe(true);
  });
});
