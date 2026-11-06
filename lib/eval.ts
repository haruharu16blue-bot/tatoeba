// 対話判定の精度を、人の判定と比べて数える（企画シート p.13「人の判定と比べて精度を確かめる」）。
// 計算だけを置き、AIを呼ぶ部分は scripts/eval-dialogue.ts にある。

import type { StepStatus } from "@/lib/types";

export const STATUSES: StepStatus[] = ["said", "vague", "missing"];

export type Pair = { human: StepStatus; judged: StepStatus };

export type EvalReport = {
  steps: number;
  // 3段階がぴったり合った割合
  accuracy: number;
  // 「言えた / 言えていない」の2段階で合った割合
  binaryAccuracy: number;
  // 偶然の一致を差し引いた一致度（1=完全一致、0=偶然と同じ）
  kappa: number;
  // 人は「言えていない」のに、AIが「言えた」にした数。生徒の抜けを見逃すので一番困る
  falseSaid: number;
  // 人は「言えた」のに、AIが「言えていない」にした数。しつこく聞き返すことになる
  falseMissing: number;
  confusion: Record<StepStatus, Record<StepStatus, number>>;
};

export function evaluate(pairs: Pair[]): EvalReport {
  const confusion = Object.fromEntries(STATUSES.map((h) => [h, Object.fromEntries(STATUSES.map((j) => [j, 0]))])) as EvalReport["confusion"];
  for (const p of pairs) confusion[p.human][p.judged]++;

  const n = pairs.length || 1;
  const agree = pairs.filter((p) => p.human === p.judged).length;
  const binary = pairs.filter((p) => (p.human === "said") === (p.judged === "said")).length;

  // Cohen の κ
  const pe = STATUSES.reduce((sum, s) => {
    const h = pairs.filter((p) => p.human === s).length / n;
    const j = pairs.filter((p) => p.judged === s).length / n;
    return sum + h * j;
  }, 0);
  const po = agree / n;
  const kappa = pe === 1 ? 1 : (po - pe) / (1 - pe);

  return {
    steps: pairs.length,
    accuracy: po,
    binaryAccuracy: binary / n,
    kappa,
    falseSaid: pairs.filter((p) => p.human !== "said" && p.judged === "said").length,
    falseMissing: pairs.filter((p) => p.human === "said" && p.judged !== "said").length,
    confusion,
  };
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;

export function formatReport(label: string, r: EvalReport): string {
  const rows = STATUSES.map((h) => `  人=${h.padEnd(7)} → ${STATUSES.map((j) => `${j}:${r.confusion[h][j]}`).join("  ")}`);
  return [
    `■ ${label}（手順 ${r.steps} 件）`,
    `  3段階の一致率 ${pct(r.accuracy)} ／ 言えた・言えていないの一致率 ${pct(r.binaryAccuracy)} ／ κ ${r.kappa.toFixed(2)}`,
    `  抜けの見逃し（人=言えていない → 判定=言えた） ${r.falseSaid} 件`,
    `  言えたのに聞き返し（人=言えた → 判定=言えていない） ${r.falseMissing} 件`,
    ...rows,
  ].join("\n");
}
