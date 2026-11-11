// 演習の答えを「カードを並べて組み立てる」ための共通の仕組み（どの単元でも使う）。
// ・答えと選択肢を記号（カード）に分け、その問題で使うカードを決める。正解にしか出ない記号だけにならないよう、
//   まちがいの選択肢の記号も入れる
// ・全選択肢に共通する頭（「x =」など）と単位（「通り」など）は、欄の外に固定で出す
// ・言葉の答え（「必要十分条件」など）は組み立てに向かないので、選択式のまま（null を返す）
// ・組み立てた答えは、正しい答えと「同じ式か」で比べる（項の順番・かっこの順番・「,」で並べた答えの順番は問わない）
// ・まちがいは、まちがいの選択肢と同じなら、その選択肢の手順。符号だけちがうなら符号の手順。どちらでもなければ本人に聞く

import { collect, parseTerms } from "@/lib/expr";
import type { Practice, Unit } from "@/lib/types";

const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
const JA = /[぀-ヿ一-鿿々、。・「」]/;
// カードを置く順（よく使う文字が先）
const ORDER = ["x", "y", "a", "b", "k", "n", "i", "π", "√", "^", "/", "(", ")", "°", "±", ".", "·", ":", ",", "=", "<", ">", "≦", "≧", "+", "−"];
// 式を区切る記号（組み立てた式で、この記号の間を1つのかたまりに見せる）
export const SEPARATORS = new Set(["+", "−", "=", "<", ">", "≦", "≧", ",", ":", "±"]);
const MAX_KEYS = 16;

// 記号の列にする。言葉が混ざっていたら null
export function tokenize(label: string): string[] | null {
  const s = label.replace(/[-–]/g, "−");
  // 英単語（3文字以上の英字のつながり）は組み立てに向かない
  if (/[A-Za-z]{3,}/.test(s)) return null;
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === " " || c === "　") continue;
    if (SUP[c]) {
      out.push("^");
      while (i < s.length && SUP[s[i]]) out.push(SUP[s[i++]]);
      i--;
      continue;
    }
    if (JA.test(c) || /[₀-₉]/.test(c)) return null;
    out.push(c);
  }
  return out.length ? out : null;
}

export type CardSetup = {
  keys: string[]; // 数字（0〜9）以外のカード
  prefix: string[]; // 欄の前に固定で出す記号（例：x =）
  suffix: string; // 欄の後に固定で出す単位（例：通り）
  answer: string[]; // 正しい答え（頭と単位をのぞいた記号の列）
  options: { tokens: string[]; mistakeStep: string | null }[];
};

// 全部に共通する末尾の言葉（単位）
function commonSuffix(labels: string[]): string {
  let s = labels[0];
  for (const l of labels) while (s && !l.endsWith(s)) s = s.slice(1);
  // 単位として切り出すのは言葉だけ（数や記号は答えの一部）
  const m = /[぀-ヿ一-鿿]+$/.exec(s);
  return m ? m[0] : "";
}

// 全部に共通する、最初の「=」までの頭（x = 、a(n) = など）
function commonPrefix(lists: string[][]): string[] {
  const first = lists[0];
  const eq = first.indexOf("=");
  if (eq < 1 || eq > 5) return [];
  const head = first.slice(0, eq + 1);
  return lists.every((t) => t.length > head.length && head.every((x, i) => t[i] === x)) ? head : [];
}

// この問題をカードで答えられるなら、使うカードなどを返す。向かなければ null
export function cardSetup(p: Practice): CardSetup | null {
  const labels = [p.answer, ...p.options.map((o) => o.label)];
  const suffix = commonSuffix(labels);
  const strip = (l: string) => (suffix ? l.slice(0, l.length - suffix.length) : l);
  const lists = labels.map((l) => tokenize(strip(l)));
  if (lists.some((t) => t === null)) return null;
  const toks = lists as string[][];
  const prefix = commonPrefix(toks);
  const body = toks.map((t) => t.slice(prefix.length));
  // 「+」「−」はいつも出す（答えに出てくる記号だけにすると、答えの形の手がかりになるため）
  const symbols = new Set(["+", "−", ...body.flat().filter((c) => !/\d/.test(c))]);
  if (symbols.size > MAX_KEYS) return null;
  const keys = [...symbols].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
  return {
    keys,
    prefix,
    suffix,
    answer: body[0],
    options: p.options.map((o, i) => ({ tokens: body[i + 1], mistakeStep: o.mistakeStep })),
  };
}

const rank = (c: string) => {
  const i = ORDER.indexOf(c);
  return i < 0 ? ORDER.length : i;
};

// ── 同じ答えか
const join = (t: string[]) => t.join("");

// かっこの外の「,」で分ける
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const c of s) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

function polyKey(s: string): string | null {
  if (/[=<>≦≧,()√/π°±:·]/.test(s)) return null;
  const t = parseTerms(s);
  if (!t) return null;
  return JSON.stringify([...collect(t)].sort(([a], [b]) => (a < b ? -1 : 1)));
}

// 2(x + 4)(x − 4) と 2(x − 4)(x + 4) を同じに
function factorKey(s: string): string | null {
  const m = /^(−?\d*)((?:\([^()]+\)(?:\^\d+)?){2,})$/.exec(s);
  if (!m) return null;
  const parts = m[2].match(/\([^()]+\)(?:\^\d+)?/g)!;
  return m[1] + "|" + [...parts].sort().join("");
}

// unordered：「x = 2, −1/2」のような解の並びで、順番を問わないとき（係数の並び「2, 1, 2」は順番が大事なので問う）
export function sameAnswer(a: string[], b: string[], unordered = false): boolean {
  const x = join(a);
  const y = join(b);
  if (x === y) return true;
  const px = polyKey(x);
  if (px && px === polyKey(y)) return true;
  const fx = factorKey(x);
  if (fx && fx === factorKey(y)) return true;
  // 「x = 2, −1/2」のように、かっこの外の「,」で並べた答えは順番を問わない
  const sx = splitTop(x);
  const sy = splitTop(y);
  if (unordered && sx.length > 1 && sx.length === sy.length) return [...sx].sort().join(",") === [...sy].sort().join(",");
  return false;
}

// 符号を1か所だけ入れかえた（+ ↔ −、− を付けた・取った）ものが正しい答えと同じか
function signOnly(built: string[], answer: string[], unordered: boolean): boolean {
  const variants: string[][] = [];
  built.forEach((c, i) => {
    if (c === "+") variants.push([...built.slice(0, i), "−", ...built.slice(i + 1)]);
    if (c === "−") {
      variants.push([...built.slice(0, i), "+", ...built.slice(i + 1)]);
      variants.push([...built.slice(0, i), ...built.slice(i + 1)]);
    }
  });
  variants.push(["−", ...built]);
  return variants.some((v) => sameAnswer(v, answer, unordered));
}

export type CardJudge =
  | { kind: "correct" }
  // まちがいの選択肢と同じ（どの手順でまちがえたかが分かる）
  | { kind: "known"; stepId: string }
  // 符号だけちがう
  | { kind: "sign"; stepId: string | null }
  // どの手順か分からない（本人に聞く）
  | { kind: "unknown" };

// 「x =」のような頭があるとき（解を並べた答え）は、「,」の順番を問わない
const isSolutionList = (setup: CardSetup) => setup.prefix.at(-1) === "=";

export function judgeCards(unit: Unit, setup: CardSetup, built: string[]): CardJudge {
  const un = isSolutionList(setup);
  if (sameAnswer(built, setup.answer, un)) return { kind: "correct" };
  const hit = setup.options.find((o) => o.mistakeStep && sameAnswer(built, o.tokens, un));
  if (hit) return { kind: "known", stepId: hit.mistakeStep! };
  if (signOnly(built, setup.answer, un)) {
    const sign = unit.steps.find((s) => s.skill === "sign");
    return { kind: "sign", stepId: sign?.id ?? null };
  }
  return { kind: "unknown" };
}

// i 枚目のカードが累乗（^ とそのあとの数字）の一部なら、累乗全体の範囲 [始まり, 終わりの次] を返す。
// 画面では ^ が見えないので、消すときは ^ と数字をまとめて消す
export function exponentRange(cards: string[], i: number): [number, number] | null {
  const digit = (c: string | undefined) => c !== undefined && /^\d$/.test(c);
  let start = i;
  if (cards[i] !== "^") {
    if (!digit(cards[i])) return null;
    while (start >= 0 && digit(cards[start])) start--;
    if (start < 0 || cards[start] !== "^") return null;
  }
  let end = start + 1;
  while (digit(cards[end])) end++;
  return [start, end];
}

// 記録・表示用の文字にする（^2 → ²、区切りの前後に空白）
const SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
export function showTokens(t: string[]): string {
  return join(t)
    .replace(/\^(\d+)/g, (_, d: string) => [...d].map((c) => SUPS[Number(c)]).join(""))
    .replace(/([+=<>≦≧]|(?<=[^(^=<>≦≧,±:])−)/g, " $1 ")
    .replace(/,/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}
