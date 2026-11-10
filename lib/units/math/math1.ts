// 数学I（試作）。問題は毎回数字が変わる。誤答はそれぞれ「どの手順でつまずくと出るか」を計算で作る。

import { mark, plot, triangleFigure, triFromSAS, triFromSides, unitCircleFigure } from "@/lib/figure";
import { gcd, pick, shuffle } from "@/lib/rng";
import { mathUnit } from "./define";
import { co, coin, frac, lin, nz, poly, ri, root, rootFrac, sqrtParts, surd } from "./fmt";

const C = "数学I";

export const expand = mathUnit({
  id: "expand",
  course: C,
  title: "式の展開",
  example: "(x + 3)(x - 5)",
  steps: [
    ["s1", "すべての項どうしをかける（かけ忘れをなくす）", "calc", "(x + 3)(x - 5) で、かけ合わせる組は全部で何組ある？", ["全部", "すべて", "組", "かけ忘れ", "分配"]],
    ["s2", "かけたときの符号を決める", "sign", "+3 と -5 をかけると、符号はどうなる？", ["符号", "マイナス", "プラス", "負"]],
    ["s3", "同類項をまとめる", "simplify", "3x と -5x は、まとめるといくつになる？", ["同類項", "まとめ", "足す", "整理"]],
  ],
  gens: [
    (r) => {
      const a = nz(r, -9, 9);
      const b = nz(r, -9, 9);
      if (a + b === 0) return null;
      return {
        q: `(${lin(1, a)})(${lin(1, b)}) を展開すると？`,
        a: poly([1, a + b, a * b]),
        w: [[poly([1, 0, a * b]), "s1"], [poly([1, a + b, -a * b]), "s2"], [poly([1, a - b, a * b]), "s3"]],
      };
    },
    (r) => {
      const p = ri(r, 2, 4);
      const c = nz(r, -5, 5);
      return {
        q: `(${lin(p, c)})² を展開すると？`,
        a: poly([p * p, 2 * p * c, c * c]),
        w: [[poly([p * p, 0, c * c]), "s1"], [poly([p * p, 2 * p * c, -c * c]), "s2"], [poly([p * p, p * c, c * c]), "s3"]],
      };
    },
    (r) => {
      const p = ri(r, 2, 5);
      const c = ri(r, 1, 5);
      return {
        q: `(${p}x + ${co(c)}y)(${p}x - ${co(c)}y) を展開すると？`,
        a: `${p * p}x² - ${co(c * c)}y²`,
        w: [[`${p}x² - ${co(c)}y²`, "s1"], [`${p * p}x² + ${co(c * c)}y²`, "s2"], [`${p * p}x² - ${2 * p * c}xy - ${co(c * c)}y²`, "s3"]],
      };
    },
  ],
});

// (px + a)(x + b) の展開の係数
const mul = (p: number, a: number, b: number) => [p, p * b + a, a * b];
const same = (x: number[], y: number[]) => x.every((v, i) => v === y[i]);

export const factorize = mathUnit({
  id: "factorize",
  course: C,
  title: "因数分解",
  example: "x² - x - 12",
  steps: [
    ["s1", "共通因数を先にくくり出す", "simplify", "2x² - 8 の2つの項に、共通してかかっている数はある？", ["共通因数", "くくる", "くくり出", "共通"]],
    ["s2", "かけて定数項、たして x の係数になる2数を探す", "formula", "かけて -12、たして -1 になる2つの数は？", ["かけて", "たして", "積", "和", "2数"]],
    ["s3", "2数の符号を決める", "sign", "かけてマイナスになるのは、2数の符号がどうなっているとき？", ["符号", "マイナス", "プラス", "片方"]],
  ],
  gens: [
    (r) => {
      const a = nz(r, -8, 8);
      const b = nz(r, -8, 8);
      if (a === b || a + b === 0) return null;
      const ab = a * b;
      // かけると同じ数で、たすと違う数になる別の組
      const other: number[][] = [];
      for (let c = -Math.abs(ab); c <= Math.abs(ab); c++) {
        if (c === 0 || ab % c !== 0) continue;
        const d = ab / c;
        if (c < d && c + d !== a + b && c + d !== -(a + b)) other.push([c, d]);
      }
      if (other.length === 0) return null;
      const [c, d] = pick(r, other);
      return {
        q: `${poly([1, a + b, ab])} を因数分解すると？`,
        a: `(${lin(1, a)})(${lin(1, b)})`,
        w: [[`(${lin(1, -a)})(${lin(1, -b)})`, "s3"], [`(${lin(1, c)})(${lin(1, d)})`, "s2"], [`(${lin(1, a)})(${lin(1, -b)})`, "s3"]],
      };
    },
    (r) => {
      const k = ri(r, 2, 5);
      const a = ri(r, 1, 6);
      return {
        q: `${k}x² - ${k * a * a} を因数分解すると？`,
        a: `${k}(x + ${a})(x - ${a})`,
        w: [[`(x + ${a})(x - ${a})`, "s1"], [`${k}(x² - ${a * a})`, "s2"], [`${k}(x - ${a})²`, "s3"]],
      };
    },
    (r) => {
      const p = ri(r, 2, 5);
      const a = nz(r, -6, 6);
      const b = nz(r, -6, 6);
      if (Math.abs(a) === Math.abs(b) || gcd(p, a) !== 1) return null;
      const ans = mul(p, a, b);
      const ws: [number, number, number, string][] = [
        [p, -a, -b, "s3"],
        [p, b, a, "s2"],
        [p, -b, -a, "s2"],
      ];
      if (ws.some(([pp, x, y]) => same(mul(pp, x, y), ans))) return null;
      return {
        q: `${poly(ans)} を因数分解すると？`,
        a: `(${lin(p, a)})(${lin(1, b)})`,
        w: ws.map(([pp, x, y, s]) => [`(${lin(pp, x)})(${lin(1, y)})`, s]),
      };
    },
  ],
});

export const radical = mathUnit({
  id: "radical",
  course: C,
  title: "根号の計算・有理化",
  example: "√12 + √27",
  steps: [
    ["s1", "√ の中を最も簡単な形にする", "simplify", "√12 は、□√3 の形にするといくつ？", ["簡単", "外に出", "平方数", "√の中", "ルートの中"]],
    ["s2", "分母を有理化する（和と差の積を使う）", "formula", "分母が √3 - 1 のとき、分母と分子に何をかける？", ["有理化", "かける", "和と差", "分母"]],
    ["s3", "最後まで計算してまとめる", "calc", "2√3 + 3√3 は、まとめるといくつ？", ["まとめ", "計算", "約分", "足す"]],
  ],
  gens: [
    (r) => {
      const k = pick(r, [2, 3, 5, 6, 7]);
      const i = ri(r, 2, 5);
      const j = ri(r, 2, 5);
      if (i === j) return null;
      return {
        q: `√${i * i * k} + √${j * j * k} を計算すると？`,
        a: root(k, i + j),
        w: [[`√${(i * i + j * j) * k}`, "s1"], [root(k, i * j), "s3"], [root(k, i * i + j * j), "s1"]],
      };
    },
    (r) => {
      const n = pick(r, [2, 3, 5, 6, 7, 10, 11]);
      const d = ri(r, 1, 3);
      const c = ri(r, 1, 4);
      const sg = coin(r) ? 1 : -1;
      if (d * d === n) return null;
      return {
        q: `${c}/(√${n} ${sg > 0 ? "+" : "-"} ${d}) の分母を有理化すると？`,
        a: surd(c, n, -sg * c * d, n - d * d),
        w: [[surd(c, n, sg * c * d, n - d * d), "s2"], [surd(c, n, -sg * c * d, n + d * d), "s3"], [surd(c, n, -sg * c * d, 1), "s3"]],
      };
    },
    (r) => {
      const n = pick(r, [2, 3, 5, 6, 7]);
      const c = ri(r, 1, 12);
      return {
        q: `${c}/√${n} の分母を有理化すると？`,
        a: surd(c, n, 0, n),
        w: [[`${co(c)}√${n}`, "s3"], [frac(c, n), "s2"], [surd(c, n, 0, n * n), "s2"]],
      };
    },
  ],
});

// 不等号の向きを変える
const FLIP: Record<string, string> = { ">": "<", "<": ">", "≧": "≦", "≦": "≧" };

export const linearInequality = mathUnit({
  id: "linear-inequality",
  course: C,
  title: "一次不等式",
  example: "-3x + 2 > 11",
  steps: [
    ["s1", "移項して ax > b の形にする", "rearrange", "+2 を右辺に移すと、右辺はいくつになる？", ["移項", "右辺", "左辺", "集め"]],
    ["s2", "負の数で割るときは不等号の向きを変える", "sign", "-3x > 9 の両辺を -3 で割ると、不等号はどうなる？", ["向き", "逆", "変わる", "負の数", "マイナスで割"]],
    ["s3", "答えを問題の条件（整数など）に合わせる", "condition", "x < 4.5 を満たす整数のうち、いちばん大きいのは？", ["整数", "条件", "最大", "範囲"]],
  ],
  gens: [
    (r) => {
      const a = ri(r, -6, -2);
      const x0 = nz(r, -6, 6);
      const b = nz(r, -9, 9);
      const c = a * x0 + b;
      const op = pick(r, [">", "<", "≧", "≦"]);
      return {
        q: `${lin(a, b)} ${op} ${c} を解くと？`,
        a: `x ${FLIP[op]} ${x0}`,
        w: [[`x ${op} ${x0}`, "s2"], [`x ${FLIP[op]} ${frac(c + b, a)}`, "s1"], [`x ${FLIP[op]} ${-x0}`, "s2"]],
      };
    },
    (r) => {
      const a = ri(r, 1, 6);
      const c = a + ri(r, 1, 4);
      const x0 = nz(r, -6, 6);
      const b = nz(r, -9, 9);
      const d = (a - c) * x0 + b;
      const op = pick(r, ["≦", "<"]);
      return {
        q: `${lin(a, b)} ${op} ${lin(c, d)} を解くと？`,
        a: `x ${FLIP[op]} ${x0}`,
        w: [[`x ${op} ${x0}`, "s2"], [`x ${FLIP[op]} ${frac(d + b, a - c)}`, "s1"], [`x ${FLIP[op]} ${frac(d - b, a + c)}`, "s1"]],
      };
    },
    (r) => {
      const k = ri(r, 2, 5);
      const c = ri(r, 1, 3);
      const a = c + k;
      const mm = ri(r, -4, 6);
      const rem = ri(r, 1, k - 1);
      const b = nz(r, -8, 8);
      const d = b + k * mm + rem;
      return {
        q: `${lin(a, b)} < ${lin(c, d)} を満たす最大の整数は？`,
        a: `${mm}`,
        w: [[`${mm + 1}`, "s3"], [frac(k * mm + rem, k), "s3"], [`${k * mm + rem}`, "s1"]],
      };
    },
  ],
});

// 2つの解を「大きい順」に
const two = (u: number, v: number) => `x = ${Math.max(u, v)}, ${Math.min(u, v)}`;

export const absoluteValue = mathUnit({
  id: "absolute-value",
  course: C,
  title: "絶対値を含む方程式・不等式",
  example: "|x - 3| = 5",
  steps: [
    ["s1", "絶対値の中身が正か負かで場合分けする", "case", "|x - 3| = 5 のとき、x - 3 はどんな値になりうる？", ["場合分け", "正", "負", "プラス", "マイナス", "2つ"]],
    ["s2", "それぞれの場合で式を解く", "calc", "x - 3 = -5 のとき、x はいくつ？", ["解く", "それぞれ", "計算"]],
    ["s3", "出てきた解が、その場合の条件に合うか確かめる", "condition", "x ≧ 1 と決めて解いたら x = -5 が出た。この解は使える？", ["条件", "確かめ", "合う", "範囲", "捨て"]],
  ],
  gens: [
    (r) => {
      const p = nz(r, -6, 6);
      const k = ri(r, 1, 8);
      return {
        q: `|${lin(1, -p)}| = ${k} を解くと？`,
        a: two(p + k, p - k),
        w: [[`x = ${p + k}`, "s1"], [two(-p + k, -p - k), "s2"], [two(p + k, k - p), "s2"]],
      };
    },
    (r) => {
      const a = ri(r, 1, 3);
      const b = nz(r, -5, 5);
      const c = ri(r, 1, 7);
      const L = frac(-c - b, a);
      const R = frac(c - b, a);
      return {
        q: `|${lin(a, b)}| < ${c} を解くと？`,
        a: `${L} < x < ${R}`,
        w: [[`x < ${R}`, "s1"], [`x < ${L}, ${R} < x`, "s3"], [`${frac(-c + b, a)} < x < ${frac(c + b, a)}`, "s2"]],
      };
    },
    (r) => {
      // |x - p| = ax + b。場合分けの解のうち1つだけが条件に合うように作る
      const p = nz(r, -5, 5);
      const a = pick(r, [2, 3]);
      const b = nz(r, -9, 9);
      if ((p + b) % (1 - a) !== 0 || (p - b) % (a + 1) !== 0) return null;
      const x1 = (p + b) / (1 - a); // x ≧ p のとき
      const x2 = (p - b) / (a + 1); // x < p のとき
      const ok1 = x1 >= p;
      const ok2 = x2 < p;
      if (ok1 === ok2 || x1 === x2) return null;
      const good = ok1 ? x1 : x2;
      const bad = ok1 ? x2 : x1;
      return {
        q: `|${lin(1, -p)}| = ${lin(a, b)} を解くと？`,
        a: `x = ${good}`,
        w: [[two(good, bad), "s3"], [`x = ${bad}`, "s1"], [`x = ${-good}`, "s2"]],
      };
    },
  ],
});

const SUF = "十分条件であるが必要条件ではない";
const NEC = "必要条件であるが十分条件ではない";
const BOTH = "必要十分条件";
const NONE = "必要条件でも十分条件でもない";
const condWrongs = (ans: string): [string, string][] =>
  ans === SUF
    ? [[NEC, "s2"], [BOTH, "s3"], [NONE, "s1"]]
    : ans === NEC
      ? [[SUF, "s2"], [BOTH, "s3"], [NONE, "s1"]]
      : ans === BOTH
        ? [[SUF, "s3"], [NEC, "s3"], [NONE, "s1"]]
        : [[SUF, "s1"], [NEC, "s1"], [BOTH, "s3"]];
// P は Q であるための何条件？（P ⇒ Q が成り立つか、Q ⇒ P が成り立つか）
const cond = (P: string, Q: string, pq: boolean, qp: boolean, who = "実数 x") => {
  const ans = pq && qp ? BOTH : pq ? SUF : qp ? NEC : NONE;
  return { q: `${who} について、「${P}」は「${Q}」であるための何条件？`, a: ans, w: condWrongs(ans) };
};

export const setLogic = mathUnit({
  id: "set-logic",
  course: C,
  title: "集合と命題（必要条件・十分条件）",
  example: "「x > 2」は「x > 1」であるための何条件？",
  steps: [
    ["s1", "条件を数直線や集合の図で表す", "graph", "x > 2 と x > 1 を数直線にかくと、どちらが内側になる？", ["数直線", "図", "集合", "範囲", "含"]],
    ["s2", "どちらからどちらが言えるか（矢印の向き）を決める", "condition", "「x > 2 ならば x > 1」は正しい？ 逆向きはどう？", ["ならば", "矢印", "向き", "逆", "言える"]],
    ["s3", "言えないほうは反例を1つ挙げて確かめる", "proof", "x > 1 なのに x > 2 ではない数を1つ挙げられる？", ["反例", "例えば", "たとえば", "1.5"]],
  ],
  gens: [
    (r) => {
      const lo = ri(r, -5, 4);
      const hi = lo + ri(r, 1, 4);
      const big = coin(r) ? "<" : ">";
      // x > hi ⇒ x > lo（x < lo ⇒ x < hi）
      const inner = big === ">" ? `x > ${hi}` : `x < ${lo}`;
      const outer = big === ">" ? `x > ${lo}` : `x < ${hi}`;
      return coin(r) ? cond(inner, outer, true, false) : cond(outer, inner, false, true);
    },
    (r) => {
      const a = ri(r, 1, 9);
      const v = coin(r) ? a : -a;
      return coin(r) ? cond(`x² = ${a * a}`, `x = ${v}`, false, true) : cond(`x = ${v}`, `x² = ${a * a}`, true, false);
    },
    (r) => {
      const a = ri(r, 1, 6);
      const t = pick(r, [0, 1, 2, 3]);
      const flip = coin(r);
      const mk = (P: string, Q: string, pq: boolean, qp: boolean, who?: string) => (flip ? cond(Q, P, qp, pq, who) : cond(P, Q, pq, qp, who));
      if (t === 0) return mk("x > 0 かつ y > 0", "x + y > 0 かつ xy > 0", true, true, "実数 x, y");
      if (t === 1) return mk(`|x| < ${a}`, `-${a} < x < ${a}`, true, true);
      if (t === 2) return mk(`x > ${a}`, `x² > ${a * a}`, true, false);
      return mk(`x > ${a}`, `x < ${a + ri(r, 2, 5)}`, false, false);
    },
  ],
});

// y = a(x - p)² + q を展開した係数
const vform = (a: number, p: number, qq: number) => [a, -2 * a * p, a * p * p + qq];

export const quadGraph = mathUnit({
  id: "quad-graph",
  course: C,
  title: "二次関数のグラフ（平方完成）",
  example: "y = x² - 6x + 5 の頂点",
  exampleFigure: { axes: true, aspect: "free", items: [{ t: "line", pts: plot((x) => x * x - 6 * x + 5, -0.3, 6.3) }, ...mark([3, -4], "頂点 ?", [0, -1], true)] },
  steps: [
    ["s1", "x² の係数で x の項までをくくる", "simplify", "y = 2x² + 8x + 3 で、まず 2 でくくれるのはどの項？", ["くくる", "係数", "2で", "マイナスで"]],
    ["s2", "(x - p)² の形にして、増えた分を引く", "formula", "x² - 6x を (x - 3)² にすると、余分に増えるのはいくつ？", ["平方完成", "半分", "2乗", "引く", "増えた"]],
    ["s3", "頂点の座標を符号に気をつけて読む", "sign", "y = (x - 3)² - 4 の頂点の x 座標は 3？ -3？", ["頂点", "符号", "座標", "逆"]],
  ],
  gens: [
    (r) => {
      const p = nz(r, -5, 5);
      const qq = ri(r, -9, 9);
      const [, b, c] = vform(1, p, qq);
      return {
        q: `y = ${poly([1, b, c])} のグラフの頂点は？`,
        a: `(${p}, ${qq})`,
        w: [[`(${-p}, ${qq})`, "s3"], [`(${p}, ${c + p * p})`, "s2"], [`(${2 * p}, ${c - 4 * p * p})`, "s2"]],
      };
    },
    (r) => {
      const a = ri(r, 2, 3);
      const p = nz(r, -4, 4);
      const qq = ri(r, -9, 9);
      const [, b, c] = vform(a, p, qq);
      return {
        q: `y = ${poly([a, b, c])} のグラフの頂点は？`,
        a: `(${p}, ${qq})`,
        w: [[`(${-p}, ${qq})`, "s3"], [`(${p}, ${c - p * p})`, "s1"], [`(${2 * p}, ${c - 4 * a * p * p})`, "s2"]],
      };
    },
    (r) => {
      const a = pick(r, [-1, -2]);
      const p = nz(r, -4, 4);
      const qq = ri(r, -9, 9);
      const [, b, c] = vform(a, p, qq);
      return {
        q: `y = ${poly([a, b, c])} のグラフの頂点は？`,
        a: `(${p}, ${qq})`,
        w: [[`(${p}, ${c + a * p * p})`, "s1"], [`(${-p}, ${qq})`, "s3"], [`(${2 * p}, ${c - 4 * a * p * p})`, "s2"]],
      };
    },
  ],
});

export const quadMaxMin = mathUnit({
  id: "quad-maxmin",
  course: C,
  title: "二次関数の最大・最小（定義域つき）",
  example: "y = x² - 4x + 1 (0 ≦ x ≦ 3)",
  exampleFigure: {
    axes: true,
    aspect: "free",
    // 定義域（0 ≦ x ≦ 3）の外は薄く、中は太く
    items: [
      { t: "line", pts: plot((x) => x * x - 4 * x + 1, -0.8, 4.8), muted: true, dash: true },
      { t: "line", pts: plot((x) => x * x - 4 * x + 1, 0, 3) },
      ...mark([0, 1], "x = 0", [-1, 1]),
      ...mark([3, -2], "x = 3", [1, 0]),
    ],
  },
  steps: [
    ["s1", "平方完成して頂点と軸を出す", "formula", "y = x² - 4x + 1 の軸は x = いくつ？", ["平方完成", "頂点", "軸"]],
    ["s2", "軸が定義域の中にあるか外にあるかを見る", "condition", "軸 x = -1 は、1 ≦ x ≦ 3 の中にある？", ["定義域", "中", "外", "範囲", "軸"]],
    ["s3", "頂点と両端の値を比べる", "graph", "x = 0 と x = 3 では、どちらが軸から遠い？", ["端", "比べ", "遠い", "グラフ", "両端"]],
  ],
  gens: [
    (r) => {
      const p = ri(r, -3, 4);
      const qq = ri(r, -6, 4);
      const L = p - ri(r, 1, 3);
      const R = p + ri(r, 1, 3);
      const f = (x: number) => (x - p) ** 2 + qq;
      const [, b, c] = vform(1, p, qq);
      return {
        q: `y = ${poly([1, b, c])} (${L} ≦ x ≦ ${R}) の最小値は？`,
        a: `${qq}`,
        w: [[`${f(L)}`, "s2"], [`${f(R)}`, "s3"], [`${c}`, "s1"]],
      };
    },
    (r) => {
      const p = ri(r, -3, 4);
      const qq = ri(r, -6, 4);
      const dl = ri(r, 1, 4);
      const dr = ri(r, 1, 4);
      if (dl === dr) return null;
      const L = p - dl;
      const R = p + dr;
      const f = (x: number) => (x - p) ** 2 + qq;
      const [, b, c] = vform(1, p, qq);
      return {
        q: `y = ${poly([1, b, c])} (${L} ≦ x ≦ ${R}) の最大値は？`,
        a: `${Math.max(f(L), f(R))}`,
        w: [[`${Math.min(f(L), f(R))}`, "s3"], [`${qq}`, "s2"], [`${c + p * p}`, "s1"]],
      };
    },
    (r) => {
      const p = ri(r, -4, 3);
      const qq = ri(r, -6, 4);
      const L = p + ri(r, 1, 2);
      const R = L + ri(r, 1, 3);
      const f = (x: number) => (x - p) ** 2 + qq;
      const [, b, c] = vform(1, p, qq);
      const flip = coin(r);
      // 定義域が軸の右（flip なら左）にある
      const [LL, RR] = flip ? [2 * p - R, 2 * p - L] : [L, R];
      const near = flip ? RR : LL;
      const far = flip ? LL : RR;
      return {
        q: `y = ${poly([1, b, c])} (${LL} ≦ x ≦ ${RR}) の最小値は？`,
        a: `${f(near)}`,
        w: [[`${qq}`, "s2"], [`${f(far)}`, "s3"], [`${c}`, "s1"]],
      };
    },
  ],
});

// α < β の範囲の書き方
const inside = (a: number, b: number, eq: boolean) => `${a} ${eq ? "≦" : "<"} x ${eq ? "≦" : "<"} ${b}`;
const outside = (a: number, b: number, eq: boolean) => `x ${eq ? "≦" : "<"} ${a}, ${b} ${eq ? "≦" : "<"} x`;

export const quadInequality = mathUnit({
  id: "quad-inequality",
  course: C,
  title: "二次不等式",
  example: "x² - x - 6 < 0",
  exampleFigure: { axes: true, aspect: "free", items: [{ t: "line", pts: plot((x) => x * x - x - 6, -3.2, 4.2) }, ...mark([-2, 0], "?", [-1, 1], true), ...mark([3, 0], "?", [1, 1], true)] },
  steps: [
    ["s1", "= 0 とした方程式の解を先に求める", "precompute", "x² - x - 6 = 0 の解は？", ["解", "=0", "因数分解", "先に"]],
    ["s2", "グラフが x 軸より上か下かで範囲を決める", "graph", "y = x² - x - 6 のグラフが x 軸より下にあるのは、どの範囲？", ["グラフ", "上", "下", "x軸", "間", "外側"]],
    ["s3", "x² の係数が負なら -1 をかけて向きを変える", "sign", "-x² + 2x + 8 ≧ 0 の両辺に -1 をかけると、不等号はどうなる？", ["-1", "マイナス1", "向き", "逆", "係数が負"]],
  ],
  gens: [
    (r) => {
      const a = nz(r, -6, 5);
      const b = a + ri(r, 1, 7);
      const op = pick(r, ["<", ">", "≦", "≧"]);
      const eq = op === "≦" || op === "≧";
      const inn = op === "<" || op === "≦";
      const pick2 = (i: boolean, x: number, y: number, e: boolean) => (i ? inside(x, y, e) : outside(x, y, e));
      return {
        q: `${poly([1, -(a + b), a * b])} ${op} 0 を解くと？`,
        a: pick2(inn, a, b, eq),
        w: [[pick2(!inn, a, b, eq), "s2"], [pick2(inn, -b, -a, eq), "s1"], [pick2(inn, a, b, !eq), "s2"]],
      };
    },
    (r) => {
      const a = nz(r, -6, 5);
      const b = a + ri(r, 1, 7);
      const op = pick(r, ["<", ">", "≦", "≧"]);
      const eq = op === "≦" || op === "≧";
      // -(x - a)(x - b) op 0 → (x - a)(x - b) は逆向き
      const inn = op === ">" || op === "≧";
      const pick2 = (i: boolean, x: number, y: number, e: boolean) => (i ? inside(x, y, e) : outside(x, y, e));
      return {
        q: `${poly([-1, a + b, -a * b])} ${op} 0 を解くと？`,
        a: pick2(inn, a, b, eq),
        w: [[pick2(!inn, a, b, eq), "s3"], [pick2(inn, -b, -a, eq), "s1"], [pick2(inn, a, b, !eq), "s2"]],
      };
    },
    (r) => {
      const p = nz(r, -5, 5);
      const op = pick(r, [">", "≧", "<", "≦"]);
      const labels: Record<string, string> = { ">": `${p} 以外のすべての実数`, "≧": "すべての実数", "<": "解なし", "≦": `x = ${p}` };
      const ans = labels[op];
      const rest = Object.values(labels).filter((l) => l !== ans);
      return {
        q: `${poly([1, -2 * p, p * p])} ${op} 0 を解くと？`,
        a: ans,
        w: shuffle(r, rest).map((l, i) => [l, i === 2 ? "s1" : "s2"] as [string, string]),
      };
    },
  ],
});

// 直角三角形の辺（対辺, 隣辺, 斜辺）
const TRIPLES: [number, number, number][] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [20, 21, 29],
];
// sin/cos の値（1/2, √2/2, √3/2 の大きさと符号）
const MAG = ["0", "1/2", "√2/2", "√3/2", "1"];
const TRIG: Record<number, [number, number]> = {
  // 角度: [sin の番号(符号つき), cos の番号(符号つき)]  番号は MAG の位置
  0: [0, 4], 30: [1, 3], 45: [2, 2], 60: [3, 1], 90: [4, 0], 120: [3, -1], 135: [2, -2], 150: [1, -3], 180: [0, -4],
};
const val = (k: number) => (k === 0 ? "0" : `${k < 0 ? "-" : ""}${MAG[Math.abs(k)]}`);

export const trigRatio = mathUnit({
  id: "trig-ratio",
  course: C,
  title: "三角比",
  example: "cos 120°",
  exampleFigure: unitCircleFigure(120, "x"),
  steps: [
    ["s1", "図で、角に対する辺（対辺・隣辺・斜辺）を決める", "graph", "角 A から見て、向かい側にある辺はどれ？", ["対辺", "隣辺", "斜辺", "向かい", "図"]],
    ["s2", "sin・cos・tan の定義（相互関係）に当てはめる", "formula", "sin は、どの辺とどの辺の比？", ["定義", "比", "斜辺分の", "sin²", "相互関係"]],
    ["s3", "単位円で、角の大きさから符号を決める", "sign", "120° は単位円のどこ？ x 座標は正？負？", ["単位円", "符号", "正", "負", "鈍角"]],
  ],
  gens: [
    (r) => {
      const [x, y, h] = pick(r, TRIPLES);
      const [o, a] = coin(r) ? [x, y] : [y, x];
      const fn = pick(r, ["sin", "cos", "tan"]);
      const F = (n: number, d: number) => frac(n, d);
      const set: Record<string, [string, [string, string][]]> = {
        sin: [F(o, h), [[F(a, h), "s1"], [F(o, a), "s2"], [F(h, o), "s2"]]],
        cos: [F(a, h), [[F(o, h), "s1"], [F(a, o), "s2"], [F(h, a), "s2"]]],
        tan: [F(o, a), [[F(a, o), "s1"], [F(o, h), "s2"], [F(a, h), "s2"]]],
      };
      const [ans, w] = set[fn];
      // A を左下、直角を C に。BC が対辺、CA が隣辺、AB が斜辺
      const T = { A: [0, 0] as [number, number], C: [a, 0] as [number, number], B: [a, o] as [number, number] };
      const fig = {
        aspect: "equal" as const,
        items: triangleFigure(T, { sides: { a: `${o}`, b: `${a}`, c: `${h}` }, right: "C", extra: [{ t: "angle", at: T.A, a: T.B, b: T.C }] }),
      };
      return { q: `直角三角形で、斜辺が ${h}、角 A の対辺が ${o}、隣辺が ${a} のとき ${fn} A は？`, a: ans, w, fig };
    },
    (r) => {
      const deg = pick(r, [120, 135, 150, 30, 45, 60, 180, 90]);
      const isSin = coin(r);
      const [s, c] = TRIG[deg];
      const me = isSin ? s : c;
      const other = isSin ? c : s;
      if (me === 0) return null;
      return {
        q: `${isSin ? "sin" : "cos"} ${deg}° の値は？`,
        a: val(me),
        w: [[val(-me), "s3"], [val(other), "s2"], [val(-other), "s3"]],
      };
    },
    (r) => {
      const [x, y, h] = pick(r, TRIPLES);
      const [o, a] = coin(r) ? [x, y] : [y, x];
      const obtuse = coin(r);
      return {
        q: `${obtuse ? "90° < θ < 180°" : "0° < θ < 90°"}、sin θ = ${frac(o, h)} のとき cos θ は？`,
        a: frac(obtuse ? -a : a, h),
        w: [[frac(obtuse ? a : -a, h), "s3"], [frac(h - o, h), "s2"], [frac(obtuse ? -a * a : a * a, h * h), "s2"]],
      };
    },
  ],
});

// 1辺 a と2角 A, B の三角形の図（b を求める）
function sineFig(a: number, A: number, B: number) {
  const s = (d: number) => Math.sin((d * Math.PI) / 180);
  const C = 180 - A - B;
  const T = triFromSides(a, (a * s(B)) / s(A), (a * s(C)) / s(A));
  return { aspect: "equal" as const, items: triangleFigure(T, { sides: { a: `${a}`, b: "?" }, angles: { A: `${A}°`, B: `${B}°` } }) };
}

export const sineCosine = mathUnit({
  id: "sine-cosine",
  course: C,
  title: "正弦定理・余弦定理",
  example: "b = 3, c = 5, A = 60° のとき a",
  exampleFigure: { aspect: "equal", items: triangleFigure(triFromSAS(3, 5, 60), { sides: { a: "?", b: "3", c: "5" }, angles: { A: "60°" } }) },
  steps: [
    ["s1", "わかっている辺と角から、使う定理を選ぶ", "formula", "2辺とその間の角がわかっているとき、使うのは正弦定理？余弦定理？", ["余弦定理", "正弦定理", "選ぶ", "間の角", "向かい"]],
    ["s2", "定理の式に正しく代入する", "substitute", "a² = b² + c² - 2bc cos A に、b = 3, c = 5 を入れるとどうなる？", ["代入", "入れる", "cos", "sin"]],
    ["s3", "最後の計算（平方根・角の決定）までする", "calc", "cos C = -1/2 になる角 C は何度？", ["ルート", "平方根", "計算", "角度"]],
  ],
  gens: [
    (r) => {
      const b = ri(r, 2, 8);
      const c = ri(r, 2, 8);
      const A = pick(r, [60, 120]);
      const sg = A === 60 ? -1 : 1;
      const a2 = b * b + c * c + sg * b * c;
      return {
        q: `△ABC で b = ${b}, c = ${c}, A = ${A}° のとき a は？`,
        fig: { aspect: "equal" as const, items: triangleFigure(triFromSAS(b, c, A), { sides: { a: "?", b: `${b}`, c: `${c}` }, angles: { A: `${A}°` } }) },
        a: root(a2),
        w: [[root(b * b + c * c), "s1"], [root(b * b + c * c - sg * b * c), "s2"], [`${a2}`, "s3"]],
      };
    },
    (r) => {
      // sin の値を √k/2 で表す（30°: k=1, 45°: k=2, 60°: k=3）
      const ks: Record<number, number> = { 30: 1, 45: 2, 60: 3 };
      const [A, B] = shuffle(r, [30, 45, 60]);
      const kA = ks[A];
      const kB = ks[B];
      const a = kA * ri(r, 1, 4);
      // b = a·√kB/√kA = (a/kA)·√(kA·kB)
      const [o, i] = sqrtParts(kA * kB);
      const ans = surd(i === 1 ? 0 : a * o, i, i === 1 ? a * o : 0, kA);
      const inv = surd(i === 1 ? 0 : a * o, i, i === 1 ? a * o : 0, kB);
      const [o2, i2] = sqrtParts(kA);
      const noB = surd(i2 === 1 ? 0 : 2 * a * o2, i2, i2 === 1 ? 2 * a * o2 : 0, kA);
      return {
        q: `△ABC で a = ${a}, A = ${A}°, B = ${B}° のとき b は？`,
        fig: sineFig(a, A, B),
        a: ans,
        w: [[inv, "s2"], [noB, "s3"], [`${a}`, "s1"]],
      };
    },
    (r) => {
      const T: [number, number, number, number][] = [
        [3, 5, 7, 120],
        [7, 8, 13, 120],
        [5, 16, 19, 120],
        [3, 4, 5, 90],
        [5, 12, 13, 90],
        [5, 7, 8, 60],
        [3, 7, 8, 60],
      ];
      const [x, y, z, ang] = pick(r, T);
      const t = ri(r, 1, 3);
      // 60° の三角形では、向かい合う辺は真ん中の長さ（7）
      const target = ang === 60 ? y : z;
      const sides = shuffle(r, [x * t, y * t, z * t]);
      const W: Record<number, [string, string][]> = {
        120: [["60°", "s3"], ["150°", "s3"], ["90°", "s1"]],
        90: [["60°", "s1"], ["120°", "s3"], ["45°", "s1"]],
        60: [["120°", "s3"], ["30°", "s3"], ["90°", "s1"]],
      };
      return {
        q: `3辺の長さが ${sides.join(", ")} の三角形で、長さ ${target * t} の辺に向かい合う角は？`,
        a: `${ang}°`,
        w: W[ang],
      };
    },
  ],
});

const num = (x: number) => `${Math.round(x * 100) / 100}`;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};

export const dataAnalysis = mathUnit({
  id: "data-analysis",
  course: C,
  title: "データの分析",
  example: "3, 7, 2, 9, 5, 8 の中央値",
  steps: [
    ["s1", "データを小さい順に並べる", "order", "中央値を出す前に、データをどうしておく？", ["並べ", "小さい順", "順番", "大きさ順"]],
    ["s2", "求めるもの（中央値・分散・四分位数）の定義を選ぶ", "formula", "分散と標準偏差は、どう違う？", ["定義", "中央値", "分散", "四分位", "標準偏差"]],
    ["s3", "定義どおりに最後まで計算する", "calc", "偏差の2乗を全部足したあと、何をする？", ["割る", "平均", "計算", "足す"]],
  ],
  gens: [
    (r) => {
      const xs = shuffle(r, Array.from({ length: 20 }, (_, i) => i + 1)).slice(0, 6);
      const s = [...xs].sort((a, b) => a - b);
      return {
        q: `データ ${xs.join(", ")} の中央値は？`,
        a: num(median(xs)),
        w: [[num((xs[2] + xs[3]) / 2), "s1"], [`${s[2]}`, "s2"], [`${s[3]}`, "s2"]],
      };
    },
    (r) => {
      const pats = [
        [-3, -1, 1, 3],
        [-2, -2, 2, 2],
        [-4, 0, 0, 4],
        [-3, -3, 3, 3],
        [-2, 0, 0, 2],
        [-5, -1, 1, 5],
        [-4, -2, 2, 4],
      ];
      const dev = pick(r, pats);
      const mean = ri(r, 4, 9);
      const xs = shuffle(r, dev.map((d) => mean + d));
      const ss = dev.reduce((t, d) => t + d * d, 0);
      return {
        q: `データ ${xs.join(", ")} の分散は？`,
        a: frac(ss, 4),
        w: [[rootFrac(ss, 4), "s2"], [`${ss}`, "s3"], ["0", "s3"]],
      };
    },
    (r) => {
      let v = ri(r, 1, 5);
      const s = Array.from({ length: 7 }, () => (v += ri(r, 1, 4)));
      const xs = shuffle(r, s);
      const q1 = s[1];
      const q3 = s[5];
      return {
        q: `データ ${xs.join(", ")} の四分位範囲は？`,
        a: `${q3 - q1}`,
        w: [[`${s[6] - s[0]}`, "s2"], [num((s[4] + s[5]) / 2 - (s[1] + s[2]) / 2), "s2"], [`${q3 - s[3]}`, "s3"]],
      };
    },
  ],
});

export const MATH1 = [expand, factorize, radical, linearInequality, absoluteValue, setLogic, quadGraph, quadMaxMin, quadInequality, trigRatio, sineCosine, dataAnalysis];
