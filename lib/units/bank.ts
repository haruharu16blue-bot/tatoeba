// 用意済みの問題から演習を選ぶ（プログラムで作れない教科の、仮の演習）

import { pick, shuffle } from "@/lib/rng";
import type { Practice, Rng } from "@/lib/types";

export function fromBank(bank: Practice[]) {
  return (rng: Rng): Practice => {
    const p = pick(rng, bank);
    return { ...p, options: shuffle(rng, p.options) };
  };
}

// 正解の選択肢から答えを取り出して Practice にする
export function practice(display: string, options: Practice["options"]): Practice {
  const answer = options.find((o) => o.mistakeStep === null);
  if (!answer) throw new Error(`正解の選択肢がありません: ${display}`);
  return { display, answer: answer.label, options };
}
