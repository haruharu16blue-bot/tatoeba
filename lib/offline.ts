// AIに接続できないとき（APIキーなし）の代わりの処理。
// 精度は低いが、流れ全体を最後まで動かして確かめられるようにする。
// 精度の測定（scripts/eval-dialogue.ts）では、AI判定と比べる「最低ライン」にもなる。

import type { DialogueRequest, DialogueResponse, ExplainRequest, ExplainResponse, TrendRequest } from "@/lib/contracts";
import { normalize } from "@/lib/guard";
import type { StepStatus, Unit } from "@/lib/types";

export function offlineExplain(unit: Unit, req: ExplainRequest): ExplainResponse {
  return {
    sections: unit.steps.map((s) => ({
      stepId: s.id,
      text: req.weakSteps.includes(s.id)
        ? `${s.text}。ここはあなたが間違えやすい手順です。考えるヒント：${s.fallbackQuestion}`
        : `${s.text}。`,
    })),
  };
}

// 説明に手順の言葉が出てくるかだけで判定する
export function offlineJudge(unit: Unit, req: Pick<DialogueRequest, "turns" | "prev">) {
  const said = new Set((req.prev ?? []).filter((s) => s.status === "said").map((s) => s.stepId));
  const text = normalize(req.turns.map((t) => t.student).join(" "));
  return unit.steps.map((s) => {
    const hit = s.keywords.some((k) => text.includes(normalize(k)));
    const status: StepStatus = said.has(s.id) || hit ? "said" : "missing";
    return { stepId: s.id, status };
  });
}

export function offlineDialogue(unit: Unit, req: DialogueRequest): DialogueResponse {
  const steps = offlineJudge(unit, req);
  const target = unit.steps.find((s) => steps.find((j) => j.stepId === s.id)?.status !== "said");
  return {
    steps,
    focus: target?.id ?? null,
    question: target ? target.fallbackQuestion : "全部の手順を自分の言葉で説明できました。その説明、もう友達に教えられるね。",
    blocked: 0,
  };
}

export function offlineTrend(req: TrendRequest): string {
  if (req.tally.length === 0) return "まだ記録がありません。";
  // 単元をまたいで合計し、いちばんつまずいている「力」を選ぶ（同じ回数なら記録の先頭に近いもの）
  const sums = new Map<string, number>();
  for (const t of req.tally) sums.set(t.skillName, (sums.get(t.skillName) ?? 0) + t.count);
  const topSkill = [...sums.entries()].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const top = req.tally.find((t) => t.skillName === topSkill)!;
  const same = req.tally.filter((t) => t.skillName === topSkill);
  const units = [...new Set(same.map((t) => t.unitTitle))];
  const total = same.reduce((a, t) => a + t.count, 0);
  if (units.length > 1) {
    return `「${top.skillName}」で、${units.join("と")}をまたいで合わせて${total}回つまずいています。単元が違っても同じ力が原因なので、ここを練習すると両方まとめて良くなります。`;
  }
  return `「${top.stepText}」で${top.count}回間違えています。この手順は他の単元にも出てくるので、先に練習しておくと効果的です。`;
}
