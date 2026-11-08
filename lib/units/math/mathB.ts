// 数学B（試作）。問題は毎回数字が変わる。

import { gcd, pick } from "@/lib/rng";
import { mathUnit } from "./define";
import { co, dec, frac, nz, poly, ri, rootFrac } from "./fmt";

const C = "数学B";

// 数列の項を「a, b, c, …」で
const terms = (xs: number[]) => `${xs.join(", ")}, …`;
// 負の数はかっこでくくる（累乗の底）
const par = (n: number) => (n < 0 ? `(${n})` : `${n}`);

export const sequence = mathUnit({
  id: "sequence",
  course: C,
  title: "等差数列・等比数列",
  example: "3, 7, 11, … の第10項",
  steps: [
    ["s1", "初項と、公差（等差）か公比（等比）かを正しく読み取る", "condition", "2, 6, 18 は、となりどうしの差が同じ？ 比が同じ？ それはいくつ？", ["差", "比", "等差", "等比", "公差", "公比"]],
    ["s2", "一般項の公式 a + (n - 1)d や ar^(n-1) に代入する（初項を忘れない）", "substitute", "初項 5、公差 -3 を一般項の式に入れると？", ["一般項", "公式", "代入", "公差", "公比"]],
    ["s3", "第 n 項までに公差・公比がかかるのは n - 1 回", "calc", "第10項までに、公差 4 は何回足される？", ["n-1", "回", "1つ少ない", "何回"]],
  ],
  gens: [
    (r) => {
      const a = ri(r, -5, 9);
      const d = nz(r, -5, 6);
      const n = ri(r, 6, 20);
      return {
        q: `等差数列 ${terms([a, a + d, a + 2 * d])} の第${n}項は？`,
        a: `${a + (n - 1) * d}`,
        w: [[`${a + n * d}`, "s3"], [`${(n - 1) * d}`, "s2"], [`${a + (n - 1) * (a + d)}`, "s1"]],
      };
    },
    (r) => {
      const a = nz(r, -3, 4);
      const k = pick(r, [2, 3, -2]);
      const n = ri(r, 4, 7);
      return {
        q: `等比数列 ${terms([a, a * k, a * k * k])} の第${n}項は？`,
        a: `${a * k ** (n - 1)}`,
        w: [[`${a * k ** n}`, "s3"], [`${(a * k) ** (n - 1)}`, "s2"], [`${a + (n - 1) * (a * k - a)}`, "s1"]],
      };
    },
    (r) => {
      const a = ri(r, -5, 12);
      const d = nz(r, -6, -1);
      const n = ri(r, 5, 15);
      return {
        q: `初項 ${a}、公差 ${d} の等差数列の第${n}項は？`,
        a: `${a + (n - 1) * d}`,
        w: [[`${a + n * d}`, "s3"], [`${(n - 1) * d}`, "s2"], [`${a - (n - 1) * d}`, "s1"]],
      };
    },
  ],
});

// n(An + B)/2 の形
function halfForm(A: number, B: number) {
  const g = gcd(gcd(A, B), 2) || 1;
  const inner = poly([A / g, B / g], "n");
  return `n(${inner})${g === 2 ? "" : "/2"}`;
}

export const sigma = mathUnit({
  id: "sigma",
  course: C,
  title: "Σ の計算",
  example: "Σ[k=1→10] (2k + 1)",
  steps: [
    ["s1", "Σ を項ごとに分けて、係数を外に出す", "rearrange", "Σ(2k + 1) は、どんな2つの Σ に分けられる？", ["分け", "外に出", "係数", "項ごと"]],
    ["s2", "Σk = n(n + 1)/2、Σk² = n(n + 1)(2n + 1)/6 を当てはめる", "formula", "1 から 10 までの k の和は、どの公式で出す？", ["公式", "n(n+1)", "和", "2乗の和"]],
    ["s3", "定数の Σ は「定数 × 項の数」にする", "calc", "Σ[k=1→10] 1 は、いくつ？", ["定数", "項の数", "n倍", "10倍"]],
  ],
  gens: [
    (r) => {
      const p = ri(r, 2, 5);
      const c = nz(r, -4, 5);
      const n = ri(r, 5, 12);
      const S = (n * (n + 1)) / 2;
      return {
        q: `Σ[k=1→${n}] (${poly([p, c], "k")}) の値は？`,
        a: `${p * S + c * n}`,
        w: [[`${p * S + c}`, "s3"], [`${p * n * (n + 1) + c * n}`, "s2"], [`${p * n + c}`, "s1"]],
      };
    },
    (r) => {
      const n = ri(r, 4, 10);
      const S = (n * (n + 1)) / 2;
      return {
        q: `Σ[k=1→${n}] k² の値は？`,
        a: `${(n * (n + 1) * (2 * n + 1)) / 6}`,
        w: [[`${S}`, "s2"], [`${S * S}`, "s2"], [`${n * n}`, "s1"]],
      };
    },
    (r) => {
      const p = ri(r, 2, 5);
      const c = nz(r, -5, 5);
      const B = p + 2 * c;
      if (B === 0) return null;
      return {
        q: `Σ[k=1→n] (${poly([p, c], "k")}) を n の式で表すと？`,
        a: halfForm(p, B),
        w: [[`${co(p)}n(n + 1)/2 ${c < 0 ? "-" : "+"} ${Math.abs(c)}`, "s3"], [`n(${poly([p, B], "n")})`, "s2"], [poly([p, c], "n"), "s1"]],
      };
    },
  ],
});

// a·r^(n-1) の書き方
const geo = (a: number, r: number, e: string) => `${a === 1 ? "" : a === -1 ? "-" : `${a}·`}${par(r)}^${e.length === 1 ? e : `(${e})`}`;

export const recurrence = mathUnit({
  id: "recurrence",
  course: C,
  title: "漸化式",
  example: "a₁ = 1, a(n+1) = 2a(n) + 1",
  steps: [
    ["s1", "漸化式の型（等差・等比・a(n+1) = p·a(n) + q）を見分ける", "formula", "a(n+1) = a(n) + 3 は、どんな数列を表している？", ["型", "等差", "等比", "見分け"]],
    ["s2", "α = pα + q を解いて、a(n) - α を等比数列にする", "rearrange", "a(n+1) = 2a(n) + 1 で、α = 2α + 1 を解くと α はいくつ？", ["特性方程式", "α", "変形", "引く", "足す"]],
    ["s3", "初項から一般項を決める（n - 1 乗・n - 1 回）", "calc", "初項 1、公比 2 の等比数列の一般項で、2 は何乗？", ["n-1", "初項", "乗", "回"]],
  ],
  gens: [
    (r) => {
      const a = nz(r, -5, 6);
      const d = ri(r, 2, 5);
      return {
        q: `a₁ = ${a}, a(n+1) = a(n) + ${d} で定まる数列の一般項は？`,
        a: `a(n) = ${poly([d, a - d], "n")}`,
        w: [[`a(n) = ${poly([d, a], "n")}`, "s3"], [`a(n) = ${geo(a, d, "n-1")}`, "s1"], [`a(n) = ${poly([a, d], "n")}`, "s1"]],
      };
    },
    (r) => {
      const a = nz(r, -3, 4);
      const k = pick(r, [2, 3, 5, -2, -3]);
      return {
        q: `a₁ = ${a}, a(n+1) = ${k}a(n) で定まる数列の一般項は？`,
        a: `a(n) = ${geo(a, k, "n-1")}`,
        w: [[`a(n) = ${geo(a, k, "n")}`, "s3"], [`a(n) = ${poly([k, a - k], "n")}`, "s1"], [`a(n) = ${par(a * k)}^(n-1)`, "s3"]],
      };
    },
    (r) => {
      const p = pick(r, [2, 3]);
      const al = nz(r, -4, 4);
      const qq = al * (1 - p);
      const a = ri(r, -4, 5);
      const c = a - al;
      if (c === 0 || a + al === 0) return null;
      const tail = (v: number) => (v < 0 ? ` - ${-v}` : ` + ${v}`);
      return {
        q: `a₁ = ${a}, a(n+1) = ${p}a(n)${tail(qq)} で定まる数列の一般項は？`,
        a: `a(n) = ${geo(c, p, "n-1")}${tail(al)}`,
        w: [[`a(n) = ${geo(a + al, p, "n-1")}${tail(-al)}`, "s2"], [`a(n) = ${geo(c, p, "n")}${tail(al)}`, "s3"], [`a(n) = ${poly([qq, a - qq], "n")}`, "s1"]],
      };
    },
  ],
});

const TRIALS: [string, string, number][] = [
  ["サイコロを投げる", "1の目が出る", 6],
  ["コインを投げる", "表が出る", 2],
  ["4択問題にでたらめに答える", "正解する", 4],
];

export const statInference = mathUnit({
  id: "stat-inference",
  course: C,
  title: "確率分布と統計的な推測",
  example: "サイコロを60回投げて1の目が出る回数",
  steps: [
    ["s1", "どの分布（二項分布・正規分布）かを見分ける", "formula", "サイコロを60回投げて1の目が出る回数は、どんな分布にしたがう？", ["二項分布", "正規分布", "分布", "見分け"]],
    ["s2", "E = np、V = np(1 - p)、Z = (X - m)/σ に正しく代入する", "substitute", "n = 60, p = 1/6 のとき、np はいくつ？", ["np", "代入", "公式", "標準化"]],
    ["s3", "標準偏差は分散の平方根にするなど、最後の計算をする", "calc", "分散が 25/3 のとき、標準偏差はいくつ？", ["平方根", "ルート", "標準偏差", "計算"]],
  ],
  gens: [
    (r) => {
      const [act, ev, k] = pick(r, TRIALS);
      const n = k * ri(r, 5, 20);
      return {
        q: `${act}ことを${n}回くり返すとき、${ev}回数 X の期待値は？`,
        a: `${n / k}`,
        w: [[frac(1, k), "s1"], [`${(n * (k - 1)) / k}`, "s2"], [`${n / 2 === n / k ? n / 4 : n / 2}`, "s1"]],
      };
    },
    (r) => {
      const [act, ev, k] = pick(r, TRIALS);
      const n = k * ri(r, 3, 20);
      const vn = n * (k - 1);
      const vd = k * k;
      return {
        q: `${act}ことを${n}回くり返すとき、${ev}回数 X の標準偏差は？`,
        a: rootFrac(vn, vd),
        w: [[frac(vn, vd), "s3"], [rootFrac(n, k), "s2"], [`${n / k}`, "s1"]],
      };
    },
    (r) => {
      const m = ri(r, 40, 70);
      const s = pick(r, [5, 10, 15, 20]);
      const z = pick(r, [-2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2, 2.5]);
      const x = m + s * z;
      return {
        q: `X が正規分布 N(${m}, ${s}²) にしたがうとき、X = ${x} を標準化した値 Z は？`,
        a: dec(z),
        w: [[dec(x - m), "s3"], [dec((x - m) / (s * s)), "s2"], [dec(x / s), "s2"]],
      };
    },
  ],
});

export const MATHB = [sequence, sigma, recurrence, statInference];
