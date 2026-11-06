import "server-only";

// OpenAI（GPT）。公式 SDK の Responses API で、JSON の形（Zod）を決めて呼ぶ。

import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { ResponseInputContent } from "openai/resources/responses/responses";
import type { z } from "zod";
import type { JsonRequest, JsonResult, Provider } from "../types";

let client: OpenAI | null = null;
const getClient = () => (client ??= new OpenAI());

export const openai: Provider = {
  id: "openai",
  ready: () => Boolean(process.env.OPENAI_API_KEY),
  async generateJson<S extends z.ZodType>(model: string, req: JsonRequest<S>): Promise<JsonResult<z.infer<S>>> {
    const content: ResponseInputContent[] = [{ type: "input_text", text: req.user }];
    if (req.image) {
      content.unshift({ type: "input_image", image_url: `data:${req.image.mediaType};base64,${req.image.base64}`, detail: "high" });
    }

    const res = await getClient().responses.parse({
      model,
      instructions: req.system,
      input: [{ role: "user", content }],
      reasoning: { effort: req.effort ?? "medium" },
      text: { format: zodTextFormat(req.schema, "result") },
    });
    if (!res.output_parsed) throw new Error("AIの返事を読み取れませんでした。もう一度送ってください");
    return {
      data: res.output_parsed as z.infer<S>,
      usage: { inputTokens: res.usage?.input_tokens ?? 0, outputTokens: res.usage?.output_tokens ?? 0 },
      model: res.model,
    };
  },
};
