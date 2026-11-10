// 式の展開：生徒が組み立てた式を項ごとに読み、正しい答えと比べて「どこで・何を」まちがえたかを見分ける。
// 見分けるのはプログラム（AIは使わない）。問題の式からかけ算の組を全部作り、項ごとに「どの組から出てくるか」を持っておく。
//   ・符号だけちがう … 1組だけから出る項なら「かけたときの符号」、2組以上をまとめる項なら「同類項をまとめる」
//   ・数がちがう   … 1組だけから出る項なら「すべての項どうしをかける」、まとめる項なら「同類項をまとめる」
//   ・項が無い     … 「すべての項どうしをかける」（かけ忘れ）
//   ・同じ文字の項が2つ残っている … 「同類項をまとめる」
// 手順の id は式の展開の単元（lib/units/math/math1.ts）と同じ：s1 かける / s2 符号 / s3 まとめる

export type Mono = string; // "x^2", "xy", "y^2", "x", ""（数だけ）
export type Term = { key: Mono; coef: number };

const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };

// 画面の書き方（− や ² ）を、読みやすい形（- や ^2）にそろえる
function normalize(s: string): string {
  return s
    .replace(/[−–ー]/g, "-")
    .replace(/[＋]/g, "+")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => "^" + [...m].map((c) => SUP[c]).join(""))
    .replace(/\s+/g, "");
}

// 文字の部分（"xy", "x^2"）を、文字ごとの次数にする
function monoOf(vars: string): Map<string, number> | null {
  const m = new Map<string, number>();
  const re = /([a-z])(?:\^(\d+))?/g;
  let used = 0;
  for (const g of vars.matchAll(re)) {
    m.set(g[1], (m.get(g[1]) ?? 0) + Number(g[2] ?? 1));
    used += g[0].length;
  }
  return used === vars.length ? m : null;
}

const keyOf = (m: Map<string, number>): Mono =>
  [...m.entries()]
    .filter(([, e]) => e > 0)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([v, e]) => (e === 1 ? v : `${v}^${e}`))
    .join("");

const parseKey = (k: Mono) => monoOf(k) ?? new Map<string, number>();

// "x^2 - 2x - 15" → 項の列（まとめずに、書いた順のまま）。読めなければ null
export function parseTerms(s: string): Term[] | null {
  const t = normalize(s);
  if (!t) return null;
  const parts = t.match(/[+-]?[^+-]+/g);
  if (!parts || parts.join("") !== t) return null;
  const out: Term[] = [];
  for (const p of parts) {
    const g = /^([+-]?)(\d*)([a-z^0-9]*)$/.exec(p);
    if (!g || (!g[2] && !g[3])) return null;
    const vars = g[3];
    if (vars && !/^[a-z]/.test(vars)) return null; // 「3²」のように数に指数は付けない
    const m = monoOf(vars);
    if (!m) return null;
    const c = (g[1] === "-" ? -1 : 1) * (g[2] ? Number(g[2]) : 1);
    out.push({ key: keyOf(m), coef: c });
  }
  return out;
}

// 項をまとめる（同じ文字の項を足す。0 になった項は消す）
export function collect(terms: Term[]): Map<Mono, number> {
  const m = new Map<Mono, number>();
  for (const t of terms) m.set(t.key, (m.get(t.key) ?? 0) + t.coef);
  for (const [k, v] of m) if (v === 0) m.delete(k);
  return m;
}

const mulKey = (a: Mono, b: Mono): Mono => {
  const m = parseKey(a);
  for (const [v, e] of parseKey(b)) m.set(v, (m.get(v) ?? 0) + e);
  return keyOf(m);
};

// 項を "−5", "2x", "x²", "−y²" の形で書く
export function termText(t: Term, first = true): string {
  const a = Math.abs(t.coef);
  const body =
    t.key === ""
      ? `${a}`
      : `${a === 1 ? "" : a}${t.key.replace(/\^(\d+)/g, (_, d: string) => [...d].map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]).join(""))}`;
  if (first) return `${t.coef < 0 ? "−" : ""}${body}`;
  return `${t.coef < 0 ? "−" : "+"} ${body}`;
}

// 項の種類の呼び名
export function monoName(k: Mono): string {
  if (k === "") return "数だけの項";
  return `${termText({ key: k, coef: 1 })} の項`;
}

export type Pair = { a: Term; b: Term; key: Mono; coef: number };

export type ExpandProblem = { factors: [Term[], Term[]]; pairs: Pair[]; answer: Map<Mono, number> };

// 問題文 "(x + 3)(x − 5) を展開すると？" "(2x − 3)² を展開すると？" を読む
export function parseExpandProblem(display: string): ExpandProblem | null {
  const expr = normalize(display.split("を")[0]);
  const g = /^\(([^()]+)\)(?:\(([^()]+)\)|\^2)$/.exec(expr);
  if (!g) return null;
  const A = parseTerms(g[1]);
  const B = parseTerms(g[2] ?? g[1]);
  if (!A || !B) return null;
  const pairs: Pair[] = A.flatMap((a) => B.map((b) => ({ a, b, key: mulKey(a.key, b.key), coef: a.coef * b.coef })));
  return { factors: [A, B], pairs, answer: collect(pairs) };
}

export type TermKind = "ok" | "sign" | "number" | "missing" | "extra" | "unmerged";
export type TermCheck = {
  key: Mono;
  want: number;
  got: number;
  kind: TermKind;
  stepId: "s1" | "s2" | "s3" | null;
  pairs: Pair[]; // この項が出てくる、かけ算の組
};
export type Diagnosis = { correct: boolean; terms: TermCheck[]; stepId: "s1" | "s2" | "s3" | null };

const STEP_ORDER = ["s1", "s2", "s3"] as const;

// 組み立てた式を、問題の正しい答えと項ごとに比べる。式が読めなければ null
export function diagnoseExpand(p: ExpandProblem, built: string): Diagnosis | null {
  const raw = parseTerms(built);
  if (!raw) return null;
  const got = collect(raw);
  // 同じ文字の項を2つ以上書いた（まとめていない）
  const counts = new Map<Mono, number>();
  for (const t of raw) counts.set(t.key, (counts.get(t.key) ?? 0) + 1);

  // 次数の高い順（答えの並び）に見る
  const keys = [...new Set([...p.answer.keys(), ...got.keys(), ...[...counts.keys()]])].sort(
    (a, b) => degree(b) - degree(a) || (a < b ? -1 : 1),
  );
  const terms: TermCheck[] = keys.map((key) => {
    const want = p.answer.get(key) ?? 0;
    const g = got.get(key) ?? 0;
    const pairs = p.pairs.filter((x) => x.key === key);
    const combined = pairs.length >= 2;
    const base = { key, want, got: g, pairs };
    if ((counts.get(key) ?? 0) >= 2) return { ...base, kind: "unmerged", stepId: "s3" } as TermCheck;
    if (want === g) return { ...base, kind: "ok", stepId: null } as TermCheck;
    if (g === 0) return { ...base, kind: "missing", stepId: "s1" } as TermCheck;
    // 消えるはずの項が残っている（まとめると 0 になる）／問題に出てこない項
    if (want === 0) return { ...base, kind: "extra", stepId: pairs.length ? "s3" : "s1" } as TermCheck;
    if (g === -want) return { ...base, kind: "sign", stepId: combined ? "s3" : "s2" } as TermCheck;
    // 数がちがう：1組だけから出る項はかけ方、まとめる項はまとめ方（選択肢の作り方 math1.ts と同じ分け方）
    return { ...base, kind: "number", stepId: combined ? "s3" : "s1" } as TermCheck;
  });
  const wrong = terms.filter((t) => t.kind !== "ok");
  const stepId = STEP_ORDER.find((s) => wrong.some((t) => t.stepId === s)) ?? (wrong.length ? "s1" : null);
  return { correct: wrong.length === 0, terms, stepId };
}

function degree(k: Mono): number {
  let d = 0;
  for (const [, e] of parseKey(k)) d += e;
  return d;
}

// 項ごとの一言（答えの数そのものは言わない。どの組を見直せばよいかを言う）
export function termHint(t: TermCheck): string {
  const name = monoName(t.key);
  const from = t.pairs.map((x) => `${paren(x.a)}×${paren(x.b)}`).join(" と ");
  switch (t.kind) {
    case "ok":
      return `${name}は合っています。`;
    case "sign":
      return t.pairs.length >= 2
        ? `${name}は、数は合っていて符号だけちがいます。${from} をまとめるときの符号を見直そう。`
        : `${name}は、数は合っていて符号だけちがいます。${from} の符号を見直そう。`;
    case "number":
      return t.pairs.length >= 2
        ? `${name}の数がちがいます。${from} を全部足したか見直そう。`
        : `${name}の数がちがいます。${from} のかけ算を見直そう。`;
    case "missing":
      return `${name}がありません。${from} をかけ忘れていない？`;
    case "extra":
      return t.pairs.length
        ? `${name}は、まとめると消えるはずです。${from} を足してみよう。`
        : `${name}は、この問題のかけ算からは出てきません。`;
    case "unmerged":
      return `${name}が2つ以上残っています。同じ文字の項はまとめよう。`;
  }
}

const paren = (t: Term) => (t.coef < 0 ? `(${termText(t)})` : termText(t));
