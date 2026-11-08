import "server-only";

// 解説：苦手な手順を厚めに、手順リストの順に解説する。
// 1. 先生・班が確認済みの解説（lib/units/explanations）があれば、それを使う（AIは呼ばない）
// 2. 無ければ、その場で AI に書かせる（同じ組み合わせは1日使い回す）
// 3. AI も使えなければ 501（画面は簡易版の解説に切り替える）

import { z } from "zod";
import { isAvailable, runAI } from "@/lib/ai";
import { unitById } from "@/lib/catalog";
import type { ExplainRequest, ExplainResponse } from "@/lib/contracts";
import { reviewedExplanation } from "@/lib/explanations";
import { offlineExplain } from "@/lib/offline";
import { TERM_RULE } from "@/lib/glossary";
import { labelSteps, STEP_NAME_RULE } from "@/lib/stepLabel";
import { createCache, HttpError } from "./guards";

const Schema = z.object({
  sections: z.array(z.object({ stepId: z.string(), text: z.string() })),
});

const cache = createCache<ExplainResponse>(300, 24 * 60 * 60 * 1000);

export const EXPLAIN_SYSTEM =
  "あなたは高校生向け学習アプリ「タトエバ」の解説役です。与えられた手順リストの順に、例題を1手順ずつ解いて見せます。" +
  "「苦手」と付いた手順は、なぜそうするのか・よくある間違いを含めて3〜5文で厚く書きます。それ以外は1〜2文で簡潔に。" +
  "手順を足したり順番を変えたりしないでください。数式は x² や √ などの記号で書き、LaTeXは使いません。" +
  STEP_NAME_RULE +
  TERM_RULE +
  "前置き・まとめ・励ましの言葉は書かず、教科書のように淡々と書きます。";

// はじめて学ぶ生徒向け：どの手順も、例題でじっさいに何をするかを見せる
export const INTRO_SYSTEM =
  "あなたは高校生向け学習アプリ「タトエバ」の解説役です。生徒はこの単元をまだ習っていません。" +
  "与えられた手順リストの順に、例題を1手順ずつ解いて見せます。各手順は2〜4文で、(1)例題でじっさいに行う計算や操作、(2)なぜそうするのか、を書きます。" +
  "前の手順の結果を次の手順で使い、最後の手順で例題の答えまで出してください。" +
  "手順を足したり順番を変えたりしないでください。数式は x² や √ などの記号で書き、LaTeXは使いません。" +
  STEP_NAME_RULE +
  TERM_RULE +
  "前置き・まとめ・励ましの言葉は書かず、教科書のように淡々と書きます。";

export async function runExplain(req: ExplainRequest, ctx: { userId: string }): Promise<ExplainResponse> {
  const unit = unitById(req.unitId);
  if (!unit?.ready) throw new HttpError(400, "単元が見つかりません");
  const intro = req.mode === "intro";
  const weak = intro ? [] : [...new Set(req.weakSteps)].filter((id) => unit.steps.some((s) => s.id === id)).sort();

  const reviewed = intro ? null : reviewedExplanation(unit, weak);
  if (reviewed) return reviewed;
  if (!isAvailable("explain")) throw new HttpError(501, "");

  const key = `${unit.id}:${intro ? "intro" : weak.join(",")}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const steps = unit.steps.map((s) => `- ${s.id}: ${s.text}${weak.includes(s.id) ? "（苦手）" : ""}`).join("\n");
  const out = await runAI({
    fn: "explain",
    userId: ctx.userId,
    system: intro ? INTRO_SYSTEM : EXPLAIN_SYSTEM,
    user: `単元：${unit.title}\n例題：${unit.example ?? ""}\n\n手順リスト：\n${steps}\n\n各手順の stepId ごとに解説を返してください。`,
    schema: Schema,
    mock: () => offlineExplain(unit, { unitId: unit.id, weakSteps: weak, mode: req.mode }),
  });

  // 手順リストの順に並べ直し、リストにない手順は捨てる
  const byId = new Map(out.sections.map((s) => [s.stepId, s.text]));
  const res: ExplainResponse = {
    sections: unit.steps.map((s) => ({ stepId: s.id, text: labelSteps(unit, byId.get(s.id) ?? s.text) })),
  };
  cache.set(key, res);
  return res;
}
