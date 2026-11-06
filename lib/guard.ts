// 答え漏れの検査。AIを信用せず、プログラムで止める。
// 対話でAIの問いを返す前に必ず通す。表記ゆれ（全角・マイナス記号・空白・²）をそろえてから比べる。

export function normalize(s: string): string {
  return s
    .normalize("NFKC") // 全角→半角、² → 2 など
    .replace(/[−‒–—‐]/g, "-") // いろいろなマイナス記号
    .replace(/\s+/g, "")
    .toLowerCase();
}

// 答えの文字列から、問いに入っていたら「漏れ」とみなす断片を作る
export function answerPieces(answer: string): string[] {
  const n = normalize(answer);
  const out = new Set<string>();
  const head = n.match(/^([a-z])=/)?.[1];
  const core = n.replace(/^[a-z]=/, "");
  const add = (piece: string) => {
    if (!piece) return;
    // "x=3" のように変数つきなら短くても漏れ。数字だけの短いものは他の数と区別できないので見ない
    if (head) out.add(`${head}=${piece}`);
    if (piece.length >= 3 || piece.includes("√")) out.add(piece);
  };
  add(core);
  for (const part of core.split(",")) add(part);
  // ± は + と - の両方に分けても見る
  for (const p of [...out]) {
    if (p.includes("±")) {
      add(p.replace(/^[a-z]=/, "").replace("±", "+"));
      add(p.replace(/^[a-z]=/, "").replace("±", "-"));
    }
  }
  return [...out];
}

export type LeakCheck = { leaked: boolean; reason: string | null };

// question に答えや、まだ言えていない手順の文言がそのまま入っていないか
export function checkLeak(question: string, answer: string, hiddenSteps: { text: string; giveaways?: string[] }[]): LeakCheck {
  const q = normalize(question);
  for (const piece of answerPieces(answer)) {
    if (q.includes(piece)) return { leaked: true, reason: `答え「${piece}」` };
  }
  for (const s of hiddenSteps) {
    for (const phrase of [s.text, ...(s.giveaways ?? [])]) {
      const p = normalize(phrase);
      if (p.length >= 4 && q.includes(p)) return { leaked: true, reason: `手順「${phrase}」` };
    }
  }
  return { leaked: false, reason: null };
}

// 互換用：以前の呼び方
export function leaksAnswer(question: string, answer: string, focusStepText: string | null): boolean {
  return checkLeak(question, answer, focusStepText ? [{ text: focusStepText }] : []).leaked;
}
