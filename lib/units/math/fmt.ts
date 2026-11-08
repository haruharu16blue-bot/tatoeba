// 数学の問題を作るための、数と式の書き方の道具。
// マイナスは半角の - で書く（表示のときに define.ts が − に直す）。

import { gcd } from "@/lib/rng";
import type { Rng } from "@/lib/types";

// lo 以上 hi 以下の整数
export const ri = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
// 0 以外の整数
export function nz(rng: Rng, lo: number, hi: number) {
  for (;;) {
    const v = ri(rng, lo, hi);
    if (v !== 0) return v;
  }
}
export const coin = (rng: Rng) => rng() < 0.5;

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };
export const sup = (n: number) => (n === 1 ? "" : [...String(n)].map((c) => SUP[c]).join(""));
export const sub = (n: number) => [...String(n)].map((c) => SUB[c]).join("");
// x の累乗：x, x², x³ …（0乗は空）
export const xp = (e: number, v = "x") => (e === 0 ? "" : `${v}${sup(e)}`);

// 分数を約分して "3", "-5/2" の形に
export function frac(n: number, d = 1): string {
  if (d < 0) [n, d] = [-n, -d];
  const g = gcd(n, d) || 1;
  n /= g;
  d /= g;
  return d === 1 ? `${n}` : `${n < 0 ? "-" : ""}${Math.abs(n)}/${d}`;
}

// 分数の計算（[分子, 分母]）
export type Q = [number, number];
export const q = (n: number, d = 1): Q => {
  if (d < 0) [n, d] = [-n, -d];
  const g = gcd(n, d) || 1;
  return [n / g, d / g];
};
export const qadd = (a: Q, b: Q) => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
export const qsub = (a: Q, b: Q) => q(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
export const qmul = (a: Q, b: Q) => q(a[0] * b[0], a[1] * b[1]);
export const qdiv = (a: Q, b: Q) => q(a[0] * b[1], a[1] * b[0]);
export const qs = (a: Q) => frac(a[0], a[1]);

// 多項式（次数の高い順の係数）を "x² - 2x - 15" の形に
export function poly(cs: number[], v = "x"): string {
  const n = cs.length - 1;
  let out = "";
  cs.forEach((c, i) => {
    if (c === 0) return;
    const e = n - i;
    const a = Math.abs(c);
    const body = e === 0 ? `${a}` : `${a === 1 ? "" : a}${xp(e, v)}`;
    out += out === "" ? `${c < 0 ? "-" : ""}${body}` : ` ${c < 0 ? "-" : "+"} ${body}`;
  });
  return out || "0";
}
// ax + b
export const lin = (a: number, b: number, v = "x") => poly([a, b], v);
// (x - r)
export const fac = (r: number, v = "x") => `(${lin(1, -r, v)})`;

// 係数（1 は省く、-1 は "-"）
export const co = (c: number) => (c === 1 ? "" : c === -1 ? "-" : `${c}`);

// √k を a√b に（[a, b]）
export function sqrtParts(k: number): [number, number] {
  let out = 1;
  let inn = k;
  for (let f = 2; f * f <= inn; f++) {
    while (inn % (f * f) === 0) {
      inn /= f * f;
      out *= f;
    }
  }
  return [out, inn];
}
// c√k を最も簡単に（k=1 なら数だけ）
export function root(k: number, c = 1): string {
  if (k === 0) return "0";
  const [o, i] = sqrtParts(k);
  const a = c * o;
  if (i === 1) return `${a}`;
  return `${co(a)}√${i}`;
}
// √(n/d) を「a√b/c」の形に
export function rootFrac(n: number, d: number): string {
  const [nn, dd] = q(n, d);
  const [o, i] = sqrtParts(nn * dd);
  const [a, b] = q(o, dd);
  const top = i === 1 ? `${a}` : `${a === 1 ? "" : a}√${i}`;
  return b === 1 ? top : `${top}/${b}`;
}
// (A√k + B)/D の形（約分・符号もそろえる）
export function surd(A: number, k: number, B: number, D: number): string {
  if (D < 0) [A, B, D] = [-A, -B, -D];
  const g = gcd(gcd(A, B), D) || 1;
  [A, B, D] = [A / g, B / g, D / g];
  const r = A === 0 ? "" : `${co(A)}√${k}`;
  const num = r === "" ? `${B}` : B === 0 ? r : `${r} ${B < 0 ? "-" : "+"} ${Math.abs(B)}`;
  if (D === 1) return num;
  return A !== 0 && B !== 0 ? `(${num})/${D}` : `${num}/${D}`;
}

// 小数を短く（0.5, 1.25 など）
export const dec = (x: number) => `${Math.round(x * 1000) / 1000}`;

// 複素数 a + bi
export function cpx(a: number, b: number): string {
  if (b === 0) return `${a}`;
  const bi = `${Math.abs(b) === 1 ? "" : Math.abs(b)}i`;
  if (a === 0) return `${b < 0 ? "-" : ""}${bi}`;
  return `${a} ${b < 0 ? "-" : "+"} ${bi}`;
}

// 直線 y = mx + b（m, b は分数）
export function lineEq(m: Q, b: Q): string {
  const ms = m[0] === 0 ? "" : m[1] === 1 ? `${co(m[0])}x` : `${m[0] < 0 ? "-" : ""}(${Math.abs(m[0])}/${m[1]})x`;
  if (ms === "") return `y = ${qs(b)}`;
  if (b[0] === 0) return `y = ${ms}`;
  return `y = ${ms} ${b[0] < 0 ? "-" : "+"} ${qs([Math.abs(b[0]), b[1]])}`;
}

// 組合せ・順列・階乗
export const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));
export const nPr = (n: number, r: number) => fact(n) / fact(n - r);
export const nCr = (n: number, r: number) => nPr(n, r) / fact(r);

// 0 から 2π の角度（π/12 単位）を "π/3" などに
export function piStr(units12: number): string {
  if (units12 === 0) return "0";
  const [n, d] = q(units12, 12);
  const num = Math.abs(n) === 1 ? "π" : `${Math.abs(n)}π`;
  return `${n < 0 ? "-" : ""}${num}${d === 1 ? "" : `/${d}`}`;
}
