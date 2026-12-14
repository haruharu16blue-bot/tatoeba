// 対話判定の精度を、人の判定（data/eval/dialogue.json）と比べて測る。会社・モデルを並べて比べられる。
//   npm run eval:dialogue                                   … キーワード判定（簡易版）。お金はかからない
//   npm run eval:dialogue -- --ai                           … .env の AI_DIALOGUE の設定で測る
//   npm run eval:dialogue -- --model anthropic:claude-sonnet-5-5 --model openai:gpt-6.1-sol --model google:gemini-3.8-flash
//                                                           … 並べて比べる（それぞれの APIキーが要る。料金がかかる）
//   npm run eval:dialogue -- --model mock                   … 仕組みの確認（キー不要）
// 結果は data/eval/results/ に保存する。プロンプトやモデルを変えたら、前回の結果と比べる。

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseRoute, routeFor } from "@/lib/ai/config";
import type { Route } from "@/lib/ai/types";
import { unitById } from "@/lib/catalog";
import type { DialogueRequest } from "@/lib/contracts";
import { evaluate, formatReport, type EvalReport, type Pair } from "@/lib/eval";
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
  // 2回目以降など、問題では正しく解けている手順（アプリと同じく印を付けてAIに渡す）
  solved?: string[];
};

const argValues = (flag: string) => process.argv.flatMap((a, i) => (a === flag && process.argv[i + 1] ? [process.argv[i + 1]] : []));

async function runOne(cases: Case[], route: Route | null) {
  // AIを使うときだけ読み込む（キーが無くても簡易版は測れるように）
  const ai = route ? await import("@/lib/server/dialogue") : null;
  const pairs: Pair[] = [];
  const byUnit = new Map<string, Pair[]>();
  const details: unknown[] = [];
  let leaks = 0;

  for (const c of cases) {
    const unit = unitById(c.unitId);
    if (!unit) throw new Error(`単元がありません: ${c.unitId}`);
    const req: DialogueRequest = { unitId: c.unitId, problem: c.problem, answer: c.answer, turns: [{ student: c.student }], prev: null, solved: c.solved };

    let judged: { stepId: string; status: StepStatus }[];
    let question: string | null = null;
    if (ai && route) {
      const out = await ai.judgeWithAI(unit, req, null, { userId: "eval", route });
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
    console.log(`  ${miss === 0 ? "○" : "×"} ${c.id}${miss ? `（${miss}手順ずれ）` : ""}`);
    details.push({ id: c.id, judged, question, mismatches: unit.steps.filter((_, i) => ps[i].human !== ps[i].judged).map((s) => s.id) });
  }
  return { report: evaluate(pairs), byUnit, details, leaks };
}

async function main() {
  const { cases } = JSON.parse(readFileSync("data/eval/dialogue.json", "utf8")) as { cases: Case[] };

  const models = argValues("--model").map(parseRoute);
  const routes: (Route | null)[] = models.length > 0 ? models : process.argv.includes("--ai") ? [routeFor("dialogue")] : [null];

  const results: { name: string; report: EvalReport; leaks: number; details: unknown[] }[] = [];
  for (const route of routes) {
    const name = route ? `${route.provider}:${route.model}` : "キーワード判定（簡易版）";
    console.log(`\n■ ${name}`);
    const r = await runOne(cases, route);
    console.log(formatReport(`全体：${name}`, r.report));
    for (const [title, ps] of r.byUnit) console.log(formatReport(title, evaluate(ps)));
    if (route) console.log(`  答え漏れ検査に引っかかった問い：${r.leaks} 件（本番ではこれを作り直す）`);
    results.push({ name, report: r.report, leaks: r.leaks, details: r.details });
  }

  if (results.length > 1) {
    // 並べて比べる。いちばん大事なのは「抜けの見逃し」が少ないこと（生徒の抜けを素通りさせない）
    console.log("\n■ 比較（抜けの見逃しが少ない順）");
    const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
    for (const r of [...results].sort((a, b) => a.report.falseSaid - b.report.falseSaid || b.report.accuracy - a.report.accuracy)) {
      console.log(
        `  ${r.name.padEnd(36)} 見逃し ${r.report.falseSaid}件  聞き返しすぎ ${r.report.falseMissing}件  一致率 ${pct(r.report.accuracy)}  κ ${r.report.kappa.toFixed(2)}  答え漏れ ${r.leaks}件`,
      );
    }
  }

  mkdirSync("data/eval/results", { recursive: true });
  const file = `data/eval/results/${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify({ results }, null, 2));
  console.log(`\n結果を保存しました：${file}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
