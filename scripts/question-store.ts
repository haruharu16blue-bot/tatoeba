// 追加の問題（lib/units/questions/<単元>.json）を読み書きする、スクリプト用の道具

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { UNITS } from "@/lib/catalog";
import type { UnitQuestions } from "@/lib/questions";

export const DIR = "lib/units/questions";

export function load(unitId: string): UnitQuestions {
  const file = `${DIR}/${unitId}.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { unitId, questions: [] };
}

export function save(data: UnitQuestions) {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${DIR}/${data.unitId}.json`, JSON.stringify(data, null, 2) + "\n");
  writeIndex();
}

// 一覧（index.ts）を作り直す。アプリはこの一覧から問題を読む
export function writeIndex() {
  const files = UNITS.filter((u) => existsSync(`${DIR}/${u.id}.json`));
  const ident = (id: string) => id.replace(/[^a-zA-Z0-9]/g, "_");
  writeFileSync(
    `${DIR}/index.ts`,
    [
      "// 追加した問題の一覧。scripts/gen-questions.ts と scripts/import-questions.ts が作り直すので、手で書きかえない",
      'import type { UnitQuestions } from "@/lib/questions";',
      ...files.map((u) => `import ${ident(u.id)} from "./${u.id}.json";`),
      "",
      "export const QUESTIONS: Record<string, UnitQuestions> = {",
      ...files.map((u) => `  "${u.id}": ${ident(u.id)} as UnitQuestions,`),
      "};",
      "",
    ].join("\n"),
  );
}

// 問題に付ける番号（単元ごとに q001, q002 …）
export function nextId(data: UnitQuestions): string {
  const max = data.questions.reduce((m, q) => Math.max(m, Number(q.id.replace(/\D/g, "")) || 0), 0);
  return `q${String(max + 1).padStart(3, "0")}`;
}
