// 用意済みの問題を書くための小さな道具（プログラムで作れない教科の演習）

import type { Practice } from "@/lib/types";

// 正解の選択肢から答えを取り出して Practice にする
export function practice(display: string, options: Practice["options"]): Practice {
  const answer = options.find((o) => o.mistakeStep === null);
  if (!answer) throw new Error(`正解の選択肢がありません: ${display}`);
  return { display, answer: answer.label, options };
}
