import "server-only";

// Google（Gemini）。公式 SDK（@google/genai）で、JSON Schema を渡して JSON で返させる。
// キーは GEMINI_API_KEY。無料枠は送った内容が製品改善に使われるので、生徒のデータを送るときは有料枠で使う。

import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import type { Effort, JsonRequest, JsonResult, Provider } from "../types";

let client: GoogleGenAI | null = null;
const getClient = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));

const LEVEL: Record<Effort, ThinkingLevel> = {
  low: ThinkingLevel.LOW,
  medium: ThinkingLevel.MEDIUM,
  high: ThinkingLevel.HIGH,
};

export const google: Provider = {
  id: "google",
  ready: () => Boolean(process.env.GEMINI_API_KEY),
  async generateJson<S extends z.ZodType>(model: string, req: JsonRequest<S>): Promise<JsonResult<z.infer<S>>> {
    const parts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[] = [];
    if (req.image) parts.push({ inlineData: { mimeType: req.image.mediaType, data: req.image.base64 } });
    parts.push({ text: req.user });

    const res = await getClient().models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction: req.system,
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(req.schema),
        thinkingConfig: { thinkingLevel: LEVEL[req.effort ?? "medium"] },
      },
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(res.text ?? "");
    } catch {
      throw new Error("AIの返事を読み取れませんでした。もう一度送ってください");
    }
    const checked = req.schema.safeParse(parsed);
    if (!checked.success) throw new Error("AIの返事の形が正しくありませんでした。もう一度送ってください");

    const u = res.usageMetadata;
    return {
      data: checked.data as z.infer<S>,
      // 考えた分（thoughts）も出力として課金される
      usage: { inputTokens: u?.promptTokenCount ?? 0, outputTokens: (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0) },
      model: res.modelVersion ?? model,
    };
  },
};
