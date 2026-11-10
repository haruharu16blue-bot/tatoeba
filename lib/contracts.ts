// AIを呼ぶAPIの入出力の約束。
// 入力は zod で検査する（ブラウザから来たものは信用しない）。型は検査の形から作る。

import { z } from "zod";
import type { StepStatus } from "@/lib/types";

const id = z.string().min(1).max(64);
const text = (max: number) => z.string().max(max);
const Status = z.enum(["said", "vague", "missing"]);

// POST /api/explain  手順リストの順に解説する
// mode "review"（たしかめる）：苦手な手順を厚めに / "intro"（はじめて学ぶ）：例題を全手順ていねいに
// "sample"：説明を書くときの見本（生徒が友達に説明する口調。例題で）。sections に1つだけ返す
export const ExplainRequest = z.object({
  unitId: id,
  weakSteps: z.array(id).max(20),
  mode: z.enum(["review", "intro", "sample"]).optional(),
});
export type ExplainRequest = z.infer<typeof ExplainRequest>;
// 解説の1手順。AIが書いた解説は「やること・式・なぜ・よくあるまちがい」に分けて返す（画面は3段で見せる）。
// text はそれらをつないだ文（質問AIに画面の中身として渡す・分けていない解説との互換のため）
export type ExplainSection = {
  stepId: string;
  text: string;
  do?: string; // その手順でやること（1文）
  calc?: string; // 例題での式の変化（式だけ）
  why?: string; // なぜそうするか（たたんでおく）
  pitfall?: string; // よくあるまちがい（苦手な手順だけ）
};
export type ExplainResponse = {
  sections: ExplainSection[];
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
  // この回の問題で正しくできていた手順。説明は短くても「言えた」にする
  solved: z.array(id).max(20).optional(),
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

// POST /api/ask  いつでも質問できるAI。言葉や考え方には答えるが、いま解いている問題の答えは言わない
export const AskRequest = z.object({
  unitId: id,
  question: text(300).min(1),
  // 画面にいま出ている内容（例題・手順・解説など）。何について聞いているかをAIが分かるように
  screen: text(3000),
  // いま解いている問題とその答え。答えはAIに渡さず、答え漏れの検査だけに使う
  problem: text(1000).optional(),
  answer: text(300).optional(),
  history: z.array(z.object({ q: text(300), a: text(1000) })).max(6),
});
export type AskRequest = z.infer<typeof AskRequest>;
export type AskResponse = { answer: string; blocked: boolean };

// APIが使えないときに返す印
export type NotImplemented = { notImplemented: true };
