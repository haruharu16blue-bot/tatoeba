// 教科と単元の一覧。単元を増やすときはここに足す。
// 中身が試作の単元は draft: true にしておくと、画面に「試作」と出る。

import { GLOSSARY } from "@/lib/glossary";
import { validateQuestion } from "@/lib/questions";
import { SKILLS } from "@/lib/skills";
import type { Subject, Unit } from "@/lib/types";
import { chemEquation } from "@/lib/units/chem-equation";
import { essayGist } from "@/lib/units/essay-gist";
import { historyCause } from "@/lib/units/history-cause";
import { linearEquation } from "@/lib/units/linear-equation";
import { linearFunction } from "@/lib/units/linear-function";
import { MATH1 } from "@/lib/units/math/math1";
import { MATH2 } from "@/lib/units/math/math2";
import { MATHA } from "@/lib/units/math/mathA";
import { MATHB } from "@/lib/units/math/mathB";
import { MATH3, MATHC } from "@/lib/units/math/mathC3";
import { ENGLISH_HS, SOCIAL_HS } from "@/lib/units/hs/english-social";
import { INFORMATION } from "@/lib/units/hs/information";
import { SCIENCE_HS } from "@/lib/units/hs/science";
import { presentPerfect } from "@/lib/units/present-perfect";
import { quadratic } from "@/lib/units/quadratic";
import { QUESTIONS } from "@/lib/units/questions";

export const SUBJECTS: Subject[] = [
  { id: "math", name: "数学" },
  { id: "english", name: "英語" },
  { id: "science", name: "理科" },
  { id: "japanese", name: "国語" },
  { id: "social", name: "社会" },
  { id: "information", name: "情報" },
];

// 数学は科目（course）ごとに並べる。表示の順もこの順
export const MATH_COURSES = ["中学の復習", "数学I", "数学A", "数学II", "数学B", "数学C", "数学III"];

export const UNITS: Unit[] = [
  { ...linearEquation, course: "中学の復習" },
  { ...linearFunction, course: "中学の復習" },
  { ...quadratic, course: "数学I" },
  ...MATH1,
  ...MATHA,
  ...MATH2,
  ...MATHB,
  ...MATHC,
  ...MATH3,
  presentPerfect,
  ...ENGLISH_HS,
  chemEquation,
  ...SCIENCE_HS,
  essayGist,
  historyCause,
  ...SOCIAL_HS,
  ...INFORMATION,
];

export const unitById = (id: string) => UNITS.find((u) => u.id === id);

// ホームの検索：単元名にふくまれるか、用語一覧の言葉なら、その言葉を習う単元を出す
export function searchUnits(query: string): { unit: Unit; via: string | null }[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out = new Map<string, { unit: Unit; via: string | null }>();
  for (const u of UNITS) if (u.ready && u.title.toLowerCase().includes(q)) out.set(u.id, { unit: u, via: null });
  for (const t of GLOSSARY) {
    if (!t.unit || out.has(t.unit)) continue;
    if (![t.term, ...(t.aka ?? [])].some((w) => w.toLowerCase().includes(q))) continue;
    const u = unitById(t.unit);
    if (u?.ready) out.set(u.id, { unit: u, via: t.term });
  }
  return [...out.values()].slice(0, 12);
}
export const subjectName = (id: string) => SUBJECTS.find((s) => s.id === id)?.name ?? "";
export const stepOf = (unit: Unit, stepId: string) => unit.steps.find((s) => s.id === stepId);

// データの食い違いは、起動時ではなくテストで見つける（lib/catalog.test.ts）
export function catalogProblems(): string[] {
  const problems: string[] = [];
  const skillIds = new Set(SKILLS.map((s) => s.id));
  const unitIds = new Set<string>();
  for (const u of UNITS) {
    if (unitIds.has(u.id)) problems.push(`単元IDが重複: ${u.id}`);
    unitIds.add(u.id);
    if (!u.ready) continue;
    const stepIds = new Set(u.steps.map((s) => s.id));
    for (const s of u.steps) if (!skillIds.has(s.skill)) problems.push(`${u.id}/${s.id}: 未登録のスキル ${s.skill}`);
    for (const q of u.diagnostic) {
      if (q.options.filter((o) => o.mistakeStep === null).length !== 1) problems.push(`${u.id}: 正解が1つでない診断問題「${q.prompt.slice(0, 20)}」`);
      for (const o of q.options) if (o.mistakeStep && !stepIds.has(o.mistakeStep)) problems.push(`${u.id}: 存在しない手順 ${o.mistakeStep}`);
    }
    for (const p of u.bank ?? []) for (const msg of validateQuestion(u, { prompt: p.display, options: p.options })) problems.push(`${u.id}: 用意済みの問題「${p.display.slice(0, 20)}」：${msg}`);
    for (const q of QUESTIONS[u.id]?.questions ?? []) for (const msg of validateQuestion(u, q)) problems.push(`${u.id}: 追加の問題 ${q.id}：${msg}`);
    if (!u.makePractice && (u.bank?.length ?? 0) === 0 && !(QUESTIONS[u.id]?.questions ?? []).some((q) => q.reviewed)) {
      problems.push(`${u.id}: 演習がない`);
    }
  }
  return problems;
}
