// 数学の単元を短く書くための道具。
// 手順は [ID, 手順, 力, 用意済みの問い, 判定用の言葉]。
// 問題は「作り方」（gens）で書く。1つの作り方が1つの型で、数字は毎回変わる。
//   ・診断：作り方を1つずつ使って、型ごとに1問（型が同じなので難しさがそろう）
//   ・練習：作り方を1つ選んで1問
// 作り方は { 問題, 正解, 誤答と「どの手順のミスか」 } を返す。選択肢が重なったら null を返すか、作り直しになる。

import { pick, seeded, shuffle } from "@/lib/rng";
import type { Figure } from "@/lib/figure";
import type { Choice, DiagnosticQuestion, Practice, Rng, SubjectId, Unit } from "@/lib/types";

type StepDef = [id: string, text: string, skill: string, fallbackQuestion: string, keywords: string[]];
// fig：問題の図（問題に書いてあることだけを描く。答えは「?」）
export type QuestionDef = { q: string; a: string; w: [label: string, stepId: string][]; fig?: Figure };
export type Gen = (rng: Rng) => QuestionDef | null;

// 書きやすさのため半角の - で書き、表示用の − に直す
const m = (s: string) => s.replace(/-/g, "−");
const norm = (s: string) => s.replace(/\s+/g, "");
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// 作り方から1問作る。選択肢が重なる・足りないときは作り直す
export function build(gen: Gen, rng: Rng): DiagnosticQuestion {
  for (let i = 0; i < 500; i++) {
    const d = gen(rng);
    if (!d) continue;
    const options: Choice[] = [{ label: m(d.a), mistakeStep: null }, ...d.w.map(([label, mistakeStep]) => ({ label: m(label), mistakeStep }))];
    if (options.length < 3 || new Set(options.map((o) => norm(o.label))).size !== options.length) continue;
    return { prompt: m(d.q), options: shuffle(rng, options), ...(d.fig && { figure: d.fig }) };
  }
  throw new Error(`問題を作れませんでした：${gen(rng)?.q ?? "null"}`);
}

export function mathUnit(d: { id: string; course: string; title: string; example: string; exampleFigure?: Figure; steps: StepDef[]; gens: Gen[] }): Unit {
  return defineUnit({ ...d, id: `math-${d.id}`, subject: "math" });
}

// 数学以外の教科も、同じ書き方（手順＋問題の作り方）で単元を作る
export function defineUnit(d: {
  id: string;
  subject: SubjectId;
  course?: string;
  title: string;
  example: string;
  exampleFigure?: Figure;
  practicePrompt?: string;
  steps: StepDef[];
  gens: Gen[];
}): Unit {
  const id = d.id;
  const makeDiagnostic = (rng: Rng) => d.gens.map((g) => build(g, rng));
  return {
    id,
    subject: d.subject,
    ...(d.course && { course: d.course }),
    title: d.title,
    ready: true,
    draft: true,
    example: m(d.example),
    ...(d.exampleFigure && { exampleFigure: d.exampleFigure }),
    practicePrompt: d.practicePrompt ?? "次の問題に答えてください。",
    steps: d.steps.map(([id, text, skill, fallbackQuestion, keywords]) => ({ id, text: m(text), skill, fallbackQuestion: m(fallbackQuestion), keywords })),
    // 確認ページなどで見せる見本（毎回同じ）。生徒には makeDiagnostic で毎回ちがう数字を出す
    diagnostic: makeDiagnostic(seeded(hash(id))),
    makeDiagnostic,
    makePractice: (rng: Rng): Practice => {
      const p = build(pick(rng, d.gens), rng);
      return { display: p.prompt, answer: p.options.find((o) => o.mistakeStep === null)!.label, options: p.options, ...(p.figure && { figure: p.figure }) };
    },
  };
}
