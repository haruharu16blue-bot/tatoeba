// 事前に作った解説（scripts/gen-explanations.ts が作り、人が確認して reviewed: true にする）。
// 単元の全手順が確認済みなら、AIを呼ばずにここから解説を組み立てる（料金ゼロ・間違いも防げる）。

import type { ExplainResponse } from "@/lib/contracts";
import type { Unit } from "@/lib/types";
import { EXPLANATIONS } from "@/lib/units/explanations";

export type StepExplanation = {
  // ふつうの説明（1〜2文）
  normal: string;
  // 苦手な人向けの厚い説明（3〜5文）
  detailed: string;
  // 先生・班が内容を確かめたら true にする
  reviewed: boolean;
  model: string;
  generatedAt: string;
};

export type UnitExplanations = { unitId: string; steps: Record<string, StepExplanation> };

export function explanationStatus(unit: Unit, data: Record<string, UnitExplanations> = EXPLANATIONS) {
  const steps = data[unit.id]?.steps ?? {};
  const reviewed = unit.steps.filter((s) => steps[s.id]?.reviewed).length;
  const drafted = unit.steps.filter((s) => steps[s.id]).length;
  return { total: unit.steps.length, drafted, reviewed };
}

// 全手順が確認済みのときだけ組み立てる。苦手な手順は厚い説明にする
export function reviewedExplanation(
  unit: Unit,
  weakSteps: string[],
  data: Record<string, UnitExplanations> = EXPLANATIONS,
): ExplainResponse | null {
  const steps = data[unit.id]?.steps;
  if (!steps || !unit.steps.every((s) => steps[s.id]?.reviewed)) return null;
  return {
    sections: unit.steps.map((s) => ({ stepId: s.id, text: weakSteps.includes(s.id) ? steps[s.id].detailed : steps[s.id].normal })),
  };
}
