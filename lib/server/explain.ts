import "server-only";

// 解説：苦手な手順を厚めに、手順リストの順に解説する。
// - 手順リストにない手順を足さない。順番も変えない（AIの出力をプログラムで並べ直す）
// - 解説フェーズなので答えを出してよい
// - 同じ単元・同じ苦手の組み合わせなら、1日は前の解説を使い回す（料金と待ち時間を減らす）

import { z } from "zod";
import { unitById } from "@/lib/catalog";
import { callJson } from "@/lib/claude";
import type { ExplainRequest, ExplainResponse } from "@/lib/contracts";
import { createCache, HttpError } from "./guards";

const Schema = z.object({
  sections: z.array(z.object({ stepId: z.string(), text: z.string() })),
});

const cache = createCache<ExplainResponse>(300, 24 * 60 * 60 * 1000);

export async function runExplain(req: ExplainRequest): Promise<ExplainResponse> {
  const unit = unitById(req.unitId);
  if (!unit?.ready) throw new HttpError(400, "単元が見つかりません");
  const weak = [...new Set(req.weakSteps)].filter((id) => unit.steps.some((s) => s.id === id)).sort();

  const key = `${unit.id}:${weak.join(",")}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const steps = unit.steps.map((s) => `- ${s.id}: ${s.text}${weak.includes(s.id) ? "（苦手）" : ""}`).join("\n");
  const out = await callJson({
    name: "explain",
    system:
      "あなたは高校生向け学習アプリ「タトエバ」の解説役です。与えられた手順リストの順に、例題を1手順ずつ解いて見せます。" +
      "「苦手」と付いた手順は、なぜそうするのか・よくある間違いを含めて3〜5文で厚く書きます。それ以外は1〜2文で簡潔に。" +
      "手順を足したり順番を変えたりしないでください。数式は x² や √ などの記号で書き、LaTeXは使いません。" +
        "前置き・まとめ・励ましの言葉は書かず、教科書のように淡々と書きます。",
    user: `単元：${unit.title}\n例題：${unit.example ?? ""}\n\n手順リスト：\n${steps}\n\n各手順の stepId ごとに解説を返してください。`,
    schema: Schema,
  });

  // 手順リストの順に並べ直し、リストにない手順は捨てる
  const byId = new Map(out.sections.map((s) => [s.stepId, s.text]));
  const res: ExplainResponse = {
    sections: unit.steps.map((s) => ({ stepId: s.id, text: byId.get(s.id) ?? s.text })),
  };
  cache.set(key, res);
  return res;
}
