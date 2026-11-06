// 料金表（米ドル／100万トークン、入力・出力）。2026-11-06 に各社の公式ページで確認。
// 値上げが決まっているものは、上限の計算が甘くならないよう「上がったあと」の値で持つ。
// 料金が変わったら、ここを直す。

type Price = { input: number; output: number };

export const PRICES: Record<string, Price> = {
  // Anthropic
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  // OpenAI
  "gpt-6-astra": { input: 10, output: 50 },
  "gpt-6.1-sol": { input: 2, output: 10 },
  "gpt-6.1-terra": { input: 1, output: 5 },
  "gpt-6-luna": { input: 0.1, output: 0.5 },
  // Google（4 Argon は 2026-12-01、3.8 Flash は 2027-01-01 から値上げ。上げたあとの値）
  "gemini-4-argon": { input: 4, output: 20 },
  "gemini-3.8-flash": { input: 1.5, output: 7.5 },
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  mock: { input: 0, output: 0 },
};

// 表に無いモデルは、高めに見積もる（上限が効かなくなるのを防ぐ）
const UNKNOWN: Price = { input: 10, output: 50 };

export const knownModel = (model: string) => model in PRICES;

export function costUsd(model: string, usage: { inputTokens: number; outputTokens: number }): number {
  const p = PRICES[model] ?? UNKNOWN;
  return (usage.inputTokens * p.input + usage.outputTokens * p.output) / 1_000_000;
}
