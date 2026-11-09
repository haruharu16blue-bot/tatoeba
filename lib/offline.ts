// AIに接続できないとき（APIキーなし）の代わりの処理。
// 精度は低いが、流れ全体を最後まで動かして確かめられるようにする。
// 精度の測定（scripts/eval-dialogue.ts）では、AI判定と比べる「最低ライン」にもなる。

import type { DialogueRequest, DialogueResponse, ExplainRequest, ExplainResponse } from "@/lib/contracts";
import { normalize } from "@/lib/guard";
import type { StepStatus, Unit } from "@/lib/types";

export function offlineExplain(unit: Unit, req: ExplainRequest): ExplainResponse {
  // 説明の見本はAIでしか作らない。空なら画面が用意済みの見本に切り替える
  if (req.mode === "sample") return { sections: [] };
  // はじめて学ぶ：手順そのものを見せる（考えるための問いは画面側で出す）
  if (req.mode === "intro") return { sections: unit.steps.map((s) => ({ stepId: s.id, text: `${s.text}。` })) };
  return {
    sections: unit.steps.map((s) => ({
      stepId: s.id,
      text: req.weakSteps.includes(s.id)
        ? `${s.text}。（間違えやすい手順）ヒント：${s.fallbackQuestion}`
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
    question: target ? target.fallbackQuestion : "全部の手順を説明できました。",
    blocked: 0,
  };
}
