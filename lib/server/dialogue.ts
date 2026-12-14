import "server-only";

// 対話：生徒の説明を手順ごとに said / vague / missing に判定し、抜けを1つだけ問いで返す。
// - 答えを言わない。問いの形でだけ返す
// - 一度 said になった手順は said のまま（req.prev を引き継ぐ）
// - req.answer はAIに渡さない。返す前に lib/guard.ts で検査し、漏れたら作り直す
// - 3回作り直しても漏れたら、単元データの fallbackQuestion に差し替える

import { z } from "zod";
import { runAI } from "@/lib/ai";
import type { Route } from "@/lib/ai/types";
import { unitById } from "@/lib/catalog";
import type { DialogueRequest, DialogueResponse } from "@/lib/contracts";
import { checkLeak } from "@/lib/guard";
import { offlineJudge } from "@/lib/offline";
import { labelSteps, STEP_NAME_RULE } from "@/lib/stepLabel";
import type { StepStatus, Unit } from "@/lib/types";
import { HttpError, log } from "./guards";

export const MAX_RETRY = 3;

const Judged = z.object({
  steps: z.array(z.object({ stepId: z.string(), status: z.enum(["said", "vague", "missing"]) })),
  focus: z.string().nullable(),
  question: z.string(),
});
export type Judged = z.infer<typeof Judged>;

const SYSTEM =
  "あなたは学習アプリ「タトエバ」です。生徒が解き方を「友達に教えるつもりで」説明し、あなたはそれを聞く側です。" +
  "あなたは絶対に答えや正しい手順を言いません。生徒の説明を手順リストと照らし、各手順を次の3段階で判定します。" +
  "said=自分の言葉で正しく言えた / vague=触れたが不正確・あいまい / missing=触れていない。" +
  "言い方が違っても中身が合っていれば said です。計算の結果だけ書いて、何をしたかが書かれていなければ vague です。" +
  // 中学の基本（正負のかけ算など）の「なぜ」まで求めると、高校の単元の説明としては難しすぎる
  "中学で習う基本（正負のかけ算・わり算のきまり、分配法則、同類項、移項など）は、きまりや気をつける所を言えれば said です。" +
  "そのきまりが「なぜ」成り立つかは求めません。例：「マイナスとプラスをかけるとマイナス」「符号に気をつけてかける」は said。" +
  "「問題では正しくできている」と書かれた手順は、短く触れているだけでも said にします（例：「符号に気をつける」「同じ文字をまとめる」）。" +
  "ただし、その手順に触れていなければ印があっても missing です。問題と関係のない文・「わかった」「できた」だけ・答えの数字だけは、どの手順も said にしません。" +
  "「言えた済み」の手順は said のままにします。" +
  "次に、said でない手順のうち最も前のものを1つだけ focus に選び、生徒が自分で気づけるような短い問いを1つだけ返します。" +
  "問いで、中学の基本のきまりが「なぜ」成り立つかは聞きません。何に気をつけるか・どこを見るかに目を向けさせます。" +
  "問いには具体例（「もし〜だったら？」）を使ってよいですが、手順の文言そのもの・この問題の答え・計算結果は書きません。" +
  "友達どうしのような自然な口調で、1〜2文。「素晴らしい」「いいですね」のような決まり文句、感嘆符の多用、絵文字は使わない。" +
  STEP_NAME_RULE +
  "良かった点に触れるなら、何が良かったかを具体的に短く。全部 said なら focus は null にし、説明できていたことを一言で伝える。";

// モック（キーなし）のときの見本の答え：キーワード判定＋用意済みの問い
function mockJudge(unit: Unit, req: DialogueRequest): Judged {
  const steps = offlineJudge(unit, req);
  const target = unit.steps.find((s) => steps.find((j) => j.stepId === s.id)?.status !== "said");
  return { steps, focus: target?.id ?? null, question: target ? target.fallbackQuestion : "全部の手順を説明できました。" };
}

// AIに1回判定させる（答えは渡さない）。精度の測定スクリプトからも呼ぶ
export async function judgeWithAI(
  unit: Unit,
  req: DialogueRequest,
  retryNote: string | null,
  opts: { userId: string; route?: Route },
): Promise<Judged> {
  const prevSaid = new Set((req.prev ?? []).filter((s) => s.status === "said").map((s) => s.stepId));
  const solved = new Set(req.solved ?? []);
  const steps = unit.steps
    .map((s) => `- ${s.id}: ${s.text}${prevSaid.has(s.id) ? "（言えた済み）" : solved.has(s.id) ? "（問題では正しくできている）" : ""}`)
    .join("\n");
  const history = req.turns
    .map((t) => `生徒：${t.student}${t.question ? `\nタトエバ：${t.question}` : ""}`)
    .join("\n");
  return runAI({
    fn: "dialogue",
    userId: opts.userId,
    route: opts.route,
    system: SYSTEM,
    user:
      `単元：${unit.title}\n問題：${req.problem}\n\n手順リスト：\n${steps}\n\nここまでの対話：\n${history}` +
      (retryNote ? `\n\n注意：${retryNote}` : ""),
    schema: Judged,
    mock: () => mockJudge(unit, req),
  });
}

// AIの判定をプログラムで整える：手順リストの順にし、said は引き継ぎ、知らない手順は捨てる
export function settle(unit: Unit, req: DialogueRequest, out: Judged) {
  const prevSaid = new Set((req.prev ?? []).filter((s) => s.status === "said").map((s) => s.stepId));
  const got = new Map(out.steps.map((s) => [s.stepId, s.status]));
  const steps = unit.steps.map((s) => ({
    stepId: s.id,
    status: (prevSaid.has(s.id) ? "said" : (got.get(s.id) ?? "missing")) as StepStatus,
  }));
  const open = steps.filter((s) => s.status !== "said").map((s) => s.stepId);
  // AIが選んだ焦点が、まだ言えていない手順でなければ、いちばん前の抜けにする
  const focus = open.length === 0 ? null : out.focus && open.includes(out.focus) ? out.focus : open[0];
  return { steps, focus, open };
}

export async function runDialogue(req: DialogueRequest, ctx: { userId: string }): Promise<DialogueResponse> {
  const unit = unitById(req.unitId);
  if (!unit?.ready) throw new HttpError(400, "単元が見つかりません");

  let blocked = 0;
  let note: string | null = null;
  for (let i = 0; i < MAX_RETRY; i++) {
    const out = await judgeWithAI(unit, req, note, { userId: ctx.userId });
    const { steps, focus, open } = settle(unit, req, out);
    const hidden = unit.steps.filter((s) => open.includes(s.id));
    const leak = checkLeak(out.question, req.answer, hidden);
    if (!leak.leaked) return { steps, focus, question: labelSteps(unit, out.question), blocked };

    blocked++;
    log("leak", { unitId: unit.id, reason: leak.reason, attempt: i + 1 });
    note = `前回の問いは${leak.reason}をそのまま言ってしまっていました。もっと遠回しに、生徒が自分で気づけるように問い直してください。`;
  }

  // 作り直しても漏れたら、用意済みの問いに差し替える（判定は前回のまま）
  const prev = req.prev ?? unit.steps.map((s) => ({ stepId: s.id, status: "missing" as StepStatus }));
  const target = unit.steps.find((s) => prev.find((p) => p.stepId === s.id)?.status !== "said") ?? unit.steps[0];
  return { steps: prev, focus: target.id, question: target.fallbackQuestion, blocked };
}
