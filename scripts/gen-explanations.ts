// 解説を前もって AI に書かせ、lib/units/explanations/<単元>.json に保存する。
// 書いたものは reviewed: false（未確認）。先生・班が読んで正しければ true に直す。
// 単元の全手順が true になると、アプリはその単元で AI を呼ばずにこの解説を使う。
//   npm run gen:explanations                    … 全単元（確認済みの手順は上書きしない）
//   npm run gen:explanations -- --unit math-quadratic
//   npm run gen:explanations -- --model openai:gpt-6-astra   … 使うモデルを変える
//   npm run gen:explanations -- --model mock                 … 仕組みの確認（キー不要）

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { parseRoute, routeFor } from "@/lib/ai/config";
import { UNITS } from "@/lib/catalog";
import type { UnitExplanations } from "@/lib/explanations";
import { TERM_RULE } from "@/lib/glossary";
import { labelSteps, STEP_NAME_RULE } from "@/lib/stepLabel";
import type { Unit } from "@/lib/types";

const DIR = "lib/units/explanations";

const Schema = z.object({
  steps: z.array(z.object({ stepId: z.string(), normal: z.string(), detailed: z.string() })),
});

const arg = (flag: string) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const SYSTEM =
  "あなたは高校の教科書の解説を書く係です。与えられた単元の手順リストの順に、例題を1手順ずつ解いて見せる解説を書きます。" +
  "各手順について2種類書きます。normal：1〜2文で簡潔に。detailed：その手順が苦手な生徒向けに、なぜそうするのか・よくある間違いを含めて3〜5文。" +
  STEP_NAME_RULE +
  TERM_RULE +
  "手順を足したり順番を変えたりしない。数式は x² や √ などの記号で書き、LaTeX は使わない。" +
  "前置き・まとめ・励ましの言葉は書かず、教科書のように淡々と書く。計算は必ず検算する。";

function mock(unit: Unit): z.infer<typeof Schema> {
  return {
    steps: unit.steps.map((s) => ({
      stepId: s.id,
      normal: `${s.text}。`,
      detailed: `${s.text}。（見本の文：本番では AI が書き、先生・班が確認します）ヒント：${s.fallbackQuestion}`,
    })),
  };
}

async function main() {
  const { runAI } = await import("@/lib/ai");
  const model = arg("--model");
  const route = model ? parseRoute(model) : routeFor("explain-gen");
  const only = arg("--unit");
  const units = UNITS.filter((u) => u.ready && (!only || u.id === only));
  if (units.length === 0) throw new Error(`単元がありません: ${only}`);
  mkdirSync(DIR, { recursive: true });

  for (const unit of units) {
    const file = `${DIR}/${unit.id}.json`;
    const prev: UnitExplanations = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { unitId: unit.id, steps: {} };
    const todo = unit.steps.filter((s) => !prev.steps[s.id]?.reviewed);
    if (todo.length === 0) {
      console.log(`− ${unit.title}：全手順が確認済みなので飛ばします`);
      continue;
    }

    const list = unit.steps.map((s) => `- ${s.id}: ${s.text}`).join("\n");
    const out = await runAI({
      fn: "explain-gen",
      userId: "script",
      route,
      system: SYSTEM,
      user: `単元：${unit.title}\n例題：${unit.example ?? ""}\n\n手順リスト：\n${list}\n\n各手順の stepId ごとに normal と detailed を返してください。`,
      schema: Schema,
      effort: "high",
      mock: () => mock(unit),
    });

    const now = new Date().toISOString();
    const name = `${route.provider}:${route.model}`;
    for (const s of todo) {
      const got = out.steps.find((x) => x.stepId === s.id);
      if (!got) continue;
      prev.steps[s.id] = { normal: labelSteps(unit, got.normal), detailed: labelSteps(unit, got.detailed), reviewed: false, model: name, generatedAt: now };
    }
    writeFileSync(file, JSON.stringify(prev, null, 2) + "\n");
    console.log(`○ ${unit.title}：${todo.length}手順を書きました（未確認）→ ${file}`);
  }

  // 一覧（index.ts）を作り直す
  const files = UNITS.filter((u) => existsSync(`${DIR}/${u.id}.json`));
  const ident = (id: string) => id.replace(/[^a-zA-Z0-9]/g, "_");
  writeFileSync(
    `${DIR}/index.ts`,
    [
      "// 事前に作った解説の一覧。scripts/gen-explanations.ts が作り直すので、手で書きかえない",
      'import type { UnitExplanations } from "@/lib/explanations";',
      ...files.map((u) => `import ${ident(u.id)} from "./${u.id}.json";`),
      "",
      "export const EXPLANATIONS: Record<string, UnitExplanations> = {",
      ...files.map((u) => `  "${u.id}": ${ident(u.id)},`),
      "};",
      "",
    ].join("\n"),
  );
  console.log(`\n確認ページ（/review）で読んで、正しければ JSON の reviewed を true にしてください。`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
