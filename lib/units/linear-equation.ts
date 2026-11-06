// 数学「一次方程式を解く」（試作）。問題・答え・誤答はプログラムで作る。

import { gcd, pick, shuffle } from "@/lib/rng";
import type { Practice, Rng, Unit } from "@/lib/types";

const minus = (s: string) => s.replace(/-/g, "−");

// 分数を約分して "x = 3" や "x = −5/2" の形にする
export function formatX(num: number, den: number): string {
  if (den === 0) return "解なし";
  if (den < 0) {
    num = -num;
    den = -den;
  }
  const g = gcd(num, den) || 1;
  const n = num / g;
  const d = den / g;
  return minus(d === 1 ? `x = ${n}` : `x = ${n < 0 ? "-" : ""}${Math.abs(n)}/${d}`);
}

// ax + b の形を "3x − 5" のように書く。a=0 なら数だけ
export function side(a: number, b: number): string {
  const x = a === 0 ? "" : a === 1 ? "x" : a === -1 ? "-x" : `${a}x`;
  if (!x) return minus(`${b}`);
  if (b === 0) return minus(x);
  return minus(`${x} ${b < 0 ? "-" : "+"} ${Math.abs(b)}`);
}

// ax + b = cx + d の答えと、ミスした手順ごとの誤答
export function linearChoices(a: number, b: number, c: number, d: number) {
  if (a === c) return null;
  const answer = formatX(d - b, a - c);
  const options = [
    { label: answer, mistakeStep: null },
    // 数の項を符号を変えずに移項した
    { label: formatX(d + b, a - c), mistakeStep: "e2" },
    // x の項を移項し忘れた（右辺の cx を無視）
    { label: formatX(d - b, a), mistakeStep: "e1" },
    // 係数で割らずに終わった
    { label: formatX(d - b, 1), mistakeStep: "e3" },
  ];
  if (new Set(options.map((o) => o.label)).size < 4) return null;
  return { answer, options };
}

function makePractice(rng: Rng): Practice {
  for (;;) {
    const x = pick(rng, [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
    const a = pick(rng, [2, 3, 4, 5, 6, 7]);
    const c = pick(rng, [-4, -3, -2, -1, 0, 1, 2, 3]);
    const b = pick(rng, [-9, -7, -5, -3, -2, 2, 3, 5, 7, 9]);
    const d = (a - c) * x + b;
    const made = linearChoices(a, b, c, d);
    if (!made) continue;
    return { display: `${side(a, b)} = ${side(c, d)}`, answer: made.answer, options: shuffle(rng, made.options) };
  }
}

export const linearEquation: Unit = {
  id: "math-linear-equation",
  subject: "math",
  title: "一次方程式を解く",
  ready: true,
  draft: true,
  example: "3x + 5 = x − 7",
  practicePrompt: "次の一次方程式を解いてください。",
  steps: [
    {
      id: "e1",
      text: "x の項を左辺に、数の項を右辺に集める",
      skill: "rearrange",
      fallbackQuestion: "右辺にも x が残っていたら、そのまま割り算して大丈夫？",
      keywords: ["移項", "左辺", "右辺", "集め", "xの項", "数の項"],
    },
    {
      id: "e2",
      text: "移項した項の符号を変える",
      skill: "sign",
      fallbackQuestion: "+5 を反対側に移したら、何になる？",
      keywords: ["符号", "マイナス", "プラス", "反対", "変える", "逆"],
      giveaways: ["符号を変える"],
    },
    {
      id: "e3",
      text: "x の係数で両辺を割る",
      skill: "simplify",
      fallbackQuestion: "2x = 6 のとき、x はいくつ？ どうやって求めた？",
      keywords: ["割る", "割って", "係数", "両辺を"],
    },
  ],
  diagnostic: [
    {
      prompt: "3x + 5 = x − 7 を移項したあとの式として正しいのは？",
      options: [
        { label: "3x − x = −7 − 5", mistakeStep: null },
        { label: "3x + x = −7 + 5", mistakeStep: "e2" },
        { label: "3x − x = −7 + 5", mistakeStep: "e2" },
        { label: "3x = −7 − 5", mistakeStep: "e1" },
      ],
    },
    {
      prompt: "4x = −12 の解は？",
      options: [
        { label: "x = −3", mistakeStep: null },
        { label: "x = 3", mistakeStep: "e2" },
        { label: "x = −48", mistakeStep: "e3" },
        { label: "x = −1/3", mistakeStep: "e3" },
      ],
    },
    {
      prompt: "2x − 3 = 5x + 9 の解は？",
      options: [
        { label: "x = −4", mistakeStep: null },
        { label: "x = −2", mistakeStep: "e2" },
        { label: "x = 12/7", mistakeStep: "e2" },
        { label: "x = −1/4", mistakeStep: "e3" },
      ],
    },
  ],
  makePractice,
};
