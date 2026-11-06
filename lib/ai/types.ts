// AI 接続の共通の型。会社（プロバイダー）が違っても、同じ形で呼べるようにする

import type { z } from "zod";

// AI を使う機能。機能ごとに、使う会社とモデルを .env で選べる
export type AiFunction = "dialogue" | "scan" | "explain" | "explain-gen" | "question-gen";

export type ProviderId = "anthropic" | "openai" | "google" | "mock";

export type Route = { provider: ProviderId; model: string };

export type Image = { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif" };

export type Effort = "low" | "medium" | "high";

export type JsonRequest<S extends z.ZodType> = {
  system: string;
  user: string;
  schema: S;
  image?: Image;
  effort?: Effort;
};

export type Usage = { inputTokens: number; outputTokens: number };

export type JsonResult<T> = { data: T; usage: Usage; model: string };

export interface Provider {
  id: Exclude<ProviderId, "mock">;
  // API キーが設定されているか
  ready(): boolean;
  generateJson<S extends z.ZodType>(model: string, req: JsonRequest<S>): Promise<JsonResult<z.infer<S>>>;
}

// 利用上限に達したとき
export class LimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LimitError";
  }
}
