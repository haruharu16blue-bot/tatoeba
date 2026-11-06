// AIを呼ぶAPIの入出力の約束。
// 入力は zod で検査する（ブラウザから来たものは信用しない）。型は検査の形から作る。

import { z } from "zod";
import type { StepStatus } from "@/lib/types";

const id = z.string().min(1).max(64);
const text = (max: number) => z.string().max(max);
const Status = z.enum(["said", "vague", "missing"]);

// POST /api/explain  苦手な手順を厚めに、手順リストの順に解説する
export const ExplainRequest = z.object({
  unitId: id,
  weakSteps: z.array(id).max(20),
});
export type ExplainRequest = z.infer<typeof ExplainRequest>;
export type ExplainResponse = {
  sections: { stepId: string; text: string }[];
};

// POST /api/dialogue  説明を手順ごとに判定し、抜けを1つだけ問いで返す。答えは言わない
export const DialogueTurn = z.object({ student: text(1000).min(1), question: text(1000).optional() });
export type DialogueTurn = z.infer<typeof DialogueTurn>;
export const DialogueRequest = z.object({
  unitId: id,
  problem: text(2000).min(1),
  answer: text(300).min(1), // 答え漏れ検査に使う。AIには渡さない
  turns: z.array(DialogueTurn).min(1).max(8),
  prev: z.array(z.object({ stepId: id, status: Status })).max(20).nullable(),
});
export type DialogueRequest = z.infer<typeof DialogueRequest>;
export type DialogueResponse = {
  steps: { stepId: string; status: StepStatus }[];
  focus: string | null;
  question: string;
  blocked: number; // 答え漏れ検査で作り直した回数
};

// POST /api/scan  答案の写真から、問題と採点記号を読み取る
export const ScanRequest = z.object({
  // 縮小後の画像で十分。Vercel の受け取り上限（4.5MB）に収まるよう、base64 で約4MBまで
  imageBase64: z.string().min(100).max(4_000_000),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
  checkMeans: z.enum(["correct", "wrong"]),
});
export type ScanRequest = z.infer<typeof ScanRequest>;
export type ScanResponse = {
  items: {
    problem: string;
    mark: "circle" | "cross" | "check" | "none";
    correct: boolean;
    unitId: string | null;
    stepId: string | null;
  }[];
};

// POST /api/trend  プログラムが数えた結果を、文章にするだけ
export const TrendRequest = z.object({
  tally: z
    .array(z.object({ unitTitle: text(100), stepText: text(200), skillName: text(100), count: z.number().int().min(0).max(100000) }))
    .max(50),
});
export type TrendRequest = z.infer<typeof TrendRequest>;
export type TrendResponse = {
  summary: string;
};

// APIが使えないときに返す印
export type NotImplemented = { notImplemented: true };
