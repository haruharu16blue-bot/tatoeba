import "server-only";

// 解説：苦手な手順を厚めに、手順リストの順に解説する。
// 1. 先生・班が確認済みの解説（lib/units/explanations）があれば、それを使う（AIは呼ばない）
// 2. 無ければ、その場で AI に書かせる（同じ組み合わせは1日使い回す）
// 3. AI も使えなければ 501（画面は簡易版の解説に切り替える）

import { z } from "zod";
import { isAvailable, runAI } from "@/lib/ai";
import { unitById } from "@/lib/catalog";
import type { ExplainRequest, ExplainResponse } from "@/lib/contracts";
import { reviewedExplanation } from "@/lib/explanations";
import { offlineExplain } from "@/lib/offline";
import { TERM_RULE } from "@/lib/glossary";
import { labelSteps, STEP_NAME_RULE } from "@/lib/stepLabel";
import { createCache, HttpError } from "./guards";

const Schema = z.object({
  sections: z.array(
    z.object({ stepId: z.string(), do: z.string(), calc: z.string(), why: z.string(), pitfall: z.string() }),
  ),
});

// 1手順を「やること・式・なぜ・よくあるまちがい」に分けて書かせる（長い文章にすると読まれないため）
const SHAPE_RULE =
  "各手順は、文章で書かずに次の4つに分けて返します。" +
  "do：その手順で例題に対してやることを1文で。25字以内。" +
  "calc：例題でその手順の前後に式がどう変わるかを、式だけで1行に（例：x² − 5x + 3x − 15 → x² − 2x − 15）。文章は書かない。式にならない手順は10字以内の語句で。" +
  "why：なぜそうするのかを1〜2文で。60字以内。" +
  "中学で習う計算（正負のかけ算、分配法則、移項、同類項など）のきまりそのものは説明しません。";

const fields = (s: { do: string; calc: string; why: string; pitfall: string }) =>
  [s.do, s.calc, s.why, s.pitfall].filter((x) => x.trim()).join(" ");

const cache = createCache<ExplainResponse>(300, 24 * 60 * 60 * 1000);

export const EXPLAIN_SYSTEM =
  "あなたは高校生向け学習アプリ「タトエバ」の解説役です。与えられた手順リストの順に、例題を1手順ずつ解いて見せます。" +
  SHAPE_RULE +
  "pitfall：「苦手」と付いた手順だけ、よくあるまちがいを1文で（40字以内）。それ以外の手順は空文字。" +
  "手順を足したり順番を変えたりしないでください。数式は x² や √ などの記号で書き、LaTeXは使いません。" +
  STEP_NAME_RULE +
  TERM_RULE +
  "前置き・まとめ・励ましの言葉は書かず、教科書のように淡々と書きます。";

// はじめて学ぶ生徒向け：どの手順も、例題でじっさいに何をするかを見せる
export const INTRO_SYSTEM =
  "あなたは高校生向け学習アプリ「タトエバ」の解説役です。生徒はこの単元をまだ習っていません。" +
  "与えられた手順リストの順に、例題を1手順ずつ解いて見せます。" +
  SHAPE_RULE +
  "pitfall は空文字にします。前の手順の calc の結果を次の手順で使い、最後の手順の calc で例題の答えまで出してください。" +
  "手順を足したり順番を変えたりしないでください。数式は x² や √ などの記号で書き、LaTeXは使いません。" +
  STEP_NAME_RULE +
  TERM_RULE +
  "前置き・まとめ・励ましの言葉は書かず、教科書のように淡々と書きます。";

// 説明を書くときの見本：生徒が友達に説明するときの書き方を、その単元の例題で見せる
export const SAMPLE_SYSTEM =
  "あなたは高校生向け学習アプリ「タトエバ」です。生徒はこれから、解き方を友達に教えるつもりで文章で説明します。" +
  "何をどう書けばいいか分かるように、与えられた例題で「生徒が書く説明の見本」を1つ書きます。" +
  "高校生がノートに書くような短い文（「〜する。」「〜だから〜。」の形。「だよ」「ね」などの話し言葉は使わない）で、" +
  "「まず」「次に」「最後に」でつなぎ、手順リストの順に書きます。全体で150字以内。" +
  "何をするかに加えて、1か所だけ「なぜそうするか」か「気をつけること」を入れます。最後に例題の答えを書きます。" +
  "数式は x² や √ などの記号で書き、LaTeXは使いません。前置きやまとめは書きません。";

const SampleSchema = z.object({ text: z.string() });

async function runSample(unit: NonNullable<ReturnType<typeof unitById>>, userId: string): Promise<ExplainResponse> {
  if (!unit.example || !isAvailable("explain")) throw new HttpError(501, "");
  const key = `${unit.id}:sample`;
  const hit = cache.get(key);
  if (hit) return hit;
  const out = await runAI({
    fn: "explain",
    userId,
    system: SAMPLE_SYSTEM,
    user: `単元：${unit.title}\n例題：${unit.example}\n\n手順リスト：\n${unit.steps.map((s, i) => `${i + 1}. ${s.text}`).join("\n")}`,
    schema: SampleSchema,
    mock: () => ({ text: "" }),
  });
  const res: ExplainResponse = { sections: [{ stepId: "sample", text: labelSteps(unit, out.text) }] };
  cache.set(key, res);
  return res;
}

export async function runExplain(req: ExplainRequest, ctx: { userId: string }): Promise<ExplainResponse> {
  const unit = unitById(req.unitId);
  if (!unit?.ready) throw new HttpError(400, "単元が見つかりません");
  if (req.mode === "sample") return runSample(unit, ctx.userId);
  const intro = req.mode === "intro";
  const weak = intro ? [] : [...new Set(req.weakSteps)].filter((id) => unit.steps.some((s) => s.id === id)).sort();

  const reviewed = intro ? null : reviewedExplanation(unit, weak);
  if (reviewed) return reviewed;
  if (!isAvailable("explain")) throw new HttpError(501, "");

  const key = `${unit.id}:${intro ? "intro" : weak.join(",")}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const steps = unit.steps.map((s) => `- ${s.id}: ${s.text}${weak.includes(s.id) ? "（苦手）" : ""}`).join("\n");
  const out = await runAI({
    fn: "explain",
    userId: ctx.userId,
    system: intro ? INTRO_SYSTEM : EXPLAIN_SYSTEM,
    user: `単元：${unit.title}\n例題：${unit.example ?? ""}\n\n手順リスト：\n${steps}\n\n各手順の stepId ごとに解説を返してください。`,
    schema: Schema,
    mock: () => ({
      sections: offlineExplain(unit, { unitId: unit.id, weakSteps: weak, mode: req.mode }).sections.map((x) => ({
        stepId: x.stepId,
        do: x.text,
        calc: "",
        why: "",
        pitfall: "",
      })),
    }),
  });

  // 手順リストの順に並べ直し、リストにない手順は捨てる。手順の id（s1 など）は「手順N」に直す
  const byId = new Map(out.sections.map((s) => [s.stepId, s]));
  const res: ExplainResponse = {
    sections: unit.steps.map((s) => {
      const got = byId.get(s.id);
      if (!got) return { stepId: s.id, text: `${s.text}。` };
      const L = (x: string) => labelSteps(unit, x.trim());
      const sec = { do: L(got.do), calc: L(got.calc), why: L(got.why), pitfall: weak.includes(s.id) ? L(got.pitfall) : "" };
      return { stepId: s.id, text: fields(sec), ...sec };
    }),
  };
  cache.set(key, res);
  return res;
}
