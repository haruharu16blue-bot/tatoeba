// どの機能に、どの会社のどのモデルを使うか。.env で上書きできる
//   AI_DIALOGUE=openai:gpt-6.1-sol のように「会社:モデル」で書く
//   AI_MOCK=1 にすると、全部の機能が「モック」（キーなしで動く見本の答え）になる
// 初期値は仮。対話は精度測定（npm run eval:dialogue）で3社を比べてから決める

import type { AiFunction, ProviderId, Route } from "./types";

export const DEFAULT_ROUTES: Record<AiFunction, string> = {
  // 対話：説明の判定と問い返し。品質を最優先
  dialogue: "anthropic:claude-sonnet-5-5",
  // 答案の読み取り：画像・書類を読む力と安さ
  scan: "google:gemini-3.8-flash",
  // 解説（確認済みの解説が無いときだけ、その場で書く）
  explain: "google:gemini-3.8-flash",
  // 解説の事前生成：数学の正確さ。人が確認してから使う
  "explain-gen": "google:gemini-4-argon",
  // 問題の下書き（国語・社会など）：文章を書く力と、誤答を手順のミスに対応させる正確さ。人が確認してから使う
  "question-gen": "openai:gpt-6-astra",
};

const ENV_KEYS: Record<AiFunction, string> = {
  dialogue: "AI_DIALOGUE",
  scan: "AI_SCAN",
  explain: "AI_EXPLAIN",
  "explain-gen": "AI_EXPLAIN_GEN",
  "question-gen": "AI_QUESTION_GEN",
};

const PROVIDERS: ProviderId[] = ["anthropic", "openai", "google", "mock"];

export function parseRoute(text: string): Route {
  const i = text.indexOf(":");
  const provider = (i < 0 ? text : text.slice(0, i)).trim() as ProviderId;
  const model = i < 0 ? "" : text.slice(i + 1).trim();
  if (!PROVIDERS.includes(provider)) throw new Error(`知らない会社です: ${provider}（anthropic / openai / google / mock）`);
  if (provider !== "mock" && !model) throw new Error(`モデル名がありません: ${text}`);
  return { provider, model: model || "mock" };
}

export function routeFor(fn: AiFunction, env: Record<string, string | undefined> = process.env): Route {
  if (env.AI_MOCK === "1") return { provider: "mock", model: "mock" };
  return parseRoute(env[ENV_KEYS[fn]] || DEFAULT_ROUTES[fn]);
}

// AI が使えないとき、生徒に簡易版（キーワード判定）を見せるか。本番では 0 にして止める想定
export const offlineFallbackEnabled = (env: Record<string, string | undefined> = process.env) => env.AI_OFFLINE_FALLBACK !== "0";
