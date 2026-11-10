// 数学C・数学III（試作）。問題は毎回数字が変わる。

import { type FigItem, type Pt } from "@/lib/figure";
import { pick, shuffle } from "@/lib/rng";
import { mathUnit } from "./define";
import { coin, cpx, frac, lin, nz, piStr, ri, root, sup, xp } from "./fmt";

// ---------- 数学C ----------

// cos の値（√k/2 の k、符号つき）と sin の値
const COS: Record<number, [number, number]> = { 30: [3, 1], 45: [2, 2], 60: [1, 3], 90: [0, 4], 120: [-1, 3], 135: [-2, 2], 150: [-3, 1] };
// c × (±√k/2) を簡単に
function halfRoot(c: number, k: number): string {
  if (k === 0) return "0";
  const sg = k < 0 ? -1 : 1;
  const kk = Math.abs(k);
  if (kk === 4) return `${sg * c}`;
  if (kk === 1) return frac(sg * c, 2);
  const v = c % 2 === 0 ? `${c / 2 === 1 ? "" : c / 2}√${kk}` : `${c === 1 ? "" : c}√${kk}/2`;
  return `${sg < 0 ? "-" : ""}${v}`;
}

export const vectorDot = mathUnit({
  id: "vector-dot",
  course: "数学C",
  title: "ベクトルの内積",
  example: "a = (2, 3), b = (4, -1) の内積",
  exampleFigure: { axes: true, aspect: "equal", items: [...vec([2, 3], "a"), ...vec([4, -1], "b")] },
  steps: [
    ["s1", "成分や大きさ・なす角など、わかっている量を書き出す", "notation", "a = (1, 1) の大きさ |a| はいくつ？", ["成分", "大きさ", "書き出", "|a|"]],
    ["s2", "内積の式（x₁x₂ + y₁y₂ または |a||b|cos θ）を使う", "formula", "成分がわかっているとき、内積はどう計算する？", ["内積", "x₁x₂", "cos", "かけて足す"]],
    ["s3", "cos θ の値から角度を決める", "calc", "cos θ = 1/√2 になる θ は何度？", ["角度", "cos", "θ", "何度"]],
  ],
  gens: [
    (r) => {
      const [a1, a2, b1, b2] = [nz(r, -5, 5), nz(r, -5, 5), nz(r, -5, 5), nz(r, -5, 5)];
      return {
        q: `a = (${a1}, ${a2}), b = (${b1}, ${b2}) のとき、内積 a・b は？`,
        fig: { axes: true, aspect: "equal" as const, items: [...vec([a1, a2], "a"), ...vec([b1, b2], "b")] },
        a: `${a1 * b1 + a2 * b2}`,
        w: [[`${a1 * b1 - a2 * b2}`, "s2"], [`(${a1 * b1}, ${a2 * b2})`, "s2"], [`${a1 * b2 + a2 * b1}`, "s1"]],
      };
    },
    (r) => {
      // b を a から 45°・90°・135° 回したベクトル（√2 倍）で作る
      const [x, y] = [nz(r, -3, 3), ri(r, -3, 3)];
      const th = pick(r, [45, 90, 135]);
      const cw = coin(r) ? 1 : -1;
      const b: [number, number] =
        th === 45 ? [x - cw * y, cw * x + y] : th === 90 ? [-cw * y, cw * x] : [-x - cw * y, cw * x - y];
      const W: Record<number, [string, string][]> = {
        45: [["135°", "s3"], ["60°", "s3"], ["90°", "s2"]],
        90: [["0°", "s2"], ["45°", "s3"], ["180°", "s3"]],
        135: [["45°", "s3"], ["120°", "s3"], ["90°", "s2"]],
      };
      return { q: `a = (${x}, ${y}), b = (${b[0]}, ${b[1]}) のなす角 θ (0° ≦ θ ≦ 180°) は？`, a: `${th}°`, w: W[th] };
    },
    (r) => {
      const [p, qq] = [ri(r, 1, 6), ri(r, 1, 6)];
      const th = pick(r, [30, 45, 60, 120, 135, 150]);
      const [ck, sk] = COS[th];
      return {
        q: `|a| = ${p}, |b| = ${qq} で、a と b のなす角が ${th}° のとき a・b は？`,
        fig: (() => {
          const A: Pt = [p, 0];
          const B: Pt = [qq * Math.cos((th * Math.PI) / 180), qq * Math.sin((th * Math.PI) / 180)];
          const O: Pt = [0, 0];
          const items: FigItem[] = [
            ...vec(A, "a"),
            ...vec(B, "b"),
            { t: "angle", at: O, a: A, b: B },
            { t: "label", at: O, text: `${th}°`, dir: [Math.cos((th * Math.PI) / 360), Math.sin((th * Math.PI) / 360)], off: 30 },
          ];
          return { aspect: "equal" as const, items };
        })(),
        a: halfRoot(p * qq, ck),
        w: [[`${p * qq}`, "s2"], [halfRoot(p * qq, sk), "s3"], [halfRoot(p * qq, -ck), "s3"]],
      };
    },
  ],
});

// 原点からの矢印と、その先の名前
function vec(to: Pt, name: string): FigItem[] {
  const l = Math.hypot(to[0], to[1]) || 1;
  return [
    { t: "arrow", from: [0, 0], to },
    { t: "label", at: to, text: name, dir: [to[0] / l, to[1] / l], off: 12 },
  ];
}

// 角度（π/12 単位）を 0 以上 2π 未満に
const mod24 = (u: number) => ((u % 24) + 24) % 24;
// 極形式にしやすい複素数：[表示, 絶対値の文字, 絶対値², 偏角（π/12 単位）]
const POLAR: [string, string, number, number][] = [
  ["1 + i", "√2", 2, 3],
  ["-1 + i", "√2", 2, 9],
  ["-1 - i", "√2", 2, 15],
  ["1 - i", "√2", 2, 21],
  ["1 + √3i", "2", 4, 4],
  ["-1 + √3i", "2", 4, 8],
  ["-1 - √3i", "2", 4, 16],
  ["1 - √3i", "2", 4, 20],
  ["√3 + i", "2", 4, 2],
  ["-√3 + i", "2", 4, 10],
  ["-√3 - i", "2", 4, 14],
  ["√3 - i", "2", 4, 22],
];

export const complexPlane = mathUnit({
  id: "complex-plane",
  course: "数学C",
  title: "複素数平面（極形式）",
  example: "(1 + i)⁸",
  steps: [
    ["s1", "絶対値と偏角を求めて極形式にする", "notation", "1 + √3 i の絶対値はいくつ？ 偏角は？", ["絶対値", "偏角", "極形式", "r(cos"]],
    ["s2", "かけると絶対値はかけ算、偏角は足し算（ド・モアブルの定理）", "formula", "(1 + i)⁸ で、偏角は何倍になる？", ["ド・モアブル", "足し算", "n倍", "かけ算"]],
    ["s3", "偏角の向き・範囲と、cos・sin の符号を確かめる", "sign", "偏角 2π のとき cos と sin の値は？", ["向き", "符号", "範囲", "反時計回り"]],
  ],
  gens: [
    (r) => {
      const [z, abs, abs2, u] = pick(r, POLAR);
      // √3 と 1 を入れかえたときの偏角（π/3 ↔ π/6 の取りちがえ）
      const swapped = abs2 === 4 ? mod24(Math.floor(u / 6) * 6 + (6 - (u % 6))) : mod24(u + 6);
      const desc = (a: string, uu: number) => `絶対値 ${a}、偏角 ${piStr(uu)}`;
      return {
        q: `z = ${z} の絶対値と偏角 θ (0 ≦ θ < 2π) は？`,
        a: desc(abs, u),
        w: [[desc(abs, swapped), "s1"], [desc(`${abs2}`, u), "s1"], [desc(abs, mod24(24 - u)), "s3"]],
      };
    },
    (r) => {
      const [z, , abs2, u] = pick(r, POLAR);
      // n 乗して偏角が π/2 の倍数になる n
      const ns = [2, 3, 4, 5, 6, 8, 9, 12].filter((n) => (n * u) % 6 === 0 && (abs2 === 4 ? n <= 6 : n % 2 === 0));
      if (ns.length === 0) return null;
      const n = pick(r, ns);
      const R = abs2 === 2 ? 2 ** (n / 2) : 2 ** n;
      const dir = mod24(n * u) / 6; // 0:実軸正 1:虚軸正 2:実軸負 3:虚軸負
      const val = (d: number, mag: number) => [cpx(mag, 0), cpx(0, mag), cpx(-mag, 0), cpx(0, -mag)][d % 4];
      return {
        q: `(${z})${sup(n)} を計算すると？`,
        a: val(dir, R),
        w: [[val(dir + 1, R), "s3"], [val(dir + 2, R), "s3"], [val(dir, n * abs2), "s2"]],
      };
    },
    (r) => {
      // [かける数, 回転（π/12 単位）, 拡大の倍率]
      const W: [string, number, string][] = [
        ["i", 6, "1"],
        ["-i", -6, "1"],
        ["-1", 12, "1"],
        ["2i", 6, "2"],
        ["1 + i", 3, "√2"],
        ["1 - i", -3, "√2"],
        ["(1 + √3i)/2", 4, "1"],
        ["√3 + i", 2, "2"],
        ["-2", 12, "2"],
      ];
      const [w, rot, k] = pick(r, W);
      const desc = (u: number, kk: string) =>
        `原点のまわりに ${piStr(u)} 回転${kk === "1" ? "" : `し、原点からの距離を ${kk} 倍に`}した点`;
      const alt = Math.abs(rot) === 12 ? 6 : -rot;
      return {
        q: `複素数平面で、点 z に ${w} をかけた点は、z をどう動かした点？`,
        a: desc(rot, k),
        w: [[desc(alt, k), "s3"], [desc(rot * 2, k), "s2"], [k === "1" ? desc(rot, "2") : `原点からの距離を ${k} 倍にした点（回転はしない）`, "s1"]],
      };
    },
  ],
});

const pm = (v: string, onX: boolean) => (onX ? `(±${v}, 0)` : `(0, ±${v})`);

export const conic = mathUnit({
  id: "conic",
  course: "数学C",
  title: "二次曲線（楕円・双曲線・放物線）",
  example: "楕円 x²/25 + y²/9 = 1 の焦点",
  steps: [
    ["s1", "標準形を見て、焦点が x 軸上か y 軸上かを決める", "rearrange", "x²/25 + y²/9 = 1 で、長いほうの軸は x 軸？ y 軸？", ["標準形", "x軸上", "y軸上", "長軸"]],
    ["s2", "楕円・双曲線・放物線のどれかを見分ける", "formula", "x² と y² の間の符号が - なら、何の曲線？", ["楕円", "双曲線", "放物線", "見分け"]],
    ["s3", "焦点の式（楕円 c² = a² - b²、双曲線 c² = a² + b²、放物線 y² = 4px）で計算する", "calc", "楕円の焦点を出すとき、25 と 9 は足す？引く？", ["c²", "4p", "焦点", "足す", "引く"]],
  ],
  gens: [
    (r) => {
      const [a, b, c] = pick(r, [[5, 3, 4], [5, 4, 3], [13, 5, 12], [13, 12, 5], [10, 6, 8], [10, 8, 6], [17, 8, 15], [17, 15, 8]] as number[][]);
      const onX = coin(r);
      const [X, Y] = onX ? [a * a, b * b] : [b * b, a * a];
      return {
        q: `楕円 x²/${X} + y²/${Y} = 1 の焦点は？`,
        a: pm(`${c}`, onX),
        w: [[pm(root(a * a + b * b), onX), "s3"], [pm(`${c}`, !onX), "s1"], [pm(`${a}`, onX), "s2"]],
      };
    },
    (r) => {
      const [a, b, c] = pick(r, [[3, 4, 5], [4, 3, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13], [8, 15, 17]] as number[][]);
      const onX = coin(r);
      const eq = onX ? `x²/${a * a} - y²/${b * b} = 1` : `x²/${b * b} - y²/${a * a} = -1`;
      return {
        q: `双曲線 ${eq} の焦点は？`,
        a: pm(`${c}`, onX),
        w: [[pm(root(Math.abs(a * a - b * b)), onX), "s3"], [pm(`${c}`, !onX), "s1"], [pm(`${a}`, onX), "s2"]],
      };
    },
    (r) => {
      const p = nz(r, -4, 4);
      const onX = coin(r);
      const pt = (v: number, x: boolean) => (x ? `(${v}, 0)` : `(0, ${v})`);
      return {
        q: `放物線 ${onX ? `y² = ${4 * p}x` : `x² = ${4 * p}y`} の焦点は？`,
        a: pt(p, onX),
        w: [[pt(4 * p, onX), "s3"], [pt(p, !onX), "s1"], [pt(-p, onX), "s3"]],
      };
    },
  ],
});

// ---------- 数学III ----------

export const limit = mathUnit({
  id: "limit",
  course: "数学III",
  title: "極限",
  example: "lim[x→2] (x² - 4)/(x - 2)",
  steps: [
    ["s1", "そのまま代入して、不定形（∞/∞・0/0 など）かを確かめる", "substitute", "x = 2 をそのまま入れると、分母と分子はどうなる？", ["代入", "不定形", "0/0", "∞/∞", "そのまま"]],
    ["s2", "最高次で割る・約分する・有理化するなどして形を変える", "rearrange", "(3n² + 1)/(n² - 2n) の分母と分子を、何で割る？", ["最高次", "割る", "約分", "因数分解", "有理化"]],
    ["s3", "有名な極限（lim sin x / x = 1 など）が使える形にする", "formula", "sin 3x / x を、sin 3x / 3x の形にするには何をかける？", ["sinx/x", "1", "有名", "形にする"]],
  ],
  gens: [
    (r) => {
      const [a, c] = [ri(r, 1, 6), ri(r, 1, 4)];
      const [b, d] = [nz(r, -5, 5), nz(r, -5, 5)];
      const kind = pick(r, ["same", "low", "high"]);
      const top = kind === "low" ? `${lin(a, b, "n")}` : `${a === 1 ? "" : a}n² ${b < 0 ? "-" : "+"} ${Math.abs(b)}`;
      const bot = kind === "high" ? `${lin(c, d, "n")}` : `${c === 1 ? "" : c}n² ${d < 0 ? "-" : "+"} ${Math.abs(d)}n`;
      const ans = kind === "same" ? frac(a, c) : kind === "low" ? "0" : "∞";
      const pool: [string, string][] = [["∞", "s1"], ["0", "s2"], [frac(a, c), "s2"], [frac(b, d), "s2"], ["存在しない", "s1"]];
      return { q: `lim[n→∞] (${top})/(${bot}) は？`, a: ans, w: pool.filter(([l]) => l !== ans).slice(0, 3) };
    },
    (r) => {
      const a = nz(r, -4, 4);
      const be = ri(r, -5, 5);
      if (be === a) return null;
      // (x - a)(x - β)/(x - a)
      const top = `${["x²", lin(-(a + be), a * be).replace(/^(-?)/, (m) => (m ? " - " : " + "))].join("")}`;
      return {
        q: `lim[x→${a}] (${top})/(${lin(1, -a)}) は？`,
        a: `${a - be}`,
        w: [["0", "s1"], ["存在しない", "s1"], [`${a + be}`, "s2"]],
      };
    },
    (r) => {
      const p = ri(r, 2, 6);
      const qq = ri(r, 1, 4);
      if (p === qq) return null;
      const f = pick(r, ["sin", "tan"]);
      return {
        q: `lim[x→0] ${f} ${p}x / ${qq === 1 ? "x" : `${qq}x`} は？`,
        a: frac(p, qq),
        w: [["1", "s3"], [frac(qq, p), "s3"], ["0", "s1"]],
      };
    },
  ],
});

// x の累乗の係数つき（k x^e）
const kx = (k: number, e: number) => (e === 0 ? `${k}` : `${k === 1 ? "" : k}${xp(e)}`);

export const diffRules = mathUnit({
  id: "diff-rules",
  course: "数学III",
  title: "微分法（積・商・合成関数）",
  example: "y = (2x + 1)⁵",
  steps: [
    ["s1", "積・商・合成関数のどれの形かを見分ける", "formula", "x² sin x は、2つの関数の積？ 合成？", ["積", "商", "合成", "見分け"]],
    ["s2", "公式（積：f'g + fg'、商：(f'g - fg')/g²）に当てはめる", "substitute", "商の微分で、分子は f'g - fg' と fg' - f'g のどっち？", ["公式", "f'g", "当てはめ", "分子"]],
    ["s3", "合成関数は、外側の微分に中身の微分をかける", "calc", "(2x + 1)⁵ を微分するとき、最後に何をかける？", ["中身", "かける", "合成", "2をかけ"]],
  ],
  gens: [
    (r) => {
      const p = ri(r, 2, 4);
      const c = nz(r, -5, 5);
      const n = ri(r, 3, 6);
      const inner = `(${lin(p, c)})`;
      return {
        q: `y = ${inner}${sup(n)} を微分すると？`,
        a: `y' = ${n * p}${inner}${sup(n - 1)}`,
        w: [[`y' = ${n}${inner}${sup(n - 1)}`, "s3"], [`y' = ${n * p}${inner}${sup(n)}`, "s2"], [`y' = ${p}${inner}${sup(n - 1)}`, "s2"]],
      };
    },
    (r) => {
      const k = ri(r, 2, 3);
      const f = pick(r, ["sin x", "cos x", "eˣ", "log x"]);
      const a = kx(k, k - 1);
      const b = xp(k);
      const T: Record<string, [string, [string, string][]]> = {
        "sin x": [`${a} sin x + ${b} cos x`, [[`${a} cos x`, "s1"], [`${a} sin x - ${b} cos x`, "s2"], [`${b} cos x`, "s1"]]],
        "cos x": [`${a} cos x - ${b} sin x`, [[`-${a} sin x`, "s1"], [`${a} cos x + ${b} sin x`, "s2"], [`-${b} sin x`, "s1"]]],
        "eˣ": [`${a}eˣ + ${b}eˣ`, [[`${a}eˣ`, "s1"], [`${a}eˣ - ${b}eˣ`, "s2"], [`${b}eˣ`, "s1"]]],
        "log x": [`${a} log x + ${xp(k - 1)}`, [[`${kx(k, k - 2)}`, "s1"], [`${a} log x - ${xp(k - 1)}`, "s2"], [`${xp(k - 1)}`, "s1"]]],
      };
      const [ans, w] = T[f];
      return { q: `y = ${b} ${f} を微分すると？`, a: `y' = ${ans}`, w: w.map(([l, s]) => [`y' = ${l}`, s] as [string, string]) };
    },
    (r) => {
      const [a, b, c, d] = [ri(r, 1, 4), ri(r, -5, 5), ri(r, 1, 3), nz(r, -5, 5)];
      const det = a * d - b * c;
      if (det === 0 || b === 0) return null;
      const den = `(${lin(c, d)})`;
      return {
        q: `y = (${lin(a, b)})/${den} を微分すると？`,
        a: `y' = ${det}/${den}²`,
        w: [[`y' = ${-det}/${den}²`, "s2"], [`y' = ${det}/${den}`, "s2"], [`y' = ${frac(a, c)}`, "s1"]],
      };
    },
  ],
});

export const integralMethods = mathUnit({
  id: "integral-methods",
  course: "数学III",
  title: "積分法（置換積分・部分積分）",
  example: "∫ x eˣ dx",
  steps: [
    ["s1", "置換積分か部分積分かを選ぶ", "formula", "∫ x eˣ dx は、置換と部分積分のどちらが合う？", ["置換", "部分積分", "選ぶ", "見分け"]],
    ["s2", "置換したら dx も置きかえる／部分積分の式 fg - ∫f'g に当てはめる", "substitute", "t = x² + 1 とおいたら、dx は dt を使ってどう書ける？", ["dx", "dt", "置きかえ", "fg", "符号"]],
    ["s3", "最後まで計算する（積分定数・上端と下端）", "calc", "[-x cos x] を 0 から π まで計算するといくつ？", ["積分定数", "C", "計算", "上端", "下端"]],
  ],
  gens: [
    (r) => {
      const k = ri(r, 1, 3);
      const K = k === 1 ? "" : `${k}`;
      const T: [string, string, [string, string][]][] = [
        [`${K}x eˣ`, `${K}(x - 1)eˣ + C`, [[`${K}(x + 1)eˣ + C`, "s2"], [`${K}x eˣ + C`, "s2"], [`${k === 1 ? "" : `${k}·`}(x²/2)eˣ + C`, "s1"]]],
        [`${K}x sin x`, `${k === 1 ? "" : k}(-x cos x + sin x) + C`, [[`${k === 1 ? "" : k}(-x cos x - sin x) + C`, "s2"], [`${k === 1 ? "" : k}(x cos x - sin x) + C`, "s2"], [`-${k === 1 ? "" : `${k}·`}(x²/2)cos x + C`, "s1"]]],
        [`${K}x cos x`, `${k === 1 ? "" : k}(x sin x + cos x) + C`, [[`${k === 1 ? "" : k}(x sin x - cos x) + C`, "s2"], [`${k === 1 ? "" : k}(-x sin x + cos x) + C`, "s2"], [`${k === 1 ? "" : `${k}·`}(x²/2)sin x + C`, "s1"]]],
      ];
      const [f, ans, w] = pick(r, T);
      return { q: `∫ ${f} dx を求めると？（C は積分定数）`, a: ans.replace(/^1\(/, "("), w };
    },
    (r) => {
      const p = pick(r, [2, 4, 6]);
      const n = ri(r, 2, 4);
      const c = ri(r, 1, 5);
      const base = `(x² + ${c})`;
      const coef = (num: number, den: number) => {
        const s = frac(num, den);
        return s === "1" ? "" : s.includes("/") ? `(${s})` : s;
      };
      return {
        q: `∫ ${p}x${base}${sup(n)} dx を求めると？（C は積分定数）`,
        a: `${coef(p, 2 * (n + 1))}${base}${sup(n + 1)} + C`,
        w: [[`${coef(p, n + 1)}${base}${sup(n + 1)} + C`, "s2"], [`${coef(p, 2 * n)}${base}${sup(n)} + C`, "s3"], [`${coef(p, n + 1)}x${base}${sup(n + 1)} + C`, "s1"]],
      };
    },
    (r) => {
      const T: [string, string, string, [string, string][]][] = [
        ["x sin x", "π", "π", [["-π", "s2"], ["0", "s1"], ["2", "s3"]]],
        ["x cos x", "π", "-2", [["2", "s2"], ["-1", "s3"], ["π²/2", "s1"]]],
        ["x eˣ", "1", "1", [["2e - 1", "s2"], ["0", "s3"], ["e/2", "s1"]]],
        ["x sin x", "π/2", "1", [["-1", "s2"], ["π/2", "s3"], ["π²/8", "s1"]]],
        ["x cos x", "π/2", "π/2 - 1", [["π/2 + 1", "s2"], ["π/2", "s3"], ["π²/8", "s1"]]],
      ];
      const [f, hi, ans, w] = pick(r, T);
      return { q: `定積分 ∫[0→${hi}] ${f} dx の値は？`, a: ans, w: shuffle(r, w) };
    },
  ],
});

export const MATHC = [vectorDot, complexPlane, conic];
export const MATH3 = [limit, diffRules, integralMethods];
