import "server-only";

// Anthropic（Claude）。公式 SDK で、JSON の形を決めて呼ぶ。
// 安全判定で断られたときは、サーバー側で別モデルに回す（server-side fallback）。

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import type { JsonRequest, JsonResult, Provider } from "../types";

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

export const anthropic: Provider = {
  id: "anthropic",
  ready: () => Boolean(process.env.ANTHROPIC_API_KEY),
  async generateJson<S extends z.ZodType>(model: string, req: JsonRequest<S>): Promise<JsonResult<z.infer<S>>> {
    const content: Anthropic.Beta.BetaContentBlockParam[] = [];
    if (req.image) {
      content.push({ type: "image", source: { type: "base64", media_type: req.image.mediaType, data: req.image.base64 } });
    }
    content.push({ type: "text", text: req.user });

    const res = await getClient().beta.messages.parse({
      model,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: req.system,
      messages: [{ role: "user", content }],
      output_config: { effort: req.effort ?? "medium", format: betaZodOutputFormat(req.schema) },
    });
    if (res.stop_reason === "refusal") throw new Error("AIが返事をしませんでした。書き方を変えて、もう一度送ってください");
    if (!res.parsed_output) throw new Error("AIの返事を読み取れませんでした。もう一度送ってください");
    return {
      data: res.parsed_output as z.infer<S>,
      usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens },
      model: res.model,
    };
  },
};
