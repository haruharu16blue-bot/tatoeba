// 数学「2点を通る直線の式（一次関数）」（試作）。問題・答え・誤答はプログラムで作る。

import { mark } from "@/lib/figure";
import { gcd, pick, shuffle } from "@/lib/rng";
import type { Practice, Rng, Unit } from "@/lib/types";

const minus = (s: string) => s.replace(/-/g, "−");

// 分数 n/d を約分して文字にする（d>0）
function frac(n: number, d: number): { text: string; whole: boolean } {
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d) || 1;
  n /= g;
  d /= g;
  return { text: d === 1 ? `${Math.abs(n)}` : `${Math.abs(n)}/${d}`, whole: d === 1 };
}

// y = (an/ad)x + (bn/bd) を "y = 2x − 3" や "y = −(1/2)x + 4" の形で書く
export function formatLine(an: number, ad: number, bn: number, bd: number): string {
  const a = frac(an, ad);
  const aSign = an * ad < 0 ? "-" : "";
  const xTerm =
    an === 0 ? "" : a.text === "1" ? `${aSign}x` : a.whole ? `${aSign}${a.text}x` : `${aSign}(${a.text})x`;
  const b = frac(bn, bd);
  const bNeg = bn * bd < 0;
  if (!xTerm) return minus(`y = ${bNeg ? "-" : ""}${b.text}`);
  if (bn === 0) return minus(`y = ${xTerm}`);
  return minus(`y = ${xTerm} ${bNeg ? "-" : "+"} ${b.text}`);
}

// 2点 (x1,y1),(x2,y2) を通る直線の答えと、ミスした手順ごとの誤答
export function lineChoices(x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 || dy === 0) return null;
  // 正解：a = dy/dx, b = y1 − a·x1 = (y1·dx − dy·x1)/dx
  const answer = formatLine(dy, dx, y1 * dx - dy * x1, dx);
  // x=0 の点で b を求めると符号ミスが起きないので、誤答はもう一方の点で作る
  const [px, py] = x1 !== 0 ? [x1, y1] : [x2, y2];
  const options = [
    { label: answer, mistakeStep: null },
    // 増加量を逆に割った（dx/dy）
    { label: formatLine(dx, dy, y1 * dy - dx * x1, dy), mistakeStep: "f1" },
    // 引き算の向きがそろわず、傾きの符号が逆
    { label: formatLine(-dy, dx, y1 * dx + dy * x1, dx), mistakeStep: "f2" },
    // b を求めるとき符号を間違えた（b = y1 + a·x1）
    { label: formatLine(dy, dx, py * dx + dy * px, dx), mistakeStep: "f3" },
  ];
  if (new Set(options.map((o) => o.label)).size < 4) return null;
  return { answer, options };
}

function makePractice(rng: Rng): Practice {
  for (;;) {
    const a = pick(rng, [-3, -2, -1, 1, 2, 3]);
    const b = pick(rng, [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
    const x1 = pick(rng, [-3, -2, -1, 0, 1, 2]);
    const x2 = x1 + pick(rng, [1, 2, 3]);
    const made = lineChoices(x1, a * x1 + b, x2, a * x2 + b);
    if (!made) continue;
    const display = minus(`2点 (${x1}, ${a * x1 + b})、(${x2}, ${a * x2 + b}) を通る直線`);
    return { display, answer: made.answer, options: shuffle(rng, made.options) };
  }
}

export const linearFunction: Unit = {
  id: "math-linear-function",
  subject: "math",
  title: "2点を通る直線の式",
  ready: true,
  draft: true,
  example: "2点 (1, 3)、(3, 7) を通る直線",
  exampleFigure: { axes: true, aspect: "free", items: [{ t: "line", pts: [[0, 1], [3.6, 8.2]] }, ...mark([1, 3], "(1, 3)", [-1, 0.4]), ...mark([3, 7], "(3, 7)", [-1, 0.4])] },
  practicePrompt: "次の直線の式を求めてください。",
  steps: [
    {
      id: "f1",
      text: "変化の割合 =（yの増加量）÷（xの増加量）で傾きを求める",
      skill: "rate",
      fallbackQuestion: "傾きは「y の増え方」と「x の増え方」、どちらをどちらで割る？",
      keywords: ["変化の割合", "傾き", "増加量", "割る", "yの", "xの"],
    },
    {
      id: "f2",
      text: "引き算の順番をそろえて符号を決める",
      skill: "sign",
      fallbackQuestion: "y は 2点目−1点目で引いたのに、x は 1点目−2点目で引いたらどうなる？",
      keywords: ["順番", "そろえ", "符号", "マイナス", "引き算", "引く"],
    },
    {
      id: "f3",
      text: "1点の座標を代入して切片 b を求める",
      skill: "substitute",
      fallbackQuestion: "傾きが分かったあと、b を求めるには何を使う？",
      keywords: ["代入", "切片", "b", "座標", "点を"],
    },
  ],
  diagnostic: [
    {
      prompt: "2点 (1, 3)、(3, 7) を通る直線の傾きは？",
      options: [
        { label: "2", mistakeStep: null },
        { label: "1/2", mistakeStep: "f1" },
        { label: "−2", mistakeStep: "f2" },
        { label: "4", mistakeStep: "f1" },
      ],
    },
    {
      prompt: "2点 (−1, 5)、(2, −1) を通る直線の傾きは？",
      options: [
        { label: "−2", mistakeStep: null },
        { label: "2", mistakeStep: "f2" },
        { label: "−1/2", mistakeStep: "f1" },
        { label: "−6", mistakeStep: "f1" },
      ],
    },
    {
      prompt: "傾き 3 で、点 (2, 1) を通る直線の切片 b は？",
      options: [
        { label: "−5", mistakeStep: null },
        { label: "7", mistakeStep: "f3" },
        { label: "1", mistakeStep: "f3" },
        { label: "5", mistakeStep: "f2" },
      ],
    },
  ],
  makePractice,
};
