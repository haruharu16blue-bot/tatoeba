// 数学II（試作）。問題は毎回数字が変わる。

import { between, mark, plot } from "@/lib/figure";
import { pick, shuffle } from "@/lib/rng";
import { mathUnit } from "./define";
import { coin, co, cpx, fac, frac, lin, lineEq, nCr, nz, poly, q, qadd, qmul, qs, qsub, ri, root, sqrtParts, sub, sup, xp, type Q } from "./fmt";

const C = "数学II";

export const binomial = mathUnit({
  id: "binomial",
  course: C,
  title: "二項定理",
  example: "(x + 2)⁵ の x³ の係数",
  steps: [
    ["s1", "一般項 nCr a^(n-r) b^r を書く（b の係数も r 乗する）", "formula", "(2x - 1)⁴ の一般項で、2x の 2 は何乗される？", ["一般項", "nCr", "C", "乗"]],
    ["s2", "求める次数になる r を決める", "condition", "x³ の項になるのは、r がいくつのとき？", ["r", "次数", "何乗", "決める"]],
    ["s3", "符号と累乗を計算して係数を出す", "sign", "(-1)³ は正？負？", ["符号", "マイナス", "累乗", "計算"]],
  ],
  gens: [
    (r) => {
      const n = ri(r, 4, 6);
      const c = ri(r, 2, 3);
      const k = ri(r, 1, n - 1);
      if (2 * k === n) return null;
      return {
        q: `(x + ${c})${sup(n)} を展開したときの ${xp(k)} の係数は？`,
        a: `${nCr(n, k) * c ** (n - k)}`,
        w: [[`${nCr(n, k)}`, "s1"], [`${nCr(n, k) * c ** k}`, "s2"], [`${nCr(n, k) * c}`, "s3"]],
      };
    },
    (r) => {
      const n = ri(r, 3, 5);
      const p = ri(r, 2, 3);
      const c = ri(r, 1, 2);
      const k = ri(r, 1, n - 1);
      const v = nCr(n, k) * p ** k * (-c) ** (n - k);
      return {
        q: `(${lin(p, -c)})${sup(n)} を展開したときの ${xp(k)} の係数は？`,
        a: `${v}`,
        w: [[`${-v}`, "s3"], [`${nCr(n, k) * (-c) ** (n - k)}`, "s1"], [`${nCr(n, k) * p ** (n - k) * (-c) ** k}`, "s2"]],
      };
    },
    (r) => {
      const n = pick(r, [4, 6, 8]);
      const a = ri(r, 1, 2);
      const sg = coin(r) ? 1 : -1;
      const h = n / 2;
      const v = nCr(n, h) * (sg * a) ** h;
      return {
        q: `(x ${sg > 0 ? "+" : "-"} ${a === 1 ? "1" : a}/x)${sup(n)} を展開したときの定数項は？`,
        a: `${v}`,
        w: [[`${-v}`, "s3"], [`${nCr(n, h - 1) * (sg * a) ** (h - 1)}`, "s2"], [`${nCr(n, h)}`, "s1"]],
      };
    },
  ],
});

export const complexCalc = mathUnit({
  id: "complex-calc",
  course: C,
  title: "複素数の計算",
  example: "(2 + 3i)(1 - i)",
  steps: [
    ["s1", "文字式と同じように展開する", "calc", "(2 + 3i)(1 - i) で、かけ合わせる組は何組ある？", ["展開", "かける", "分配"]],
    ["s2", "i² を -1 に置きかえる", "substitute", "-3i² は、i² = -1 を使うといくつ？", ["i²", "-1", "マイナス1", "置きかえ"]],
    ["s3", "実部と虚部に分けてまとめる（分母は共役な複素数で実数にする）", "simplify", "分母が 1 - i のとき、分母と分子に何をかける？", ["実部", "虚部", "共役", "まとめ"]],
  ],
  gens: [
    (r) => {
      const [a, b, c, d] = [nz(r, -4, 4), nz(r, -4, 4), nz(r, -4, 4), nz(r, -4, 4)];
      return {
        q: `(${cpx(a, b)})(${cpx(c, d)}) を計算すると？`,
        a: cpx(a * c - b * d, a * d + b * c),
        w: [[cpx(a * c + b * d, a * d + b * c), "s2"], [cpx(a * c, b * d), "s1"], [cpx(a * c - b * d, -(a * d + b * c)), "s3"]],
      };
    },
    (r) => {
      // 答え z = p + qi と分母 w = c + di を決めて、分子 z·w を出す
      const [p, qq] = [nz(r, -3, 3), nz(r, -3, 3)];
      const [c, d] = [nz(r, -2, 2), nz(r, -2, 2)];
      const [na, nb] = [p * c - qq * d, p * d + qq * c];
      if (na === 0 || nb === 0) return null;
      const im = frac(Math.abs(nb), Math.abs(d));
      const naive = `${frac(na, c)} ${nb / d < 0 ? "-" : "+"} ${im === "1" ? "" : im}i`;
      return {
        q: `(${cpx(na, nb)})/(${cpx(c, d)}) を計算すると？`,
        a: cpx(p, qq),
        w: [[cpx(p, -qq), "s3"], [naive, "s1"], [cpx(-p, qq), "s2"]],
      };
    },
    (r) => {
      const [a, b] = [nz(r, -4, 4), nz(r, -4, 4)];
      return {
        q: `(${cpx(a, b)})² を計算すると？`,
        a: cpx(a * a - b * b, 2 * a * b),
        w: [[cpx(a * a + b * b, 2 * a * b), "s2"], [cpx(a * a - b * b, 0), "s1"], [cpx(a * a - b * b, -2 * a * b), "s3"]],
      };
    },
  ],
});

export const vieta = mathUnit({
  id: "vieta",
  course: C,
  title: "解と係数の関係",
  example: "x² - 3x + 5 = 0 の解 α, β で α² + β²",
  steps: [
    ["s1", "α + β = -b/a、αβ = c/a を書く（符号に注意）", "formula", "x² - 3x + 5 = 0 で、α + β は 3？ -3？", ["和", "積", "-b/a", "c/a", "解と係数"]],
    ["s2", "求めたい式を α + β と αβ だけで表す", "rearrange", "α² + β² を (α + β)² を使って書くと？", ["表す", "変形", "(α+β)²", "通分"]],
    ["s3", "値を代入して最後まで計算する", "substitute", "(α + β)² - 2αβ に、値を入れるといくつ？", ["代入", "入れる", "計算"]],
  ],
  gens: [
    (r) => {
      const p = nz(r, -6, 6);
      const c = nz(r, -9, 9);
      const s = -p;
      return {
        q: `${poly([1, p, c])} = 0 の2つの解を α, β とするとき α² + β² は？`,
        a: `${s * s - 2 * c}`,
        w: [[`${s * s + 2 * c}`, "s2"], [`${s * s - c}`, "s3"], [`${-s * s - 2 * c}`, "s1"]],
      };
    },
    (r) => {
      const a = ri(r, 1, 4);
      const b = nz(r, -7, 7);
      const c = nz(r, -7, 7);
      return {
        q: `${poly([a, b, c])} = 0 の2つの解を α, β とするとき 1/α + 1/β は？`,
        a: frac(-b, c),
        w: [[frac(b, c), "s1"], [frac(-c, b), "s2"], [frac(-b, a), "s3"]],
      };
    },
    (r) => {
      const s = nz(r, -6, 6);
      const p = nz(r, -9, 9);
      return {
        q: `和が ${s}、積が ${p} になる2数を解とする二次方程式は？`,
        a: `${poly([1, -s, p])} = 0`,
        w: [[`${poly([1, s, p])} = 0`, "s1"], [`${poly([1, -p, s])} = 0`, "s2"], [`${poly([1, -s, -p])} = 0`, "s1"]],
      };
    },
  ],
});

const P3 = (cs: number[], x: number) => cs.reduce((t, c) => t * x + c, 0);

export const factorTheorem = mathUnit({
  id: "factor-theorem",
  course: C,
  title: "剰余の定理・因数定理",
  example: "x³ - 2x² + 3x - 4 を x - 2 で割った余り",
  steps: [
    ["s1", "x - a で割った余りは P(a)（a の符号に注意）", "sign", "x - 2 で割った余りを出すには、x に 2 と -2 のどちらを入れる？", ["P(a)", "代入", "符号", "2を入れ"]],
    ["s2", "P(a) を正確に計算する", "substitute", "P(2) = 8 - 8 + 6 - 4 はいくつ？", ["計算", "代入", "入れる"]],
    ["s3", "因数が見つかったら、割り算で残りの因数を出しきる", "calc", "x³ - 7x + 6 を x - 1 で割ると、商は何？ それはまだ分解できる？", ["割り算", "商", "組立除法", "残り", "まだ"]],
  ],
  gens: [
    (r) => {
      const cs = [1, ri(r, -4, 4), ri(r, -5, 5), nz(r, -6, 6)];
      const a = nz(r, -3, 3);
      const v = P3(cs, a);
      return {
        q: `P(x) = ${poly(cs)} を ${lin(1, -a)} で割った余りは？`,
        a: `${v}`,
        w: [[`${P3(cs, -a)}`, "s1"], [`${v - 2 * a ** 3}`, "s2"], [`${v - 2 * cs[3]}`, "s2"]],
      };
    },
    (r) => {
      const a = pick(r, [1, -1, 2, -2]);
      const k = nz(r, -8, 8);
      const c = -(a ** 3) - k * a;
      if (c === 0) return null;
      return {
        q: `P(x) = x³ + kx ${c < 0 ? "-" : "+"} ${Math.abs(c)} が ${lin(1, -a)} で割り切れるとき、k の値は？`,
        a: `k = ${k}`,
        w: [[`k = ${frac(c - a ** 3, a)}`, "s1"], [`k = ${-k}`, "s2"], [`k = ${frac(a ** 3 - c, a)}`, "s2"]],
      };
    },
    (r) => {
      const r1 = pick(r, [1, -1, 2, -2]);
      const [r2, r3] = [nz(r, -5, 5), nz(r, -5, 5)];
      if (new Set([r1, r2, r3]).size < 3 || r2 === -r3) return null;
      const [x, y, z] = [r1, r2, r3].sort((u, v) => u - v);
      // (x - x)(x - y)(x - z) を展開
      const cs = [1, -(x + y + z), x * y + y * z + z * x, -x * y * z];
      const quad = [1, -(r2 + r3), r2 * r3];
      return {
        q: `${poly(cs)} を因数分解すると？`,
        a: `${fac(x)}${fac(y)}${fac(z)}`,
        w: [[`${fac(-z)}${fac(-y)}${fac(-x)}`, "s1"], [`${fac(r1)}(${poly(quad)})`, "s3"], [`${fac(x)}${fac(-y)}${fac(z)}`, "s2"]],
      };
    },
  ],
});

export const lineEquation = mathUnit({
  id: "line-equation",
  course: C,
  title: "直線の方程式",
  example: "2点 (1, 2), (3, 8) を通る直線",
  exampleFigure: { axes: true, aspect: "free", items: [{ t: "line", pts: plot((x) => 3 * x - 1, 0, 3.6) }, ...mark([1, 2], "(1, 2)", [-1, 0.4]), ...mark([3, 8], "(3, 8)", [-1, 0.4])] },
  steps: [
    ["s1", "傾き（y の増加量 ÷ x の増加量）を求める", "rate", "(1, 2) から (3, 8) まで、x と y はそれぞれいくつ増えた？", ["傾き", "増加量", "割る", "変化の割合"]],
    ["s2", "y - y₁ = m(x - x₁) に点を代入する", "substitute", "傾き 3 で (1, 2) を通る直線の式は、どう書き始める？", ["代入", "点", "通る", "y - "]],
    ["s3", "平行なら傾きが等しい、垂直なら傾きの積が -1", "condition", "傾き 2 の直線に垂直な直線の傾きは？", ["垂直", "平行", "積", "-1", "逆数"]],
  ],
  gens: [
    (r) => {
      const m = nz(r, -4, 4);
      const b = ri(r, -6, 6);
      const x1 = ri(r, -3, 3);
      const x2 = x1 + ri(r, 1, 4);
      const [y1, y2] = [m * x1 + b, m * x2 + b];
      const through = (mm: Q): string => lineEq(mm, qsub(q(y1), qmul(mm, q(x1))));
      return {
        q: `2点 (${x1}, ${y1}), (${x2}, ${y2}) を通る直線の方程式は？`,
        a: lineEq(q(m), q(b)),
        w: [[through(q(1, m)), "s1"], [lineEq(q(m), q(y1)), "s2"], [through(q(-m)), "s1"]],
      };
    },
    (r) => {
      const k = nz(r, -3, 3);
      const c = ri(r, -5, 5);
      const [px, py] = [nz(r, -4, 4), ri(r, -4, 4)];
      const through = (mm: Q) => lineEq(mm, qsub(q(py), qmul(mm, q(px))));
      return {
        q: `点 (${px}, ${py}) を通り、直線 ${lineEq(q(k), q(c))} に垂直な直線の方程式は？`,
        a: through(q(-1, k)),
        w: [[through(q(k)), "s3"], [through(q(1, k)), "s3"], [lineEq(q(-1, k), q(py)), "s2"]],
      };
    },
    (r) => {
      const k = pick(r, [1, 2, 3, -1, -2, -3]);
      const a = nz(r, -4, 4);
      const mm = -a * k;
      const c = nz(r, -5, 5);
      const e = nz(r, -5, 5);
      return {
        q: `2直線 ${poly([k, 0])} - y ${c < 0 ? "-" : "+"} ${Math.abs(c)} = 0 と ${co(mm)}x + ay ${e < 0 ? "-" : "+"} ${Math.abs(e)} = 0 が平行になる a の値は？`,
        a: `a = ${a}`,
        w: [[`a = ${k * mm}`, "s3"], [`a = ${-a}`, "s1"], [`a = ${frac(1, a)}`, "s1"]],
      };
    },
  ],
});

// (x - p)² + (y - q)² の書き方
const sq = (v: string, p: number) => (p === 0 ? `${v}²` : `(${lin(1, -p, v)})²`);
// 「 + 4x」「 - 6y」のような項（0 なら書かない）
const term = (k: number, v: string) => (k === 0 ? "" : ` ${k < 0 ? "-" : "+"} ${Math.abs(k) === 1 && v ? "" : Math.abs(k)}${v}`);
const center = (p: number, qq: number, rad: string) => `中心 (${p}, ${qq})、半径 ${rad}`;

export const circleEquation = mathUnit({
  id: "circle-equation",
  course: C,
  title: "円の方程式",
  example: "x² + y² - 4x + 6y - 3 = 0 の中心と半径",
  exampleFigure: {
    axes: true,
    aspect: "equal",
    items: [
      { t: "circle", c: [2, -3], r: 4 },
      { t: "line", pts: [[2, -3], [6, -3]], dash: true },
      { t: "label", at: [4, -3], text: "半径 ?", dir: [0, 1], off: 12, ask: true },
      ...mark([2, -3], "中心 ?", [-1, -1], true),
    ],
  },
  steps: [
    ["s1", "x と y それぞれ平方完成して、定数を右辺に集める", "formula", "x² - 4x を平方完成すると、いくつ引くことになる？ 右辺はいくつになる？", ["平方完成", "右辺", "集め", "定数"]],
    ["s2", "中心の座標を符号に気をつけて読む", "sign", "(x - 2)² + (y + 3)² = 16 の中心の y 座標は 3？ -3？", ["中心", "符号", "座標"]],
    ["s3", "半径は右辺の平方根にする", "calc", "右辺が 16 のとき、半径はいくつ？", ["半径", "ルート", "平方根", "2乗"]],
  ],
  gens: [
    (r) => {
      const [p, qq] = [nz(r, -5, 5), nz(r, -5, 5)];
      const rad = ri(r, 1, 6);
      const c = p * p + qq * qq - rad * rad;
      if (c === 0) return null;
      return {
        q: `x² + y²${term(-2 * p, "x")}${term(-2 * qq, "y")}${term(c, "")} = 0 の中心と半径は？`,
        a: center(p, qq, `${rad}`),
        w: [[center(-p, -qq, `${rad}`), "s2"], [center(p, qq, `${rad * rad}`), "s3"], [center(p, qq, root(p * p + qq * qq)), "s1"]],
      };
    },
    (r) => {
      const [p, qq] = [nz(r, -4, 4), nz(r, -4, 4)];
      const [dx, dy] = [nz(r, -4, 4), nz(r, -4, 4)];
      const r2 = dx * dx + dy * dy;
      return {
        q: `中心 (${p}, ${qq}) で、点 (${p + dx}, ${qq + dy}) を通る円の方程式は？`,
        a: `${sq("x", p)} + ${sq("y", qq)} = ${r2}`,
        w: [[`${sq("x", -p)} + ${sq("y", -qq)} = ${r2}`, "s2"], [`${sq("x", p)} + ${sq("y", qq)} = ${root(r2)}`, "s3"], [`${sq("x", p)} + ${sq("y", qq)} = ${(Math.abs(dx) + Math.abs(dy)) ** 2}`, "s1"]],
      };
    },
    (r) => {
      const [p, qq] = [nz(r, -4, 4), nz(r, -4, 4)];
      const rad = ri(r, 1, 5);
      const c = p * p + qq * qq - rad * rad;
      const big = 4 * p * p + 4 * qq * qq - 2 * c;
      if (big <= 0) return null;
      return {
        q: `2x² + 2y²${term(-4 * p, "x")}${term(-4 * qq, "y")}${term(2 * c, "")} = 0 の中心と半径は？`,
        a: center(p, qq, `${rad}`),
        w: [[center(2 * p, 2 * qq, root(big)), "s1"], [center(-p, -qq, `${rad}`), "s2"], [center(p, qq, `${rad * rad}`), "s3"]],
      };
    },
  ],
});

// 加法定理：sin・cos の値を (係数, √の中) の組の和 / 4 で表す
type Exact = Map<number, number>; // 根号の中 → 係数（全体を 4 で割る）
// 角度ごとの [sin, cos]。値は ±√k/2 の k（4 は 1）。符号つき
const T2: Record<number, [number, number]> = {
  0: [0, 4], 30: [1, 3], 45: [2, 2], 60: [3, 1], 90: [4, 0], 120: [3, -1], 135: [2, -2], 150: [1, -3],
  180: [0, -4], 210: [-1, -3], 225: [-2, -2], 240: [-3, -1], 270: [-4, 0], 300: [-3, 1], 315: [-2, 2], 330: [-1, 3],
};
// (±√a/2)(±√b/2) = ±√(ab)/4
function prod(a: number, b: number, sign: number, into: Exact) {
  if (a === 0 || b === 0) return;
  const s = Math.sign(a) * Math.sign(b) * sign;
  const [o, i] = sqrtParts(Math.abs(a) * Math.abs(b));
  into.set(i, (into.get(i) ?? 0) + s * o);
}
function exactStr(e: Exact, den = 4): string {
  const terms = [...e.entries()].filter(([, c]) => c !== 0).sort((x, y) => y[0] - x[0]);
  if (terms.length === 0) return "0";
  let g = den;
  for (const [, c] of terms) g = gcdN(g, c);
  const d = den / g;
  const part = (k: number, c: number) => (k === 1 ? `${Math.abs(c)}` : `${Math.abs(c) === 1 ? "" : Math.abs(c)}√${k}`);
  let numer = "";
  terms.forEach(([k, c], i) => {
    const t = part(k, c / g);
    numer += i === 0 ? `${c < 0 ? "-" : ""}${t}` : ` ${c < 0 ? "-" : "+"} ${t}`;
  });
  if (d === 1) return numer;
  return terms.length > 1 ? `(${numer})/${d}` : `${numer}/${d}`;
}
const gcdN = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdN(b, a % b));
// sin(A+B) = sinA cosB + cosA sinB、cos(A+B) = cosA cosB - sinA sinB（plus = false なら A-B の式）
function addVal(fn: "sin" | "cos", A: number, B: number, plus: boolean): Exact {
  const [sA, cA] = T2[((A % 360) + 360) % 360];
  const [sB, cB] = T2[((B % 360) + 360) % 360];
  const e: Exact = new Map();
  if (fn === "sin") {
    prod(sA, cB, 1, e);
    prod(cA, sB, plus ? 1 : -1, e);
  } else {
    prod(cA, cB, 1, e);
    prod(sA, sB, plus ? -1 : 1, e);
  }
  return e;
}
const double = (e: Exact): Exact => new Map([...e].map(([k, c]) => [k, 2 * c]));

const addGen = (fn: "sin" | "cos") => (r: () => number) => {
  const theta = pick(r, [15, 75, 105, 165, 195, 255, 285, 345]);
  const A = theta - 45;
  const ans = addVal(fn, A, 45, true);
  // sinA + sinB のように、ただ足した
  const naive: Exact = new Map();
  const [s1, c1] = T2[((A % 360) + 360) % 360];
  const k1 = fn === "sin" ? s1 : c1;
  prod(k1, 4, 1, naive);
  prod(2, 4, 1, naive);
  return {
    q: `${fn} ${theta}° の値は？`,
    a: exactStr(ans),
    w: [[exactStr(addVal(fn, A, 45, false)), "s2"], [exactStr(naive), "s1"], [exactStr(double(ans)), "s3"]] as [string, string][],
  };
};

const TRI: [number, number, number][] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
];

export const additionFormula = mathUnit({
  id: "addition-formula",
  course: C,
  title: "加法定理",
  example: "sin 75°",
  steps: [
    ["s1", "角を有名な角（30°・45°・60°）の和や差に分ける", "precompute", "75° は、どの有名な角の和にできる？", ["和", "差", "分ける", "45", "30"]],
    ["s2", "加法定理の式を正しく選ぶ（符号に注意）", "formula", "cos(α + β) の式で、真ん中の符号は + と - のどっち？", ["加法定理", "符号", "公式", "sinαcosβ"]],
    ["s3", "値を代入して計算する（必要なら cos α なども先に出す）", "substitute", "sin α = 3/5（鋭角）なら、cos α はいくつ？", ["代入", "計算", "先に", "求め"]],
  ],
  gens: [
    addGen("sin"),
    addGen("cos"),
    (r) => {
      const [[o1, a1, h1], [o2, a2, h2]] = shuffle(r, TRI).slice(0, 2);
      const fn = pick(r, ["sin", "cos"]);
      const plus = coin(r);
      const [sa, ca, sb, cb]: Q[] = [q(o1, h1), q(a1, h1), q(o2, h2), q(a2, h2)];
      const val = (f: string, p: boolean) =>
        f === "sin" ? (p ? qadd : qsub)(qmul(sa, cb), qmul(ca, sb)) : (p ? qsub : qadd)(qmul(ca, cb), qmul(sa, sb));
      return {
        q: `α, β は鋭角で sin α = ${frac(o1, h1)}, cos β = ${frac(a2, h2)} のとき ${fn}(α ${plus ? "+" : "-"} β) は？`,
        a: qs(val(fn, plus)),
        w: [[qs(val(fn, !plus)), "s2"], [qs(fn === "sin" ? qmul(sa, cb) : qmul(ca, cb)), "s3"], [qs(val(fn === "sin" ? "cos" : "sin", plus)), "s2"]],
      };
    },
  ],
});

export const expLog = mathUnit({
  id: "exp-log",
  course: C,
  title: "指数・対数",
  example: "log₂(x - 1) + log₂(x + 1) = 3",
  steps: [
    ["s1", "底をそろえる", "rearrange", "4^x = 8 で、4 と 8 を同じ数の累乗にすると？", ["底", "そろえ", "2の", "累乗"]],
    ["s2", "指数法則・対数の性質を使ってまとめる", "formula", "log₂ 8 + log₂ 4 は、log₂ の何にまとめられる？", ["指数法則", "性質", "かけ算", "まとめ", "log"]],
    ["s3", "真数は正という条件で、解を確かめる", "condition", "x = -3 を log₂(x - 1) に入れると、真数はどうなる？", ["真数", "正", "条件", "確かめ"]],
  ],
  gens: [
    (r) => {
      const b = pick(r, [2, 3, 5]);
      const [p, qq] = [ri(r, 1, 4), ri(r, 1, 3)];
      const [x, y] = [b ** p, b ** qq];
      const plus = coin(r);
      return {
        q: `log${sub(b)} ${x} ${plus ? "+" : "-"} log${sub(b)} ${y} の値は？`,
        a: `${plus ? p + qq : p - qq}`,
        w: [[`${plus ? x + y : x - y}`, "s2"], [`${plus ? p * qq : frac(p, qq)}`, "s2"], [`${plus ? x * y : frac(x, y)}`, "s2"]],
      };
    },
    (r) => {
      const base = pick(r, [2, 3]);
      const i = ri(r, 2, 3);
      const j = ri(r, 1, 4);
      if (i === j) return null;
      const [a, c] = [base ** i, base ** j];
      return {
        q: `方程式 ${a}^x = ${c} を解くと？`,
        a: `x = ${frac(j, i)}`,
        w: [[`x = ${frac(i, j)}`, "s1"], [`x = ${frac(c, a)}`, "s1"], [`x = ${j - i}`, "s2"]],
      };
    },
    (r) => {
      // log_b(x - k) + log_b(x + k) = n → x² = b^n + k²（平方数になる組だけ）
      const S: [number, number, number][] = [
        [2, 3, 1],
        [2, 4, 3],
        [3, 2, 4],
        [2, 5, 2],
        [2, 6, 6],
        [5, 2, 12],
        [3, 3, 3],
      ];
      const [b, n, k] = pick(r, S);
      const x = Math.sqrt(b ** n + k * k);
      return {
        q: `方程式 log${sub(b)}(x - ${k}) + log${sub(b)}(x + ${k}) = ${n} を解くと？`,
        a: `x = ${x}`,
        w: [[`x = ±${x}`, "s3"], [`x = -${x}`, "s3"], [`x = ${root(b * n + k * k)}`, "s2"]],
      };
    },
  ],
});

export const derivative = mathUnit({
  id: "derivative",
  course: C,
  title: "微分（接線・極値）",
  example: "f(x) = x³ - 3x² + 1 の極小値",
  exampleFigure: { axes: true, aspect: "free", items: [{ t: "line", pts: plot((x) => x ** 3 - 3 * x ** 2 + 1, -1, 3.2) }, ...mark([0, 1], "極大", [0, 1]), ...mark([2, -3], "極小 ?", [0, -1], true)] },
  steps: [
    ["s1", "導関数 f'(x) を求める", "formula", "x³ を微分すると何になる？ 定数は？", ["導関数", "微分", "f'", "係数"]],
    ["s2", "f'(a)（接線の傾き）や f'(x) = 0 の x を出し、元の式にも代入する", "substitute", "x = 2 で極小になるとわかったら、極小値はどの式に x = 2 を入れて出す？", ["代入", "f(2)", "傾き", "=0"]],
    ["s3", "増減表で極大か極小かを決める", "graph", "f'(x) の符号が - から + に変わる点は、極大？極小？", ["増減表", "極大", "極小", "符号", "変わる"]],
  ],
  gens: [
    (r) => {
      const [p, qq, c] = [ri(r, -4, 4), ri(r, -6, 6), ri(r, -5, 5)];
      const a = nz(r, -3, 3);
      const cs = [1, p, qq, c];
      return {
        q: `f(x) = ${poly(cs)} の x = ${a} における接線の傾きは？`,
        a: `${3 * a * a + 2 * p * a + qq}`,
        w: [[`${3 * a * a + p * a + qq}`, "s1"], [`${P3(cs, a)}`, "s2"], [`${3 * a * a + qq}`, "s1"]],
      };
    },
    (r) => {
      // f'(x) = 3(x - α)(x - β)。α < β で、α が極大・β が極小
      const al = ri(r, -4, 3);
      const be = al + 2 * ri(r, 1, 3);
      const c = ri(r, -5, 5);
      const cs = [1, (-3 * (al + be)) / 2, 3 * al * be, c];
      const f = (x: number) => P3(cs, x);
      const askMin = coin(r);
      const [mine, other, at] = askMin ? [f(be), f(al), be] : [f(al), f(be), al];
      return {
        q: `f(x) = ${poly(cs)} の${askMin ? "極小値" : "極大値"}は？`,
        a: `${mine}`,
        w: [[`${other}`, "s3"], [`${at}`, "s2"], [`${c}`, "s1"]],
      };
    },
    (r) => {
      const [b, c] = [ri(r, -4, 4), ri(r, -4, 4)];
      const a = nz(r, -3, 3);
      const fa = a * a + b * a + c;
      const m = 2 * a + b;
      return {
        q: `曲線 y = ${poly([1, b, c])} 上の点 (${a}, ${fa}) における接線の方程式は？`,
        a: lineEq(q(m), q(fa - m * a)),
        w: [[lineEq(q(a + b), q(fa - (a + b) * a)), "s1"], [lineEq(q(m), q(0)), "s2"], [lineEq(q(m), q(fa)), "s2"]],
      };
    },
  ],
});

export const integralArea = mathUnit({
  id: "integral-area",
  course: C,
  title: "積分（定積分・面積）",
  example: "放物線 y = x² と直線 y = x + 2 で囲まれた面積",
  exampleFigure: {
    axes: true,
    aspect: "free",
    items: [
      { t: "fill", pts: between((x) => x + 2, (x) => x * x, -1, 2) },
      { t: "line", pts: plot((x) => x * x, -1.4, 2.4) },
      { t: "line", pts: plot((x) => x + 2, -1.4, 2.4) },
      { t: "label", at: [2.4, 5.76], text: "y = x²", dir: [1, 0], off: 10 },
      { t: "label", at: [-0.6, 1.4], text: "y = x + 2", dir: [-0.3, 1], off: 16 },
    ],
  },
  steps: [
    ["s1", "原始関数（不定積分）を求める", "formula", "3x² を積分すると何になる？", ["原始関数", "積分", "次数", "割る"]],
    ["s2", "上端の値から下端の値を引く（範囲は交点から決める）", "substitute", "[F(x)] の上端が 2、下端が 0 のとき、何から何を引く？", ["上端", "下端", "引く", "交点", "範囲"]],
    ["s3", "グラフの上下を見て、（上の式）-（下の式）で面積にする", "graph", "x 軸より下にある部分の面積は、そのまま積分するとどうなる？", ["上下", "グラフ", "下にある", "マイナス", "上から下"]],
  ],
  gens: [
    (r) => {
      const [p, qq, c] = [nz(r, -3, 3) * 3, nz(r, -3, 3) * 2, ri(r, -4, 4)];
      const lo = ri(r, -1, 1);
      const hi = lo + ri(r, 1, 3);
      // F(x) = p/3 x³ + q/2 x² + c x
      const F = (x: number) => (p / 3) * x ** 3 + (qq / 2) * x ** 2 + c * x;
      const G = (x: number) => p * x ** 3 + qq * x ** 2 + c * x;
      const v = F(hi) - F(lo);
      if (v === 0) return null;
      return {
        q: `定積分 ∫[${lo}→${hi}] (${poly([p, qq, c])}) dx の値は？`,
        a: `${v}`,
        w: [[`${G(hi) - G(lo)}`, "s1"], [`${-v}`, "s2"], [`${F(hi) + F(lo)}`, "s2"]],
      };
    },
    (r) => {
      const al = ri(r, -3, 2);
      const be = al + ri(r, 1, 4);
      const d = be - al;
      const down = coin(r);
      const cs = down ? [1, -(al + be), al * be] : [-1, al + be, -al * be];
      return {
        q: `放物線 y = ${poly(cs)} と x 軸で囲まれた部分の面積は？`,
        fig: (() => {
          const f = (x: number) => cs[0] * x * x + cs[1] * x + cs[2];
          return { axes: true, aspect: "free" as const, items: [{ t: "fill" as const, pts: between(() => 0, f, al, be) }, { t: "line" as const, pts: plot(f, al - 1, be + 1) }] };
        })(),
        a: frac(d ** 3, 6),
        w: [[frac(-(d ** 3), 6), "s3"], [frac(d ** 3, 12), "s2"], [frac(d ** 3, 2), "s1"]],
      };
    },
    (r) => {
      const al = ri(r, -3, 1);
      const be = al + ri(r, 1, 4);
      const d = be - al;
      const [m, n] = [al + be, -al * be];
      const lineInt = frac(m * (be * be - al * al) + 2 * n * d, 2);
      return {
        q: `放物線 y = x² と直線 ${lineEq(q(m), q(n))} で囲まれた部分の面積は？`,
        fig: (() => {
          const f = (x: number) => x * x;
          const g = (x: number) => m * x + n;
          return {
            axes: true,
            aspect: "free" as const,
            items: [
              { t: "fill" as const, pts: between(g, f, al, be) },
              // 囲まれた部分が大きく見えるよう、交点の少し外側までだけ描く
              { t: "line" as const, pts: plot(f, al - 0.4, be + 0.4) },
              { t: "line" as const, pts: plot(g, al - 0.4, be + 0.4) },
            ],
          };
        })(),
        a: frac(d ** 3, 6),
        w: [[frac(-(d ** 3), 6), "s3"], [lineInt, "s2"], [frac(d ** 3, 2), "s1"]],
      };
    },
  ],
});

export const MATH2 = [binomial, complexCalc, vieta, factorTheorem, lineEquation, circleEquation, additionFormula, expLog, derivative, integralArea];
