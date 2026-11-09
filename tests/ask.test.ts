// いつでも質問できるAI：答え漏れの止め方と、AIなしのときの返事
import { afterEach, describe, expect, it, vi } from "vitest";
import { offlineAsk } from "@/lib/ask";
import { AskRequest } from "@/lib/contracts";

vi.mock("@/lib/ai", () => ({ runAI: vi.fn() }));
const { runAI } = await import("@/lib/ai");
const { runAsk, ASK_REFUSAL } = await import("@/lib/server/ask");

const base = { unitId: "math-expand", screen: "", history: [] };

describe("AIなしのとき", () => {
  it("用語一覧の言葉なら意味を返す（長い言葉を優先）", () => {
    expect(offlineAsk("「項」ってなに？")).toMatch(/^項：/);
    expect(offlineAsk("因数分解ってどういう意味？")).toMatch(/^因数分解：/);
  });
  it("知らない言葉なら、下線を押すよう案内する", () => {
    expect(offlineAsk("きょうの天気は？")).toContain("下線");
  });
});

describe("質問AI", () => {
  afterEach(() => vi.mocked(runAI).mockReset());

  it("答えを言ってしまったら作り直し、2回とも漏れたら決まった文に差し替える", async () => {
    vi.mocked(runAI).mockResolvedValue({ answer: "答えは x² − 2x − 15 です" });
    const res = await runAsk({ ...base, question: "答え教えて", problem: "(x+3)(x-5)", answer: "x² − 2x − 15" }, { userId: "t" });
    expect(res).toEqual({ answer: ASK_REFUSAL, blocked: true });
    expect(runAI).toHaveBeenCalledTimes(2);
  });

  it("漏れていなければそのまま返し、答えはAIに渡さない", async () => {
    vi.mocked(runAI).mockResolvedValue({ answer: "項は + や − で区切られたかたまりです" });
    const res = await runAsk({ ...base, question: "項って？", problem: "(x+3)(x-5)", answer: "x² − 2x − 15" }, { userId: "t" });
    expect(res.blocked).toBe(false);
    const call = vi.mocked(runAI).mock.calls[0][0] as { user: string };
    expect(call.user).not.toContain("x² − 2x − 15");
  });

  it("入力の検査：質問は300字まで、履歴は6件まで", () => {
    expect(AskRequest.safeParse({ ...base, question: "a".repeat(301) }).success).toBe(false);
    expect(AskRequest.safeParse({ ...base, question: "項？", history: Array(7).fill({ q: "a", a: "b" }) }).success).toBe(false);
    expect(AskRequest.safeParse({ ...base, question: "項？" }).success).toBe(true);
  });
});
