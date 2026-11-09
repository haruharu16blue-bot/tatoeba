import "server-only";

// いつでも質問できるAI。
// - 言葉の意味・記号の読み方・考え方の質問には、短く答える
// - いま解いている問題の答えや、その問題の計算そのものは言わない（「答えずに、聞き返す」を守る）
// - req.answer はAIに渡さない。返す前に lib/guard.ts で検査し、漏れたら1回だけ作り直す。それでも漏れたら決まった文に差し替える

import { z } from "zod";
import { runAI } from "@/lib/ai";
import { unitById } from "@/lib/catalog";
import type { AskRequest, AskResponse } from "@/lib/contracts";
import { offlineAsk } from "@/lib/ask";
import { checkLeak } from "@/lib/guard";
import { STEP_NAME_RULE } from "@/lib/stepLabel";
import { TERM_RULE } from "@/lib/glossary";
import { HttpError, log } from "./guards";

const Schema = z.object({ answer: z.string() });

export const ASK_SYSTEM =
  "あなたは高校生向け学習アプリ「タトエバ」の質問係です。生徒は勉強の途中で、わからない言葉や考え方をあなたに聞きます。" +
  "言葉の意味・記号の読み方・なぜそうするのか、といった質問には、中学生にもわかる言葉で2〜4文で答えます。必要なら小さな例を1つ使います。" +
  "ただし「いま解いている問題」の答えや、その問題の計算の結果は絶対に言いません。答えや解き方そのものを聞かれたら、" +
  "答えは言えないと短く伝え、次に考えることを問いの形で1つだけ返します。別の数字の例で考え方を見せるのはかまいません。" +
  "勉強と関係のない質問には、勉強のことを聞いてほしいと一言で返します。" +
  STEP_NAME_RULE +
  TERM_RULE +
  "数式は x² や √ などの記号で書き、LaTeXは使いません。決まり文句・感嘆符の多用・絵文字は使いません。";

export const ASK_REFUSAL = "それを言うと、いま解いている問題の答えになってしまうので言えません。言葉の意味や、なぜそうするのかなら答えられます。";

export async function runAsk(req: AskRequest, ctx: { userId: string }): Promise<AskResponse> {
  const unit = unitById(req.unitId);
  if (!unit?.ready) throw new HttpError(400, "単元が見つかりません");

  const history = req.history.map((h) => `生徒：${h.q}\nタトエバ：${h.a}`).join("\n");
  let note = "";
  for (let i = 0; i < 2; i++) {
    const out = await runAI({
      fn: "explain",
      userId: ctx.userId,
      system: ASK_SYSTEM,
      user:
        `単元：${unit.title}\n例題：${unit.example ?? ""}\n手順：${unit.steps.map((s, j) => `手順${j + 1} ${s.text}`).join(" / ")}\n\n` +
        `画面に出ている内容：\n${req.screen || "（なし）"}\n\n` +
        (req.problem ? `いま解いている問題（答えは言わない）：${req.problem}\n\n` : "") +
        (history ? `ここまでの質問：\n${history}\n\n` : "") +
        `生徒の質問：${req.question}` +
        note,
      schema: Schema,
      mock: () => ({ answer: offlineAsk(req.question) }),
    });
    if (!req.answer || !checkLeak(out.answer, req.answer, []).leaked) return { answer: out.answer, blocked: false };
    log("leak", { unitId: unit.id, where: "ask", attempt: i + 1 });
    note = "\n\n注意：前回の返事は、いま解いている問題の答えを言ってしまっていました。答えを言わずに返事を書き直してください。";
  }
  return { answer: ASK_REFUSAL, blocked: true };
}
