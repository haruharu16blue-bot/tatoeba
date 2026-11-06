import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

// APIキーはサーバ側の環境変数だけに置く。ブラウザには絶対に渡さない。
export const hasKey = () => Boolean(process.env.ANTHROPIC_API_KEY);

export const MODEL = process.env.TATOEBA_MODEL || "claude-opus-5-5";

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

export type Image = { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" };

// JSONの形を固定してAIを呼ぶ。安全判定で断られたときは別モデルに回す（server-side fallback）。
export async function callJson<S extends z.ZodType>(opts: {
  // ログに出す呼び出し名（どのAPIがどれだけ使っているか見るため）
  name: string;
  system: string;
  user: string;
  schema: S;
  image?: Image;
  effort?: "low" | "medium" | "high";
}): Promise<z.infer<S>> {
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (opts.image) {
    content.push({
      type: "image",
      source: { type: "base64", media_type: opts.image.mediaType, data: opts.image.base64 },
    });
  }
  content.push({ type: "text", text: opts.user });

  const started = Date.now();
  const res = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: opts.system,
    messages: [{ role: "user", content }],
    output_config: {
      effort: opts.effort ?? "medium",
      format: betaZodOutputFormat(opts.schema),
    },
  });
  // 料金の見積もりに使う。生徒の文章や画像は出さない
  console.log(
    JSON.stringify({
      event: "ai",
      name: opts.name,
      model: res.model,
      stop: res.stop_reason,
      inputTokens: res.usage.input_tokens,
      outputTokens: res.usage.output_tokens,
      ms: Date.now() - started,
    }),
  );
  if (res.stop_reason === "refusal") throw new Error("AIが返事をしませんでした。書き方を変えて、もう一度送ってください");
  if (!res.parsed_output) throw new Error("AIの返事を読み取れませんでした。もう一度送ってください");
  return res.parsed_output as z.infer<S>;
}

// APIの失敗を、画面に出せる短い日本語にする
export function errorMessage(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "APIキーが正しくありません";
  if (e instanceof Anthropic.RateLimitError) return "AIが混み合っています。少し待ってから、もう一度送ってください";
  if (e instanceof Anthropic.APIConnectionError) return "AIにつながりませんでした。通信を確認してください";
  if (e instanceof Anthropic.APIError) return `AIのエラー（${e.status}）`;
  return (e as Error).message ?? "不明なエラー";
}
