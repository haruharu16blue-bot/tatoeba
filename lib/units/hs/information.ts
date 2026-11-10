// 情報Ⅰ（高等学校学習指導要領 平成30年告示「(3) コンピュータとプログラミング」：情報のデジタル化・データの表現、論理演算）。試作。
// 答えはプログラムが計算する。誤答は「どの手順でまちがえると出るか」から作る。

import { pick } from "@/lib/rng";
import { ri } from "@/lib/units/math/fmt";
import { defineUnit } from "@/lib/units/math/define";

const C = "情報Ⅰ";
const bin = (n: number) => n.toString(2);
const hex = (n: number) => n.toString(16).toUpperCase();
const rev = (s: string) => [...s].reverse().join("");

export const baseConvert = defineUnit({
  id: "info-base-convert",
  subject: "information",
  course: C,
  title: "2進数・16進数",
  example: "2進数 1011 を10進数で表す",
  steps: [
    ["b1", "各桁の重み（2の累乗・16の累乗）を、右の桁から確かめる", "place-value", "2進数の右から3桁目の重みはいくつ？", ["重み", "累乗", "桁", "1, 2, 4", "右から"]],
    ["b2", "1 が立っている桁の重みを足す／2 で割り続けて余りを出す", "calc", "1011 の 1 が立っている桁の重みを全部足すと？", ["足す", "割り", "余り", "2で割"]],
    ["b3", "余りを下から読む・2進数を4桁ずつ区切って16進数にする", "order", "2 で割った余りは、上から読む？下から読む？", ["下から", "逆", "4桁", "区切", "順番"]],
  ],
  gens: [
    // 2進数 → 10進数
    (r) => {
      const n = ri(r, 9, 63);
      const b = bin(n);
      const top = 2 ** (b.length - 1);
      return {
        q: `2進数 ${b} を10進数で表すと？`,
        a: `${n}`,
        w: [
          [`${parseInt(rev(b), 2)}`, "b1"],
          [`${n - top}`, "b2"],
          [`${n * 2}`, "b1"],
        ],
      };
    },
    // 10進数 → 2進数
    (r) => {
      const n = ri(r, 9, 63);
      const b = bin(n);
      return {
        q: `10進数 ${n} を2進数で表すと？`,
        a: b,
        w: [
          [rev(b), "b3"],
          [bin(n >> 1), "b2"],
          [bin(n + 1), "b2"],
        ],
      };
    },
    // 2進数（8桁）→ 16進数
    (r) => {
      const n = ri(r, 26, 255);
      if (n % 16 < 10 && n >> 4 < 10) return null; // A〜F を1つはふくむ
      const b = bin(n).padStart(8, "0");
      const h = hex(n).padStart(2, "0");
      return {
        q: `2進数 ${b} を16進数で表すと？`,
        a: h,
        w: [
          [rev(h), "b3"],
          [`${n}`, "b1"],
          [hex((n + 1) % 256).padStart(2, "0"), "b2"],
        ],
      };
    },
  ],
});

// 4ビットを1ビットずつ演算する
const bits = (n: number) => n.toString(2).padStart(4, "0");
const AND = (a: number, b: number) => a & b;
const OR = (a: number, b: number) => a | b;
const NOT = (a: number) => ~a & 0b1111;

export const logicOps = defineUnit({
  id: "info-logic",
  subject: "information",
  course: C,
  title: "論理演算（AND・OR・NOT）",
  example: "A = 0110、B = 0101 のとき A AND B",
  practicePrompt: "4ビットの値を、左の桁から順に1ビットずつ計算してください。",
  steps: [
    ["l1", "演算の意味を確かめる（AND は両方1、OR はどちらか1、NOT は反対）", "logic", "1 AND 0 は 1？ 0？", ["両方", "どちらか", "反対", "AND", "OR", "NOT"]],
    ["l2", "かっこの中や NOT がどこにかかるかを確かめて、先に計算する", "order", "NOT (A OR B) の NOT は、A だけにかかる？ A OR B 全体にかかる？", ["かっこ", "先に", "全体", "かかる", "順番"]],
    ["l3", "4つの桁それぞれで最後まで計算する", "calc", "左から2桁目の A と B は、それぞれ 0 と 1 のどっち？", ["桁", "それぞれ", "1ビット", "最後まで"]],
  ],
  gens: [
    (r) => {
      const a = ri(r, 1, 14);
      const b = ri(r, 1, 14);
      const isAnd = r() < 0.5;
      const ans = isAnd ? AND(a, b) : OR(a, b);
      return {
        q: `A = ${bits(a)}、B = ${bits(b)} のとき、A ${isAnd ? "AND" : "OR"} B は？`,
        a: bits(ans),
        w: [
          [bits(isAnd ? OR(a, b) : AND(a, b)), "l1"],
          [bits(NOT(ans)), "l1"],
          [bits(a), "l3"],
        ],
      };
    },
    (r) => {
      const a = ri(r, 1, 14);
      const b = ri(r, 1, 14);
      const ans = NOT(OR(a, b));
      return {
        q: `A = ${bits(a)}、B = ${bits(b)} のとき、NOT (A OR B) は？`,
        a: bits(ans),
        w: [
          [bits(OR(NOT(a), b)), "l2"],
          [bits(OR(a, b)), "l2"],
          [bits(OR(NOT(a), NOT(b))), "l1"],
        ],
      };
    },
    (r) => {
      const a = ri(r, 1, 14);
      const b = ri(r, 1, 14);
      const c = ri(r, 1, 14);
      const ans = OR(AND(a, b), c);
      return {
        q: `A = ${bits(a)}、B = ${bits(b)}、C = ${bits(c)} のとき、(A AND B) OR C は？`,
        a: bits(ans),
        w: [
          [bits(AND(a, OR(b, c))), "l2"],
          [bits(AND(OR(a, b), c)), "l1"],
          [bits(AND(a, b)), "l3"],
        ],
      };
    },
  ],
});

export const dataSize = defineUnit({
  id: "info-data-size",
  subject: "information",
  course: C,
  title: "データ量の計算（画像・音）",
  example: "32×32 画素、16色の画像のデータ量は何バイト？",
  steps: [
    ["d1", "必要な量（画素数・時間・サンプリング周波数など）を問題から書き出す", "condition", "この画像は、全部で何画素ある？", ["画素", "時間", "周波数", "書き出", "全部で"]],
    ["d2", "色の数や段階の数から、1つあたりのビット数を決める（2ⁿ）", "place-value", "16色を区別するには、何ビットいる？", ["ビット", "2の", "累乗", "色", "区別"]],
    ["d3", "ビットを 8 で割ってバイトにする", "unit-convert", "8 ビットは何バイト？", ["8で割", "バイト", "8ビット", "単位"]],
  ],
  gens: [
    // 画像
    (r) => {
      const n = pick(r, [1, 2, 4, 8]);
      const colors = 2 ** n;
      const w = pick(r, [8, 16, 32, 64, 100]);
      const h = pick(r, [8, 16, 32, 50]);
      const px = w * h;
      if ((px * n) % 8 !== 0) return null;
      return {
        q: `${w}×${h} 画素、${colors}色の画像のデータ量は何バイト？（圧縮はしない）`,
        a: `${(px * n) / 8}`,
        w: [
          [`${px * n}`, "d3"],
          [`${(px * colors) / 8}`, "d2"],
          [`${px / 8}`, "d2"],
        ],
      };
    },
    // 音
    (r) => {
      const f = pick(r, [8000, 10000, 16000, 20000]);
      const b = pick(r, [8, 16]);
      const t = ri(r, 2, 5);
      return {
        q: `サンプリング周波数 ${f} Hz、量子化ビット数 ${b} ビットで ${t} 秒間 録音した音（モノラル）のデータ量は何バイト？`,
        a: `${(f * b * t) / 8}`,
        w: [
          [`${f * b * t}`, "d3"],
          [`${(f * t) / 8}`, "d2"],
          [`${(f * b) / 8}`, "d1"],
        ],
      };
    },
    // 区別に必要なビット数
    (r) => {
      const n = ri(r, 5, 200);
      if (Number.isInteger(Math.log2(n))) return null;
      const need = Math.ceil(Math.log2(n));
      return {
        q: `${n} 種類のものを区別するには、最低何ビット必要？`,
        a: `${need}`,
        w: [
          [`${need - 1}`, "d2"],
          [`${need + 1}`, "d2"],
          [`${Math.ceil(n / 8)}`, "d3"],
        ],
      };
    },
  ],
});

export const INFORMATION = [baseConvert, logicOps, dataSize];
