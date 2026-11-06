// 理科「化学反応式の係数をつける」（試作）。
// 係数はAIではなくプログラムが原子の数を数えて決める（総当たり＋最も簡単な整数比）。

import { gcd, pick, shuffle } from "@/lib/rng";
import type { Practice, Rng, Unit } from "@/lib/types";

type Reaction = { left: string[]; right: string[] };

// 教科書でよく出る反応（かっこを含まない化学式だけ）
export const REACTIONS: Reaction[] = [
  { left: ["H2", "O2"], right: ["H2O"] },
  { left: ["CH4", "O2"], right: ["CO2", "H2O"] },
  { left: ["Fe", "O2"], right: ["Fe2O3"] },
  { left: ["Al", "O2"], right: ["Al2O3"] },
  { left: ["N2", "H2"], right: ["NH3"] },
  { left: ["C3H8", "O2"], right: ["CO2", "H2O"] },
  { left: ["Mg", "O2"], right: ["MgO"] },
  { left: ["Na", "Cl2"], right: ["NaCl"] },
  { left: ["C2H6", "O2"], right: ["CO2", "H2O"] },
  { left: ["H2O2"], right: ["H2O", "O2"] },
  { left: ["KClO3"], right: ["KCl", "O2"] },
  { left: ["Cu", "O2"], right: ["CuO"] },
];

// "C3H8" → { C: 3, H: 8 }
export function atoms(formula: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [, el, n] of formula.matchAll(/([A-Z][a-z]?)(\d*)/g)) out[el] = (out[el] ?? 0) + (n ? Number(n) : 1);
  return out;
}

// 係数をかけたとき、両辺で元素ごとの原子の数がそろうか
export function balanced(r: Reaction, coefs: number[]): boolean {
  const count = (side: string[], offset: number) => {
    const total: Record<string, number> = {};
    side.forEach((f, i) => {
      for (const [el, n] of Object.entries(atoms(f))) total[el] = (total[el] ?? 0) + n * coefs[offset + i];
    });
    return total;
  };
  const l = count(r.left, 0);
  const rr = count(r.right, r.left.length);
  const els = new Set([...Object.keys(l), ...Object.keys(rr)]);
  return [...els].every((el) => l[el] === rr[el]);
}

// 最も簡単な整数比の係数を総当たりで探す（各係数 1〜9）
export function solveCoefficients(r: Reaction): number[] | null {
  const n = r.left.length + r.right.length;
  const coefs = new Array(n).fill(1);
  for (;;) {
    if (coefs.reduce((g, c) => gcd(g, c), 0) === 1 && balanced(r, coefs)) return [...coefs];
    let i = 0;
    while (i < n && coefs[i] === 9) coefs[i++] = 1;
    if (i === n) return null;
    coefs[i]++;
  }
}

const SUB = "₀₁₂₃₄₅₆₇₈₉";
export const pretty = (f: string) => f.replace(/\d/g, (d) => SUB[Number(d)]);
const show = (r: Reaction) => `${r.left.map((f) => `□${pretty(f)}`).join(" + ")} → ${r.right.map((f) => `□${pretty(f)}`).join(" + ")}`;
const list = (cs: number[]) => cs.join(", ");

export function chemChoices(r: Reaction) {
  const solved = solveCoefficients(r);
  if (!solved) return null;
  const answer = list(solved);
  // 1つだけ係数がずれた（そろえきれていない）
  const i = solved.findIndex((c) => c > 1);
  const off = solved.map((c, j) => (j === (i < 0 ? 0 : i) ? c + 1 : c));
  const options = [
    { label: answer, mistakeStep: null },
    // 釣り合っているが、最も簡単な整数比になっていない
    { label: list(solved.map((c) => c * 2)), mistakeStep: "c4" },
    // 原子を数えずに全部 1 にした
    { label: list(solved.map(() => 1)), mistakeStep: "c2" },
    { label: list(off), mistakeStep: "c3" },
  ];
  if (new Set(options.map((o) => o.label)).size < 4) return null;
  return { display: show(r), answer, options };
}

function makePractice(rng: Rng): Practice {
  for (;;) {
    const made = chemChoices(pick(rng, REACTIONS));
    if (!made) continue;
    return { display: made.display, answer: made.answer, options: shuffle(rng, made.options) };
  }
}

export const chemEquation: Unit = {
  id: "science-chemical-equation",
  subject: "science",
  title: "化学反応式の係数をつける",
  ready: true,
  draft: true,
  example: "□H₂ + □O₂ → □H₂O",
  practicePrompt: "□に入る係数を、左から順に選んでください（1も書きます）。",
  steps: [
    {
      id: "c1",
      text: "化学式は変えずに、前に係数だけを付ける",
      skill: "notation",
      fallbackQuestion: "H₂O の数が足りないとき、H₂O₂ に書きかえてもいい？",
      keywords: ["化学式は変え", "係数だけ", "前に", "変えない", "添字"],
    },
    {
      id: "c2",
      text: "両辺の原子の数を元素ごとに数える",
      skill: "count",
      fallbackQuestion: "左と右で、H はそれぞれ何個ある？",
      keywords: ["数える", "数え", "原子", "個", "元素ごと", "両辺"],
    },
    {
      id: "c3",
      text: "係数を調整して原子の数をそろえる",
      skill: "count",
      fallbackQuestion: "O をそろえたら、今度は H がずれていない？",
      keywords: ["そろえ", "合わせ", "調整", "係数を", "増やす"],
    },
    {
      id: "c4",
      text: "係数を最も簡単な整数比にする",
      skill: "simplify",
      fallbackQuestion: "4, 2, 4 でも釣り合うけど、そのままで答えにしていい？",
      keywords: ["簡単", "整数比", "約分", "割る", "最小", "分数"],
    },
  ],
  diagnostic: [
    {
      prompt: "H₂ + O₂ → H₂O の係数をつけるとき、やってはいけないことは？",
      options: [
        { label: "H₂O を H₂O₂ に書きかえる", mistakeStep: null },
        { label: "H₂O の前に 2 をつける", mistakeStep: "c1" },
        { label: "H₂ の前に 2 をつける", mistakeStep: "c1" },
        { label: "O の数から先にそろえる", mistakeStep: "c1" },
      ],
    },
    {
      prompt: "2H₂O に含まれる H 原子の数は？",
      options: [
        { label: "4", mistakeStep: null },
        { label: "2", mistakeStep: "c2" },
        { label: "3", mistakeStep: "c2" },
        { label: "6", mistakeStep: "c2" },
      ],
    },
    {
      prompt: "□N₂ + □H₂ → □NH₃ の係数（左から）は？",
      options: [
        { label: "1, 3, 2", mistakeStep: null },
        { label: "2, 6, 4", mistakeStep: "c4" },
        { label: "1, 1, 1", mistakeStep: "c3" },
        { label: "1, 3, 1", mistakeStep: "c3" },
      ],
    },
    {
      prompt: "□Mg + □O₂ → □MgO の係数（左から）は？",
      options: [
        { label: "2, 1, 2", mistakeStep: null },
        { label: "1, 1, 1", mistakeStep: "c3" },
        { label: "4, 2, 4", mistakeStep: "c4" },
        { label: "1, 1/2, 1", mistakeStep: "c4" },
      ],
    },
  ],
  makePractice,
};
