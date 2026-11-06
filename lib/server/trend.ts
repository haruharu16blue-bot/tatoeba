import "server-only";

// 傾向：プログラムが数えた結果を、生徒向けの短い文章にするだけ。
// - 数はAIに数えさせない。req.tally の数字をそのまま使う
// - AIが知らない数字を書いたら捨てて、プログラムの文章に戻す

import { z } from "zod";
import { callJson } from "@/lib/claude";
import type { TrendRequest, TrendResponse } from "@/lib/contracts";
import { offlineTrend } from "@/lib/offline";
import { createCache, log } from "./guards";

const Schema = z.object({ summary: z.string() });
const cache = createCache<TrendResponse>(500, 60 * 60 * 1000);

// 文章に出てくる数字が、すべて渡した回数か、手順・単元名に元からある数字であるか
export function numbersAreGrounded(summary: string, req: TrendRequest): boolean {
  const digits = (s: string) => s.normalize("NFKC").match(/\d+/g) ?? [];
  // 同じ力の合計（「合わせて5回」）までは許す。合計もプログラムが数えた数から作れるので
  const sums = new Map<string, number>();
  for (const t of req.tally) sums.set(t.skillName, (sums.get(t.skillName) ?? 0) + t.count);
  const allowed = new Set([
    ...req.tally.map((t) => String(t.count)),
    ...[...sums.values()].map(String),
    ...req.tally.flatMap((t) => [t.unitTitle, t.stepText, t.skillName].flatMap(digits)),
  ]);
  return digits(summary).every((n) => allowed.has(n));
}

export async function runTrend(req: TrendRequest): Promise<TrendResponse> {
  if (req.tally.length === 0) return { summary: "まだ記録がありません。" };
  const key = JSON.stringify(req.tally);
  const hit = cache.get(key);
  if (hit) return hit;

  const lines = req.tally.map((t) => `- ${t.unitTitle}／${t.stepText}（力：${t.skillName}）：${t.count}回`).join("\n");
  const out = await callJson({
    name: "trend",
    system:
      "あなたは高校生の学習記録をまとめる係です。間違いの記録から、共通点を伝えます。" +
      "単元が違っても同じ「力」でつまずいていれば、それが共通点です。" +
      "回数は与えられた数字をそのまま使い、計算し直したり新しい数字を作ったりしません。" +
        "事実を1〜2文で淡々と書きます。励まし・決まり文句・感嘆符は書きません。",
    user: `間違いの記録（回数はプログラムで数えたもの）：\n${lines}`,
    schema: Schema,
    effort: "low",
  });

  const res: TrendResponse = numbersAreGrounded(out.summary, req) ? out : { summary: offlineTrend(req) };
  if (res !== out) log("trend-ungrounded", { counts: req.tally.map((t) => t.count) });
  cache.set(key, res);
  return res;
}
