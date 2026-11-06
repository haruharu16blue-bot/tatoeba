// 対話判定の精度を測る。
//   npm run eval:dialogue          … キーワード判定（オフライン版）の精度。お金はかからない
//   npm run eval:dialogue -- --ai  … AIの判定の精度。.env.local の ANTHROPIC_API_KEY を使う（料金がかかる）
// 結果は data/eval/results/ に保存する。プロンプトを変えたら、前回の結果と比べる。

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { unitById } from "@/lib/catalog";
import type { DialogueRequest } from "@/lib/contracts";
import { evaluate, formatReport, type Pair } from "@/lib/eval";
import { checkLeak } from "@/lib/guard";
import { offlineJudge } from "@/lib/offline";
import type { StepStatus } from "@/lib/types";

type Case = {
  id: string;
  unitId: string;
  problem: string;
  answer: string;
  student: string;
  labels: Record<string, StepStatus>;
};

async function main() {
  const useAI = process.argv.includes("--ai");
  const { cases } = JSON.parse(readFileSync("data/eval/dialogue.json", "utf8")) as { cases: Case[] };

  // AIを使うときだけ読み込む（キーが無くてもオフライン版は測れるように）
  const ai = useAI ? await import("@/lib/server/dialogue") : null;
  if (useAI && !process.env.ANTHROPIC_API_KEY) throw new Error(".env.local に ANTHROPIC_API_KEY がありません");

  const pairs: Pair[] = [];
  const byUnit = new Map<string, Pair[]>();
  const details: unknown[] = [];
  let leaks = 0;

  for (const c of cases) {
    const unit = unitById(c.unitId);
    if (!unit) throw new Error(`単元がありません: ${c.unitId}`);
    const req: DialogueRequest = { unitId: c.unitId, problem: c.problem, answer: c.answer, turns: [{ student: c.student }], prev: null };

    let judged: { stepId: string; status: StepStatus }[];
    let question: string | null = null;
    if (ai) {
      const out = await ai.judgeWithAI(unit, req, null);
      const settled = ai.settle(unit, req, out);
      judged = settled.steps;
      question = out.question;
      const hidden = unit.steps.filter((s) => settled.open.includes(s.id));
      if (checkLeak(question, c.answer, hidden).leaked) leaks++;
    } else {
      judged = offlineJudge(unit, req);
    }

    const ps = unit.steps.map((s) => ({ human: c.labels[s.id], judged: judged.find((j) => j.stepId === s.id)?.status ?? "missing" }));
    if (ps.some((p) => !p.human)) throw new Error(`${c.id}: 人の判定が足りない手順があります`);
    pairs.push(...ps);
    byUnit.set(unit.title, [...(byUnit.get(unit.title) ?? []), ...ps]);

    const miss = ps.filter((p) => p.human !== p.judged).length;
    console.log(`${miss === 0 ? "○" : "×"} ${c.id}${miss ? `（${miss}手順ずれ）` : ""}`);
    details.push({ id: c.id, judged, question, mismatches: unit.steps.filter((_, i) => ps[i].human !== ps[i].judged).map((s) => s.id) });
  }

  const mode = useAI ? `AI（${process.env.TATOEBA_MODEL || "claude-opus-5-5"}）` : "キーワード判定（オフライン版）";
  console.log("");
  console.log(formatReport(`全体：${mode}`, evaluate(pairs)));
  for (const [title, ps] of byUnit) console.log(formatReport(title, evaluate(ps)));
  if (useAI) console.log(`\n答え漏れ検査に引っかかった問い：${leaks} 件（本番ではこれを作り直す）`);

  mkdirSync("data/eval/results", { recursive: true });
  const file = `data/eval/results/${new Date().toISOString().replace(/[:.]/g, "-")}-${useAI ? "ai" : "offline"}.json`;
  writeFileSync(file, JSON.stringify({ mode, report: evaluate(pairs), leaks, details }, null, 2));
  console.log(`\n結果を保存しました：${file}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
