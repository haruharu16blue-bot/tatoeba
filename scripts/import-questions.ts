// 先生・班が表計算ソフトで作った問題（CSV）を取り込む。
//   npm run import:questions -- data/questions-template.csv
//   npm run import:questions -- 問題.csv --dry-run   … 検査だけして、保存しない
// 表の書き方は data/questions-template.csv を見本にする（1行目の見出しはそのまま使う）。
// 取り込んだ問題は、作った人が確かめた扱いで reviewed: true になる。おかしい行は理由を出して飛ばす。

import { readFileSync } from "node:fs";
import { unitById } from "@/lib/catalog";
import { csvRecords } from "@/lib/csv";
import { samePrompt, validateQuestion, type StoredQuestion } from "@/lib/questions";
import type { Choice } from "@/lib/types";
import { load, nextId, save } from "./question-store";
import type { UnitQuestions } from "@/lib/questions";

const COL = {
  unit: "単元ID",
  prompt: "問題文",
  correct: "正解",
  wrong: (n: number) => `誤答${n}`,
  step: (n: number) => `誤答${n}の手順ID`,
};

function main() {
  const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (!file) throw new Error("取り込む CSV ファイルを指定してください（例：npm run import:questions -- 問題.csv）");
  const dryRun = process.argv.includes("--dry-run");

  const records = csvRecords(readFileSync(file, "utf8"));
  const touched = new Map<string, UnitQuestions>();
  const now = new Date().toISOString();
  let ok = 0;
  let ng = 0;

  for (const { line, values } of records) {
    const fail = (msg: string) => {
      ng++;
      console.log(`× ${line}行目：${msg}`);
    };
    const unit = unitById(values[COL.unit]);
    if (!unit?.ready) {
      fail(`単元ID「${values[COL.unit]}」がありません（確認ページ /review の単元名の下に書いてあります）`);
      continue;
    }
    const options: Choice[] = [{ label: values[COL.correct], mistakeStep: null }];
    for (let n = 1; n <= 4; n++) {
      const label = values[COL.wrong(n)] ?? "";
      if (!label) continue;
      options.push({ label, mistakeStep: values[COL.step(n)] || "（空）" });
    }
    const q = { prompt: values[COL.prompt] ?? "", options };
    const problems = validateQuestion(unit, q);
    if (problems.length > 0) {
      fail(problems.join("／"));
      continue;
    }

    const data = touched.get(unit.id) ?? load(unit.id);
    const exists = [...(unit.bank ?? []).map((p) => p.display), ...data.questions.map((x) => x.prompt)].some((t) => samePrompt(t, q.prompt));
    if (exists) {
      fail("同じ問題文がすでにあります");
      continue;
    }
    const stored: StoredQuestion = { id: nextId(data), ...q, source: "teacher", reviewed: true, createdAt: now };
    data.questions.push(stored);
    touched.set(unit.id, data);
    ok++;
    console.log(`○ ${line}行目：${unit.title} に ${stored.id} として追加`);
  }

  if (!dryRun) for (const data of touched.values()) save(data);
  console.log(`\n${dryRun ? "【検査だけ】" : ""}取り込み ${ok}問・飛ばした行 ${ng}行`);
  if (ng > 0) process.exitCode = 1;
}

try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
