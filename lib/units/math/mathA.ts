// 数学A（試作）。問題は毎回数字が変わる。

import { bisectorFigure, chordsFigure, secantFigure } from "@/lib/figure";
import { gcd, pick, shuffle } from "@/lib/rng";
import { mathUnit } from "./define";
import { fact, frac, nCr, nPr, ri, root } from "./fmt";

const C = "数学A";

export const permComb = mathUnit({
  id: "perm-comb",
  course: C,
  title: "順列・組合せ",
  example: "8人から3人を選ぶ方法",
  steps: [
    ["s1", "順番を区別するか、まとめて扱うものがあるかを決める", "counting", "委員長と副委員長を選ぶとき、AさんBさんの組と BさんAさんの組は同じ？", ["順番", "区別", "並べる", "選ぶ", "まとめ"]],
    ["s2", "nPr・nCr・n! のどれに当てはめるかを決める", "formula", "8人から3人を「選ぶ」だけなら、P と C のどちら？", ["P", "C", "階乗", "公式", "順列", "組合せ"]],
    ["s3", "かけ算・割り算を最後まで計算する", "calc", "8C3 は、分子と分母をそれぞれいくつにして計算する？", ["計算", "割る", "かける", "約分"]],
  ],
  gens: [
    (r) => {
      const n = ri(r, 5, 9);
      const roles = pick(r, [["委員長", "副委員長"], ["委員長", "副委員長", "書記"]]);
      const k = roles.length;
      let sum = 0;
      for (let i = 0; i < k; i++) sum += n - i;
      return {
        q: `${n}人から${roles.join("・")}を1人ずつ選ぶ方法は何通り？`,
        a: `${nPr(n, k)}通り`,
        w: [[`${nCr(n, k)}通り`, "s1"], [`${n ** k}通り`, "s2"], [`${sum}通り`, "s3"]],
      };
    },
    (r) => {
      const n = ri(r, 6, 10);
      const k = ri(r, 2, 4);
      return {
        q: `${n}人から${k}人を選ぶ方法は何通り？`,
        a: `${nCr(n, k)}通り`,
        w: [[`${nPr(n, k)}通り`, "s1"], [`${n * k}通り`, "s2"], [`${n ** k}通り`, "s2"]],
      };
    },
    (r) => {
      const n = ri(r, 4, 7);
      return {
        q: `${n}人が1列に並ぶとき、特定の2人 A, B が隣り合う並び方は何通り？`,
        a: `${fact(n - 1) * 2}通り`,
        w: [[`${fact(n - 1)}通り`, "s1"], [`${fact(n)}通り`, "s1"], [`${fact(n) * 2}通り`, "s2"]],
      };
    },
  ],
});

export const probability = mathUnit({
  id: "probability",
  course: C,
  title: "確率",
  example: "サイコロ2個の目の和が7になる確率",
  steps: [
    ["s1", "同じ確からしさで起こる全体の場合の数を数える", "counting", "サイコロ2個の目の出方は全部で何通り？ 和の 2〜12 は同じ確からしさ？", ["全体", "全部", "同様に確からしい", "36"]],
    ["s2", "条件に合う場合の数を、もれなく重なりなく数える", "counting", "和が 7 になる組を、(1, 6) から全部書き出せる？", ["書き出", "もれ", "重なり", "数える", "組"]],
    ["s3", "「少なくとも」は余事象を使い、比を約分する", "simplify", "「少なくとも1枚表」の反対は、どんな場合？", ["余事象", "反対", "1から引", "約分"]],
  ],
  gens: [
    (r) => {
      const s = ri(r, 3, 11);
      const cnt = 6 - Math.abs(s - 7);
      return {
        q: `サイコロを2個投げて、目の和が ${s} になる確率は？`,
        a: frac(cnt, 36),
        w: [[frac(1, 11), "s1"], [frac(Math.ceil(cnt / 2), 36), "s2"], [frac(s, 36), "s2"]],
      };
    },
    (r) => {
      const n = ri(r, 2, 5);
      const all = 2 ** n;
      return {
        q: `コインを${n}枚投げて、少なくとも1枚が表になる確率は？`,
        a: frac(all - 1, all),
        w: [[frac(1, all), "s3"], [frac(n, all), "s2"], [frac(n, n + 1), "s1"]],
      };
    },
    (r) => {
      const red = ri(r, 2, 6);
      const white = ri(r, 2, 6);
      const t = red + white;
      return {
        q: `赤玉${red}個・白玉${white}個の袋から同時に2個取り出すとき、2個とも赤の確率は？`,
        a: frac(nCr(red, 2), nCr(t, 2)),
        w: [[frac(red * red, t * t), "s1"], [frac(red, t), "s2"], [frac(nCr(red, 2), t * (t - 1)), "s1"]],
      };
    },
  ],
});

// サイコロの目の条件
const DICE: [string, number[]][] = [
  ["偶数", [2, 4, 6]],
  ["奇数", [1, 3, 5]],
  ["3の倍数", [3, 6]],
  ["素数", [2, 3, 5]],
  ...[2, 3, 4, 5].map((k): [string, number[]] => [`${k}以上`, [1, 2, 3, 4, 5, 6].filter((x) => x >= k)]),
  ...[2, 3, 4, 5].map((k): [string, number[]] => [`${k}以下`, [1, 2, 3, 4, 5, 6].filter((x) => x <= k)]),
];

export const condProb = mathUnit({
  id: "cond-prob",
  course: C,
  title: "条件付き確率",
  example: "偶数が出たとき、それが4以上である確率",
  steps: [
    ["s1", "何が起きた「あと」の話かを確かめ、全体をしぼる", "condition", "「偶数が出たとき」なら、考える目は何通りにしぼられる？", ["しぼ", "条件", "とき", "起きた後", "全体"]],
    ["s2", "P(A∩B) ÷ P(A) に当てはめる", "formula", "「A かつ B」の確率を、何で割る？", ["割る", "かつ", "P(A)", "公式"]],
    ["s3", "最後まで計算して約分する", "calc", "8/14 は約分するといくつ？", ["約分", "計算", "割り算"]],
  ],
  gens: [
    (r) => {
      const [[an, A], [bn, B]] = shuffle(r, DICE).slice(0, 2);
      const both = A.filter((x) => B.includes(x)).length;
      if (both === 0 || both === A.length || an.slice(-2) === bn.slice(-2)) return null;
      return {
        q: `サイコロを1回投げる。${an}の目が出たとき、それが${bn}である確率は？`,
        a: frac(both, A.length),
        w: [[frac(both, 6), "s2"], [frac(B.length, 6), "s1"], [frac(both, B.length), "s2"]],
      };
    },
    (r) => {
      const n = ri(r, 6, 12);
      const k = ri(r, 2, 4);
      return {
        q: `当たり${k}本を含む${n}本のくじを、A、B の順に1本ずつ引く（戻さない）。A が当たったとき、B も当たる確率は？`,
        a: frac(k - 1, n - 1),
        w: [[frac(k, n), "s1"], [frac(k * (k - 1), n * (n - 1)), "s2"], [frac(k - 1, n), "s3"]],
      };
    },
    (r) => {
      const b = ri(r, 15, 22);
      const g = ri(r, 12, 20);
      const gb = ri(r, 3, 10);
      const gg = ri(r, 3, 10);
      return {
        q: `男子${b}人・女子${g}人のクラスで、眼鏡の人は男子${gb}人・女子${gg}人。眼鏡の人から1人選ぶとき、その人が男子である確率は？`,
        a: frac(gb, gb + gg),
        w: [[frac(gb, b), "s1"], [frac(gb, b + g), "s2"], [frac(gb + gg, gb), "s3"]],
      };
    },
  ],
});

export const angleBisector = mathUnit({
  id: "angle-bisector",
  course: C,
  title: "角の二等分線と比",
  example: "AB = 6, AC = 4, BC = 5 のとき BD",
  exampleFigure: bisectorFigure(5, 4, 6, { AB: "6", AC: "4", BC: "5", BD: "?" }),
  steps: [
    ["s1", "図で、どの辺の比がどの線分の比になるかを確かめる", "graph", "B に近いほうの線分 BD に対応するのは、AB と AC のどっち？", ["図", "対応", "近い", "どの辺"]],
    ["s2", "AB : AC = BD : DC を当てはめる", "formula", "∠A の二等分線は、BC をどんな比に分ける？", ["比", "AB:AC", "二等分線", "分ける"]],
    ["s3", "全体の長さを比で分ける", "calc", "長さ 5 を 3 : 2 に分けると、それぞれいくつ？", ["分ける", "かける", "比例配分", "計算"]],
  ],
  gens: [
    (r) => {
      // 三角形になる長さだけ使う
      for (;;) {
        const p = ri(r, 2, 5);
        const qq = ri(r, 2, 5);
        if (p === qq || gcd(p, qq) !== 1) continue;
        const t = ri(r, 1, 3);
        const u = ri(r, 1, 3);
        const [AB, AC, BC] = [p * t, qq * t, (p + qq) * u];
        if (AB + AC <= BC || AB + BC <= AC || AC + BC <= AB) continue;
        const askB = r() < 0.5;
        const [mine, other] = askB ? [p, qq] : [qq, p];
        return {
          q: `△ABC で AB = ${AB}, AC = ${AC}, BC = ${BC}。∠A の二等分線と BC の交点を D とするとき ${askB ? "BD" : "DC"} は？`,
          fig: bisectorFigure(BC, AC, AB, { AB: `${AB}`, AC: `${AC}`, BC: `${BC}`, [askB ? "BD" : "DC"]: "?" }),
          a: `${mine * u}`,
          w: [[`${other * u}`, "s1"], [frac(BC, 2), "s2"], [frac(BC * mine, other), "s3"]],
        };
      }
    },
    (r) => {
      for (;;) {
        const p = ri(r, 2, 6);
        const qq = ri(r, 2, 6);
        if (p === qq || gcd(p, qq) !== 1) continue;
        const t = ri(r, 1, 3);
        const u = ri(r, 1, 3);
        const [AB, AC, BD] = [p * t, qq * t, p * u];
        const BC = (p + qq) * u;
        if (AB + AC <= BC || AB + BC <= AC || AC + BC <= AB) continue;
        return {
          q: `△ABC で AB = ${AB}, AC = ${AC}。∠A の二等分線と BC の交点を D とすると BD = ${BD} のとき DC は？`,
          fig: bisectorFigure(BC, AC, AB, { AB: `${AB}`, AC: `${AC}`, BD: `${BD}`, DC: "?" }),
          a: `${qq * u}`,
          w: [[frac(BD * AB, AC), "s1"], [`${BD}`, "s2"], [`${BD * AC}`, "s3"]],
        };
      }
    },
    (r) => {
      for (;;) {
        const p = ri(r, 2, 5);
        const qq = ri(r, 2, 5);
        if (p === qq || gcd(p, qq) !== 1) continue;
        const t = ri(r, 1, 3);
        const u = ri(r, 1, 3);
        const [AB, AC, BC] = [p * t, qq * t, (p + qq) * u];
        if (AB + AC <= BC || AB + BC <= AC || AC + BC <= AB) continue;
        return {
          q: `△ABC で AB = ${AB}, AC = ${AC}, BC = ${BC}。∠A の二等分線と BC の交点を D とするとき、BD : DC は？`,
          fig: bisectorFigure(BC, AC, AB, { AB: `${AB}`, AC: `${AC}`, BC: `${BC}` }),
          a: `${p} : ${qq}`,
          w: [[`${qq} : ${p}`, "s1"], ["1 : 1", "s2"], [`${p} : ${p + qq}`, "s3"]],
        };
      }
    },
  ],
});

export const powerOfPoint = mathUnit({
  id: "power-of-point",
  course: C,
  title: "方べきの定理",
  example: "PA = 4, PB = 3, PC = 2 のとき PD",
  exampleFigure: chordsFigure(4, 3, 2, 6, ["4", "3", "2", "?"]),
  steps: [
    ["s1", "点 P から円までの線分を正しく読む（PB は P から遠いほうの点まで）", "graph", "P が円の外にあるとき、PB は PA + AB？ それとも AB？", ["図", "外", "内", "PからBまで", "遠い"]],
    ["s2", "PA・PB = PC・PD（接線なら PT²）の式を立てる", "formula", "交わる2本の線で、等しくなるのはどの長さの積？", ["方べき", "積", "PT²", "等しい"]],
    ["s3", "立てた式を解く", "calc", "4 × 3 = 2 × PD のとき PD はいくつ？", ["解く", "割る", "ルート", "計算"]],
  ],
  gens: [
    (r) => {
      const a = ri(r, 2, 9);
      const b = ri(r, 2, 9);
      const divs = Array.from({ length: a * b }, (_, i) => i + 1).filter((c) => (a * b) % c === 0 && c !== a && c !== b && c < 12 && (a * b) / c < 20);
      if (divs.length === 0) return null;
      const c = pick(r, divs);
      return {
        q: `円の2つの弦 AB, CD が点 P で交わり、PA = ${a}, PB = ${b}, PC = ${c} のとき PD は？`,
        fig: chordsFigure(a, b, c, (a * b) / c, [`${a}`, `${b}`, `${c}`, "?"]),
        a: `${(a * b) / c}`,
        w: [[frac(a * c, b), "s2"], [`${a + b - c}`, "s1"], [`${a * b}`, "s3"]],
      };
    },
    (r) => {
      const a = ri(r, 1, 6);
      const e = ri(r, 1, 8);
      return {
        q: `円の外の点 P から引いた直線が円と A, B で交わり（P, A, B の順）、PA = ${a}, AB = ${e}。P から引いた接線の接点を T とするとき PT は？`,
        fig: secantFigure(a, e, { tangent: true, label: "?" }, [`${a}`, `${e}`]),
        a: root(a * (a + e)),
        w: [[root(a * e), "s1"], [`${a * (a + e)}`, "s3"], [`${a + e}`, "s2"]],
      };
    },
    (r) => {
      const a = ri(r, 1, 6);
      const e = ri(r, 1, 8);
      const pb = a + e;
      const cs = Array.from({ length: 12 }, (_, i) => i + 1).filter((c) => c !== a && (a * pb) % c === 0 && (a * pb) / c > c);
      if (cs.length === 0) return null;
      const c = pick(r, cs);
      return {
        q: `円の外の点 P から引いた2本の直線が、円と A, B および C, D で交わる（P に近いほうが A, C）。PA = ${a}, AB = ${e}, PC = ${c} のとき PD は？`,
        fig: secantFigure(a, e, { tangent: false, pc: c, pd: (a * pb) / c, labels: [`${c}`, "?"] }, [`${a}`, `${e}`]),
        a: `${(a * pb) / c}`,
        w: [[frac(a * e, c), "s1"], [frac(a * c, pb), "s2"], [`${a * pb}`, "s3"]],
      };
    },
  ],
});

// 互除法の余りの列（最後が最大公約数）
function rems(a: number, b: number) {
  const out: number[] = [];
  while (b !== 0) {
    [a, b] = [b, a % b];
    if (b !== 0) out.push(b);
  }
  return out;
}
const euclidGen = (lo: number, hi: number) => (r: () => number) => {
  const g = ri(r, 2, 29);
  const x = ri(r, lo, hi);
  const y = ri(r, lo, hi);
  if (x <= y || gcd(x, y) !== 1) return null;
  const A = g * x;
  const B = g * y;
  if (A > 999) return null;
  const rs = rems(A, B);
  if (rs.length < 3) return null;
  return {
    q: `${A} と ${B} の最大公約数は？`,
    a: `${g}`,
    w: [[`${rs[rs.length - 2]}`, "s3"], [`${rs[0]}`, "s2"], ["1", "s1"]] as [string, string][],
  };
};

export const euclid = mathUnit({
  id: "euclid",
  course: C,
  title: "ユークリッドの互除法",
  example: "391 と 221 の最大公約数",
  steps: [
    ["s1", "大きい数を小さい数で割った余りを出す", "calc", "391 を 221 で割ると、余りはいくつ？", ["余り", "割る", "割り算"]],
    ["s2", "「割った数」と「余り」で割り算をくり返す", "order", "次の割り算では、何を何で割る？", ["くり返", "次", "割った数", "余りで"]],
    ["s3", "余りが 0 になったときの「割った数」を答える", "condition", "余りが 0 になったとき、答えはどの数？", ["0", "ゼロ", "割り切れ", "最後", "直前"]],
  ],
  gens: [euclidGen(5, 20), euclidGen(8, 30), euclidGen(10, 45)],
});

export const baseN = mathUnit({
  id: "base-n",
  course: C,
  title: "n進法",
  example: "1101(2) を10進法で表す",
  steps: [
    ["s1", "それぞれの位の重み（n の何乗か）を書き出す", "notation", "2進法で右から3番目の位は、2 の何乗の位？", ["位", "重み", "乗", "何乗"]],
    ["s2", "位の数と重みをかけて足す／n で割る計算をする", "calc", "1101(2) は、1×8 + 1×4 + 0×2 + 1×1 で合っている？", ["かけて足す", "割る", "余り", "計算"]],
    ["s3", "n で割った余りを、下から順に読む", "order", "11 を 2 で割り続けて出た余りは、上から読む？下から読む？", ["下から", "逆", "順番", "読む"]],
  ],
  gens: [
    (r) => {
      const n = ri(r, 9, 31);
      const s = n.toString(2);
      const rev = [...s].reverse().join("");
      return {
        q: `2進法で表された ${s}(2) を10進法で表すと？`,
        a: `${n}`,
        w: [[`${parseInt(rev, 2)}`, "s3"], [s, "s1"], [`${[...s].filter((c) => c === "1").length}`, "s2"]],
      };
    },
    (r) => {
      const n = ri(r, 5, 30);
      const s = n.toString(2);
      const rev = [...s].reverse().join("");
      return {
        q: `10進法の ${n} を2進法で表すと？`,
        a: `${s}(2)`,
        w: [[`${rev.replace(/^0+/, "")}(2)`, "s3"], [`${(n + 1).toString(2)}(2)`, "s2"], [`${(n - 1).toString(2)}(2)`, "s2"]],
      };
    },
    (r) => {
      const b = pick(r, [3, 4, 5]);
      const d2 = ri(r, 1, b - 1);
      const d1 = ri(r, 0, b - 1);
      const d0 = ri(r, 0, b - 1);
      const s = `${d2}${d1}${d0}`;
      return {
        q: `${b}進法で表された ${s}(${b}) を10進法で表すと？`,
        a: `${d2 * b * b + d1 * b + d0}`,
        w: [[`${d2 * 2 * b + d1 * b + d0}`, "s1"], [s, "s1"], [`${d2 * b * b + d1 + d0}`, "s2"]],
      };
    },
  ],
});

export const MATHA = [permComb, probability, condProb, angleBisector, powerOfPoint, euclid, baseN];
