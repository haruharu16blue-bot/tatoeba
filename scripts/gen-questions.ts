// 演習の問題を AI に下書きさせ、lib/units/questions/<単元>.json に保存する。
// 書いたものは reviewed: false（未確認）。確認ページ（/review）で読み、正しければ JSON の reviewed を true にする。
// 確認済みの問題だけが生徒に出る。
//   npm run gen:questions -- --unit japanese-argument --count 10
//   npm run gen:questions -- --unit social-cause-effect --model anthropic:claude-opus-5-5
//   npm run gen:questions -- --unit japanese-argument --model mock   … 仕組みの確認（キー不要）
// 数学・理科・英文法はプログラムで作るので、ふつうは使わない（--allow-generated で使える。答えは必ず人が検算する）

import { z } from "zod";
import { parseRoute, routeFor } from "@/lib/ai/config";
import { unitById } from "@/lib/catalog";
import { samePrompt, validateQuestion, type StoredQuestion } from "@/lib/questions";
import type { Unit } from "@/lib/types";
import { load, nextId, save } from "./question-store";

const Schema = z.object({
  questions: z.array(
    z.object({
      prompt: z.string(),
      options: z.array(z.object({ label: z.string(), mistakeStep: z.string().nullable() })),
    }),
  ),
});

const arg = (flag: string) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const SYSTEM =
  "あなたは高校の先生と一緒に、学習アプリの演習問題を作る係です。" +
  "問題は4択で、正解はちょうど1つ（mistakeStep を null）。誤答は「手順リストのどれか1つをまちがえた生徒が選ぶ答え」にし、" +
  "その手順の ID を mistakeStep に入れます。どの手順のミスか説明できない誤答は作りません。" +
  "教科書・問題集・入試問題・新聞などの文章を写さず、文章や題材はすべて自分で新しく書きます。" +
  "高校生が読める日本語で、前置きや励ましの言葉は書きません。既にある問題と同じものは作りません。";

function mock(unit: Unit, count: number): z.infer<typeof Schema> {
  const stepIds = unit.steps.map((s) => s.id);
  return {
    questions: Array.from({ length: count }, (_, i) => ({
      prompt: `（見本${i + 1}）${unit.title}の練習問題。本番では AI が書き、先生・班が確認します。`,
      options: [
        { label: `正しい答え ${i + 1}`, mistakeStep: null },
        ...stepIds.slice(0, 3).map((id, j) => ({ label: `手順 ${id} をまちがえた答え ${i + 1}-${j + 1}`, mistakeStep: id })),
      ],
    })),
  };
}

async function main() {
  const { runAI } = await import("@/lib/ai");
  const unitId = arg("--unit");
  const unit = unitId ? unitById(unitId) : undefined;
  if (!unit?.ready) throw new Error("--unit で単元IDを指定してください（確認ページ /review に一覧があります）");
  if (unit.makePractice && !process.argv.includes("--allow-generated")) {
    throw new Error(`「${unit.title}」はプログラムで問題を作る単元です。AIで作るなら --allow-generated を付け、答えは必ず人が検算してください`);
  }
  const count = Math.min(30, Math.max(1, Number(arg("--count") ?? 10)));
  const model = arg("--model");
  const route = model ? parseRoute(model) : routeFor("question-gen");

  const data = load(unit.id);
  const existing = [...(unit.bank ?? []).map((p) => p.display), ...data.questions.map((q) => q.prompt)];
  const steps = unit.steps.map((s) => `- ${s.id}: ${s.text}`).join("\n");
  const examples = (unit.bank ?? [])
    .slice(0, 2)
    .map((p) => JSON.stringify({ prompt: p.display, options: p.options }))
    .join("\n");

  const out = await runAI({
    fn: "question-gen",
    userId: "script",
    route,
    system: SYSTEM,
    user:
      `単元：${unit.title}\n出題の指示：${unit.practicePrompt ?? ""}\n\n手順リスト：\n${steps}\n\n` +
      (examples ? `今ある問題の例（形の見本。同じ内容は作らない）：\n${examples}\n\n` : "") +
      `既にある問題文（これと同じものは作らない）：\n${existing.map((t) => `- ${t.slice(0, 40)}`).join("\n")}\n\n` +
      `新しい問題を ${count} 問作ってください。`,
    schema: Schema,
    effort: "high",
    mock: () => mock(unit, count),
  });

  let added = 0;
  const now = new Date().toISOString();
  for (const q of out.questions) {
    const problems = validateQuestion(unit, q);
    if (problems.length > 0) {
      console.log(`× 使えない下書きを捨てました：「${q.prompt.slice(0, 24)}…」 ${problems.join("／")}`);
      continue;
    }
    if (existing.some((t) => samePrompt(t, q.prompt))) {
      console.log(`× 既にある問題と同じなので捨てました：「${q.prompt.slice(0, 24)}…」`);
      continue;
    }
    const stored: StoredQuestion = {
      id: nextId(data),
      prompt: q.prompt,
      options: q.options,
      source: "ai",
      reviewed: false,
      model: `${route.provider}:${route.model}`,
      createdAt: now,
    };
    data.questions.push(stored);
    existing.push(q.prompt);
    added++;
  }
  save(data);
  console.log(`\n○ ${unit.title}：${added}問を下書きしました（未確認）→ lib/units/questions/${unit.id}.json`);
  console.log("確認ページ（/review）で読み、正しい問題は JSON の reviewed を true にしてください。");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
