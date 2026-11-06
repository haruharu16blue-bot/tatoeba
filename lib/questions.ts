// 追加の問題（AIの下書き・先生や班が表で作ったもの）の形と検査。
// 保存先は lib/units/questions/<単元>.json。reviewed: true の問題だけが生徒に出る。

import type { Choice, Practice, Unit } from "@/lib/types";
import { QUESTIONS } from "@/lib/units/questions";

export type StoredQuestion = {
  id: string;
  prompt: string;
  options: Choice[];
  // ai＝AIの下書き／teacher＝先生・班が表で作った
  source: "ai" | "teacher";
  // 先生・班が内容を確かめたら true（表から取り込んだ問題は、作った人が確かめた扱いで true）
  reviewed: boolean;
  model?: string;
  createdAt: string;
};

export type UnitQuestions = { unitId: string; questions: StoredQuestion[] };

const norm = (s: string) => s.normalize("NFKC").replace(/\s+/g, "");

// 問題が「診断に使える形」になっているか。問題があれば理由を返す（空なら合格）
export function validateQuestion(unit: Unit, q: { prompt: string; options: Choice[] }): string[] {
  const problems: string[] = [];
  const stepIds = new Set(unit.steps.map((s) => s.id));
  if (!q.prompt.trim()) problems.push("問題文が空です");
  if (q.options.length < 3 || q.options.length > 5) problems.push("選択肢は3〜5個にしてください");
  const correct = q.options.filter((o) => o.mistakeStep === null);
  if (correct.length !== 1) problems.push(`正解がちょうど1つになっていません（${correct.length}個）`);
  for (const o of q.options) {
    if (!o.label.trim()) problems.push("空の選択肢があります");
    if (o.mistakeStep !== null && !stepIds.has(o.mistakeStep)) {
      problems.push(`誤答「${o.label}」の手順ID「${o.mistakeStep}」がこの単元にありません（使えるID：${[...stepIds].join(", ")}）`);
    }
  }
  if (new Set(q.options.map((o) => norm(o.label))).size !== q.options.length) problems.push("同じ選択肢があります");
  return problems;
}

// 同じ問題がすでにあるか（問題文で比べる）
export const samePrompt = (a: string, b: string) => norm(a) === norm(b);

// 生徒に出してよい追加問題（確認済みだけ）
export function reviewedPractice(unitId: string, data: Record<string, UnitQuestions> = QUESTIONS): Practice[] {
  return (data[unitId]?.questions ?? [])
    .filter((q) => q.reviewed)
    .map((q) => ({ display: q.prompt, answer: q.options.find((o) => o.mistakeStep === null)!.label, options: q.options }));
}

export function questionStatus(unitId: string, data: Record<string, UnitQuestions> = QUESTIONS) {
  const qs = data[unitId]?.questions ?? [];
  return { total: qs.length, reviewed: qs.filter((q) => q.reviewed).length };
}
