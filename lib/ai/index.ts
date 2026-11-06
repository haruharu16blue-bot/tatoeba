import "server-only";

// AI を呼ぶ入口。機能ごとに会社とモデルを選び、料金の上限を確かめ、使った分を記録する。
// 会社を増やすときは providers/ に1つ足して、PROVIDERS に登録する。

import type { z } from "zod";
import { createBudget, limits } from "./budget";
import { routeFor } from "./config";
import { kv, kvKind } from "./kv";
import { costUsd, knownModel } from "./pricing";
import { anthropic } from "./providers/anthropic";
import { google } from "./providers/google";
import { openai } from "./providers/openai";
import type { AiFunction, JsonRequest, Provider, Route } from "./types";

const PROVIDERS: Record<Exclude<Route["provider"], "mock">, Provider> = { anthropic, openai, google };

export const budget = () => createBudget(kv());

// その機能が今使えるか（モックなら常に使える）
export function isAvailable(fn: AiFunction, route: Route = routeFor(fn)): boolean {
  return route.provider === "mock" || PROVIDERS[route.provider].ready();
}

export async function runAI<S extends z.ZodType>(
  call: JsonRequest<S> & {
    fn: AiFunction;
    // 誰の分として数えるか（1人あたりの回数上限に使う）。スクリプトからは "script"
    userId: string;
    // モックのときに返す見本の答え。各機能が自分で用意する
    mock: () => z.infer<S>;
    // 精度比較などで、設定とは別の会社・モデルを使いたいとき
    route?: Route;
  },
): Promise<z.infer<S>> {
  const route = call.route ?? routeFor(call.fn);
  if (route.provider === "mock") return call.schema.parse(call.mock()) as z.infer<S>;

  const provider = PROVIDERS[route.provider];
  if (!provider.ready()) throw new Error(`${route.provider} の APIキーが設定されていません`);
  const b = budget();
  await b.check(call.userId);

  const started = Date.now();
  const res = await provider.generateJson(route.model, call);
  const cost = costUsd(route.model, res.usage);
  await b.record(call.userId, cost);

  // 料金の確認に使う。生徒の文章や画像は出さない
  console.log(
    JSON.stringify({
      event: "ai",
      fn: call.fn,
      provider: route.provider,
      model: res.model,
      inputTokens: res.usage.inputTokens,
      outputTokens: res.usage.outputTokens,
      costUsd: Number(cost.toFixed(6)),
      ms: Date.now() - started,
      ...(knownModel(route.model) ? {} : { warning: "料金表に無いモデル。高めに見積もっています" }),
    }),
  );
  return res.data;
}

// 確認ページ・/api/health 用の接続状況
export async function aiStatus() {
  const fns: AiFunction[] = ["dialogue", "scan", "explain", "explain-gen", "question-gen"];
  return {
    functions: Object.fromEntries(
      fns.map((fn) => {
        const r = routeFor(fn);
        return [fn, { provider: r.provider, model: r.model, ready: isAvailable(fn, r), priced: knownModel(r.model) }];
      }),
    ) as Record<AiFunction, { provider: string; model: string; ready: boolean; priced: boolean }>,
    budget: { ...limits(), spentTodayUsd: await budget().spentToday(), store: kvKind() },
  };
}

// AI のエラーを、画面に出せる短い日本語にする（会社ごとの違いは HTTP の番号で吸収する）
export function errorMessage(e: unknown): string {
  const status = typeof e === "object" && e !== null && "status" in e ? Number((e as { status: unknown }).status) : NaN;
  if (status === 401 || status === 403) return "AIのAPIキーが正しくありません";
  if (status === 429) return "AIが混み合っています。少し待ってから、もう一度送ってください";
  if (status >= 500) return "AIのサーバーで問題が起きています。少し待ってから、もう一度送ってください";
  if (!Number.isNaN(status)) return `AIのエラー（${status}）`;
  return e instanceof Error ? e.message : "不明なエラー";
}
