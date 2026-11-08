// AIの文に手順の内部の名前（s1, e2 など）が出たとき、生徒向けに「手順1」と言いかえる。
// AIへの指示でも禁じているが、それでも出たときの念のため。

import type { Unit } from "@/lib/types";

// AIへの指示に足す一文
export const STEP_NAME_RULE = "文中で手順を指すときは「手順1」「手順2」のように番号で書き、s1 などの stepId は本文に書きません。";

export function labelSteps(unit: Unit, text: string): string {
  return unit.steps.reduce(
    (t, s, i) => t.replace(new RegExp(`(?<![A-Za-z0-9_])${s.id}(?![A-Za-z0-9_])`, "g"), `手順${i + 1}`),
    text,
  );
}
