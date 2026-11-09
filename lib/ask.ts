// 質問AIが使えないとき（キーなし・上限に達した）の返事。用語一覧に載っている言葉なら、その意味を返す。

import { GLOSSARY } from "@/lib/glossary";

export function offlineAsk(question: string): string {
  // 質問の中に出てくる用語のうち、いちばん長いもの（「因数分解」を「因数」より優先）
  const hit = GLOSSARY.flatMap((t) => [t.term, ...(t.aka ?? [])].filter((w) => question.includes(w)).map((w) => ({ w, t })))
    .sort((a, b) => b.w.length - a.w.length)[0];
  if (hit) return `${hit.t.term}：${hit.t.meaning}${hit.t.example ? `（例：${hit.t.example}）` : ""}`;
  return "いまはAIが使えないので、用語の一覧にある言葉だけ答えられます。解説の下線の言葉を押すと、意味が見られます。";
}
