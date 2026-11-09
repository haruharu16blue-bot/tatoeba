// 「やったこと」で決まる4段階（はしご）。数値の区切りではなく、最後に何が起きたかで決める。
//   まだ        … その手順をまだ試していない
//   まちがえ中  … 最後にその手順でまちがえた（そのあと説明できていない）
//   解ける      … その手順をふくむ問題に正解している（最後がまちがいではない）
//   説明できる  … 最後のまちがいより後に、その手順を自分の言葉で説明できた
// どの段階でも「なぜその段階か」を一言で出せるように、回数と最後のまちがいを持っておく。

import { UNITS } from "@/lib/catalog";
import type { LearnEvent, Unit } from "@/lib/types";

export type Stage = "untried" | "missed" | "solving" | "explained";
export const STAGE_LABEL: Record<Stage, string> = { untried: "まだ", missed: "まちがえ中", solving: "解ける", explained: "説明できる" };
// 段階の高さ（はしごの何段目か）
export const STAGE_RANK: Record<Stage, number> = { untried: 0, missed: 1, solving: 2, explained: 3 };

type AnswerEvent = Extract<LearnEvent, { kind: "answer" }>;

export type StepState = {
  stage: Stage;
  wrong: number; // これまでにまちがえた回数
  streak: number; // 最後のまちがいの後、続けて正解した問題の数
  lastWrong: AnswerEvent | null; // いちばん新しいまちがい（問題と選んだ答えが残っていれば見せられる）
  explainedAt: number | null;
};

const fresh = (): StepState => ({ stage: "untried", wrong: 0, streak: 0, lastWrong: null, explainedAt: null });

export function stepStates(events: LearnEvent[], units: Unit[] = UNITS): Map<string, StepState> {
  const known = new Set(units.flatMap((u) => u.steps.map((s) => `${u.id}/${s.id}`)));
  const map = new Map<string, StepState>();
  const get = (k: string) => map.get(k) ?? (map.set(k, fresh()), map.get(k)!);
  for (const e of [...events].sort((a, b) => a.at - b.at)) {
    if (e.kind === "answer") {
      if (e.stepId) {
        const k = `${e.unitId}/${e.stepId}`;
        if (!known.has(k)) continue;
        const s = get(k);
        s.wrong++;
        s.streak = 0;
        s.lastWrong = e;
        s.explainedAt = null;
        s.stage = "missed";
      } else {
        for (const id of e.tested) {
          const k = `${e.unitId}/${id}`;
          if (!known.has(k)) continue;
          const s = get(k);
          s.streak++;
          if (s.stage !== "explained") s.stage = "solving";
        }
      }
    } else if (e.kind === "explain") {
      const k = `${e.unitId}/${e.stepId}`;
      if (!known.has(k)) continue;
      const s = get(k);
      if (e.status === "said") {
        s.explainedAt = e.at;
        s.stage = "explained";
      } else if (s.stage === "explained") {
        // 前は説明できたのに、今回は言えなかった → 解ける に戻す
        s.stage = "solving";
        s.explainedAt = null;
      }
    }
  }
  return map;
}

// 手順の「なぜその段階か」の一言
export function stepReason(s: StepState): string {
  if (s.stage === "missed") return `${s.wrong}回まちがえ`;
  if (s.stage === "solving") return s.streak > 0 ? `${s.streak}問続けて正解・説明はまだ` : "説明はまだ";
  if (s.stage === "explained") return "自分の言葉で説明できた";
  return "";
}

export type UnitState = {
  stage: Stage;
  // 0〜1：はしごをどこまで登ったか（全手順の平均）
  progress: number;
  reason: string;
  missedStep: string | null; // まちがえ中の手順（いちばん回数が多いもの）
};

export function unitState(unit: Unit, states: Map<string, StepState>): UnitState {
  const ss = unit.steps.map((s) => ({ id: s.id, text: s.text, st: states.get(`${unit.id}/${s.id}`) ?? fresh() }));
  const progress = ss.reduce((a, x) => a + STAGE_RANK[x.st.stage] / 3, 0) / ss.length;
  const missed = ss.filter((x) => x.st.stage === "missed").sort((a, b) => b.st.wrong - a.st.wrong);
  if (missed.length) {
    return { stage: "missed", progress, reason: `「${missed[0].text}」でまちがえ中`, missedStep: missed[0].id };
  }
  if (ss.every((x) => x.st.stage === "explained")) return { stage: "explained", progress, reason: "全部の手順を説明できた", missedStep: null };
  const done = ss.filter((x) => x.st.stage !== "untried");
  if (done.length === 0) return { stage: "untried", progress, reason: "", missedStep: null };
  const said = ss.filter((x) => x.st.stage === "explained").length;
  return {
    stage: "solving",
    progress,
    reason: said > 0 ? `${ss.length}手順のうち${said}つ説明できた` : "解けている・説明はまだ",
    missedStep: null,
  };
}

// 最近のまちがい（新しい順）。マイページで「何をまちがえたか」を見せる
export function recentMistakes(events: LearnEvent[], limit = 5): AnswerEvent[] {
  return events
    .filter((e): e is AnswerEvent => e.kind === "answer" && e.stepId !== null)
    .sort((a, b) => b.at - a.at)
    .slice(0, limit);
}
