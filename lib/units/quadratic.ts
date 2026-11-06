// 数学「二次方程式を解の公式で解く」の単元データ。
// 演習の答えと誤答は、AIではなくプログラムで計算する。

import { gcd, pick, shuffle } from "@/lib/rng";
import type { Practice, Rng, Unit } from "@/lib/types";

// √n を k√m に分解（m は平方因数なし）
export function simplifySqrt(n: number): { k: number; m: number } {
  let k = 1;
  let m = n;
  for (let f = 2; f * f <= m; f++) {
    while (m % (f * f) === 0) {
      m /= f * f;
      k *= f;
    }
  }
  return { k, m };
}

const minus = (s: string) => s.replace(/-/g, "−");
const signed = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);
const coef = (n: number, v: string) => (n === 1 ? v : n === -1 ? `−${v}` : `${n}${v}`);

// (p ± q√m) / r を最も簡単な形で書く
export function formatRoots(p: number, q: number, m: number, r: number): string {
  if (r < 0) {
    p = -p;
    r = -r;
  }
  if (m === 1) {
    const frac = (num: number) => {
      const g = gcd(num, r);
      const n = num / g;
      const d = r / g;
      return d === 1 ? `${n}` : `${n < 0 ? "−" : ""}${Math.abs(n)}/${d}`;
    };
    return minus(`x = ${frac(p + q)}, ${frac(p - q)}`);
  }
  const g = gcd(gcd(p, q), r);
  p /= g;
  q /= g;
  r /= g;
  const root = `${q === 1 ? "" : q}√${m}`;
  const head = p === 0 ? `± ${root}` : `${p < 0 ? "−" : ""}${Math.abs(p)} ± ${root}`;
  return r === 1 ? `x = ${head}` : `x = (${head}) / ${r}`;
}

// ax²+bx+c=0 の正しい答えと、ミスした手順ごとの誤答を作る。解が実数2つでなければ null
export function quadraticChoices(a: number, b: number, c: number) {
  const D = b * b - 4 * a * c;
  if (D <= 0) return null;
  const { k, m } = simplifySqrt(D);
  const answer = formatRoots(-b, k, m, 2 * a);
  const wrongSign = formatRoots(b, k, m, 2 * a);
  const noDivide = m === 1 ? formatRoots(-b, k, m, 1) : minus(`x = ${-b} ± ${k === 1 ? "" : k}√${m}`);
  const noSimplify = minus(`x = (${-b} ± √${D}) / ${2 * a}`);
  if (new Set([answer, wrongSign, noDivide, noSimplify]).size < 4) return null;
  return {
    answer,
    options: [
      { label: answer, mistakeStep: null },
      { label: wrongSign, mistakeStep: "s4" },
      { label: noDivide, mistakeStep: "s4" },
      { label: noSimplify, mistakeStep: "s5" },
    ],
  };
}

function makePractice(rng: Rng): Practice {
  for (;;) {
    const a = pick(rng, [1, 1, 2, 3]);
    const b = pick(rng, [-6, -5, -4, -3, -2, 2, 3, 4, 5, 6]);
    const c = pick(rng, [-3, -2, -1, 1, 2, 3]);
    const made = quadraticChoices(a, b, c);
    if (!made) continue;

    // 半分は右辺に項が残った形で出し、手順1を使わせる
    const display =
      rng() < 0.5
        ? minus(`${coef(a, "x²")} = ${coef(-b, "x")} ${signed(-c)}`)
        : minus(`${coef(a, "x²")} ${signed(b)}x ${signed(c)} = 0`);

    return { display, answer: made.answer, options: shuffle(rng, made.options) };
  }
}

export const quadratic: Unit = {
  id: "math-quadratic",
  subject: "math",
  title: "二次方程式を解の公式で解く",
  ready: true,
  example: "x² − 4x + 1 = 0",
  practicePrompt: "次の二次方程式を解いてください。",
  steps: [
    {
      id: "s1",
      text: "式を ax²+bx+c=0 の形に整える",
      skill: "rearrange",
      fallbackQuestion: "もし式が 2x² = 3x + 1 のままだったら、そのまま a, b, c を読める？",
      keywords: ["右辺", "0にする", "=0", "= 0", "移項", "整え", "左辺に", "ゼロ"],
      giveaways: ["右辺を0にする", "=0の形にする"],
    },
    {
      id: "s2",
      text: "a, b, c を符号ごと読み取る",
      skill: "sign",
      fallbackQuestion: "x² − 4x + 1 = 0 なら、b はいくつ？ 符号も含めて考えてみて。",
      keywords: ["符号", "マイナス", "a=", "b=", "c=", "係数", "読み取"],
    },
    {
      id: "s3",
      text: "判別式 b²−4ac を先に計算する",
      skill: "precompute",
      fallbackQuestion: "公式に入れる前に、ルートの中だけ先に計算しておくと何が楽になる？",
      keywords: ["判別式", "b²", "b^2", "b2", "4ac", "ルートの中", "√の中"],
    },
    {
      id: "s4",
      text: "解の公式に代入する",
      skill: "substitute",
      fallbackQuestion: "解の公式の分母は何？ 分子の最初は b そのまま？",
      keywords: ["解の公式", "代入", "2a", "−b", "-b", "公式に"],
      giveaways: ["分母は2a"],
    },
    {
      id: "s5",
      text: "ルートを簡単にして約分する",
      skill: "simplify",
      fallbackQuestion: "(4 ± √12) / 2 のままで答えにしていい？ もっと簡単にできない？",
      keywords: ["約分", "簡単", "まとめ", "ルートを外", "割る", "割って"],
    },
  ],
  diagnostic: [
    {
      prompt: "3x² = 5x + 2 を解の公式で解くとき、a, b, c はそれぞれいくつ？",
      options: [
        { label: "a=3, b=5, c=2", mistakeStep: "s1" },
        { label: "a=3, b=−5, c=−2", mistakeStep: null },
        { label: "a=3, b=−5, c=2", mistakeStep: "s2" },
        { label: "a=3, b=5, c=−2", mistakeStep: "s2" },
      ],
    },
    {
      prompt: "x² − 4x + 1 = 0 の判別式 b²−4ac の値は？",
      options: [
        { label: "20", mistakeStep: "s3" },
        { label: "−12", mistakeStep: "s2" },
        { label: "12", mistakeStep: null },
        { label: "16", mistakeStep: "s3" },
      ],
    },
    {
      prompt: "x² − 4x + 1 = 0 の解は？",
      options: [
        { label: "x = 4 ± 2√3", mistakeStep: "s4" },
        { label: "x = 2 ± √3", mistakeStep: null },
        { label: "x = (4 ± √12) / 2", mistakeStep: "s5" },
        { label: "x = −2 ± √3", mistakeStep: "s4" },
      ],
    },
    {
      prompt: "2x² + 3x − 2 = 0 の解は？",
      options: [
        { label: "x = 2, −1/2", mistakeStep: "s4" },
        { label: "x = (−3 ± 5) / 4", mistakeStep: "s5" },
        { label: "x = 1/2, −2", mistakeStep: null },
        { label: "x = (3 ± 5) / 4", mistakeStep: "s2" },
      ],
    },
  ],
  makePractice,
};
