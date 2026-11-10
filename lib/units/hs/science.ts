// 理科（高等学校学習指導要領 平成30年告示）。試作。答えはプログラムが計算する。
//   化学基礎「(2) 物質の構成」原子の構造／「(3) 物質の変化とその利用」物質量
//   物理基礎「(1) 物体の運動とエネルギー」等加速度直線運動／「(2) 様々な物理現象とエネルギーの利用」電気
//   生物基礎「(2) 生物の特徴」遺伝情報とDNA

import { pick } from "@/lib/rng";
import { defineUnit } from "@/lib/units/math/define";
import { ri } from "@/lib/units/math/fmt";

// 小数は2桁までにして、余分な 0 を消す
const num = (x: number) => `${parseFloat(x.toFixed(2))}`;
const SUB = "₀₁₂₃₄₅₆₇₈₉";
const chem = (f: string) => f.replace(/\d/g, (d) => SUB[Number(d)]);

// ── 化学基礎：物質量
// M：モル質量、wrongM：化学式の右下の数（添字）を数え忘れたときのモル質量、mass：使う原子量
const SUBSTANCES = [
  { f: "H2O", M: 18, wrongM: 17, mass: "H = 1、O = 16" },
  { f: "CO2", M: 44, wrongM: 28, mass: "C = 12、O = 16" },
  { f: "O2", M: 32, wrongM: 16, mass: "O = 16" },
  { f: "N2", M: 28, wrongM: 14, mass: "N = 14" },
  { f: "CH4", M: 16, wrongM: 13, mass: "H = 1、C = 12" },
  { f: "NH3", M: 17, wrongM: 15, mass: "H = 1、N = 14" },
  { f: "CaCO3", M: 100, wrongM: 68, mass: "C = 12、O = 16、Ca = 40" },
];
const MOLS = [0.5, 1.5, 2, 2.5, 3, 4, 5];

export const mole = defineUnit({
  id: "science-mole",
  subject: "science",
  course: "化学基礎",
  title: "物質量（mol）の計算",
  example: "H₂O 36 g は何 mol？（H = 1、O = 16）",
  steps: [
    ["m1", "原子量から分子量（モル質量 g/mol）を求める（右下の数も数える）", "calc", "H₂O の分子量は、H が何個分と O が何個分？", ["分子量", "モル質量", "原子量", "右下", "個分"]],
    ["m2", "質量 ÷ モル質量で物質量を出す（かけるか割るかを決める）", "formula", "18 g/mol の物質が 36 g あったら、何 mol 分？", ["割る", "÷", "かける", "質量", "物質量"]],
    ["m3", "気体の体積は 1 mol あたり 22.4 L（標準状態）を使う", "unit-convert", "標準状態で 1 mol の気体は何 L？", ["22.4", "体積", "標準状態", "L"]],
  ],
  gens: [
    // 質量 → 物質量
    (r) => {
      const s = pick(r, SUBSTANCES);
      const n = pick(r, MOLS);
      const g = s.M * n;
      return {
        q: `${chem(s.f)} ${num(g)} g は何 mol？（原子量 ${s.mass}）`,
        a: num(n),
        w: [
          [num(g * s.M), "m2"],
          [num(g / s.wrongM), "m1"],
          [num(s.M / g), "m2"],
        ],
      };
    },
    // 物質量 → 質量
    (r) => {
      const s = pick(r, SUBSTANCES);
      const n = pick(r, MOLS);
      return {
        q: `${chem(s.f)} ${num(n)} mol は何 g？（原子量 ${s.mass}）`,
        a: num(s.M * n),
        w: [
          [num(s.wrongM * n), "m1"],
          [num(s.M / n), "m2"],
          [num(s.M), "m2"],
        ],
      };
    },
    // 物質量 → 気体の体積
    (r) => {
      const s = pick(r, SUBSTANCES.filter((x) => x.f !== "H2O" && x.f !== "CaCO3"));
      const n = pick(r, MOLS);
      return {
        q: `標準状態（0 ℃、1.013×10⁵ Pa）で ${chem(s.f)} ${num(n)} mol の体積は何 L？`,
        a: num(22.4 * n),
        w: [
          [num(22.4 / n), "m2"],
          [num(n / 22.4), "m2"],
          [num(s.M * n), "m3"],
        ],
      };
    },
  ],
});

// ── 化学基礎：原子の構造
const ELEMENTS = [
  { sym: "Li", z: 3, a: 7 },
  { sym: "C", z: 6, a: 12 },
  { sym: "N", z: 7, a: 14 },
  { sym: "O", z: 8, a: 16 },
  { sym: "Na", z: 11, a: 23 },
  { sym: "Mg", z: 12, a: 24 },
  { sym: "Al", z: 13, a: 27 },
  { sym: "Cl", z: 17, a: 35 },
  { sym: "K", z: 19, a: 39 },
  { sym: "Ca", z: 20, a: 40 },
];
// イオン：charge は価数（+ なら電子を失う）
const IONS = [
  { name: "Na⁺", z: 11, charge: 1 },
  { name: "Mg²⁺", z: 12, charge: 2 },
  { name: "Al³⁺", z: 13, charge: 3 },
  { name: "K⁺", z: 19, charge: 1 },
  { name: "Ca²⁺", z: 20, charge: 2 },
  { name: "Cl⁻", z: 17, charge: -1 },
  { name: "O²⁻", z: 8, charge: -2 },
  { name: "S²⁻", z: 16, charge: -2 },
];

export const atomStructure = defineUnit({
  id: "science-atom",
  subject: "science",
  course: "化学基礎",
  title: "原子の構造（陽子・中性子・電子）",
  example: "質量数 23、原子番号 11 の Na 原子の中性子の数",
  steps: [
    ["a1", "原子番号＝陽子の数（原子なら電子の数も同じ）を読み取る", "notation", "原子番号 11 の原子の陽子は何個？", ["原子番号", "陽子", "電子の数", "同じ"]],
    ["a2", "質量数＝陽子の数＋中性子の数 から中性子の数を出す", "calc", "質量数 23、陽子 11 個なら、中性子は何個？", ["質量数", "中性子", "引く", "足す"]],
    ["a3", "イオンは電子の数だけが変わる（＋なら減る、−なら増える）", "sign", "Na⁺ は電子を受け取った？ 失った？", ["電子", "失", "受け取", "増え", "減", "価数"]],
  ],
  gens: [
    (r) => {
      const e = pick(r, ELEMENTS);
      return {
        q: `質量数 ${e.a}、原子番号 ${e.z} の ${e.sym} 原子の中性子の数は？`,
        a: `${e.a - e.z}`,
        w: [
          [`${e.z}`, "a1"],
          [`${e.a}`, "a2"],
          [`${e.a + e.z}`, "a2"],
        ],
      };
    },
    (r) => {
      const i = pick(r, IONS);
      return {
        q: `${i.name}（原子番号 ${i.z}）に含まれる電子の数は？`,
        a: `${i.z - i.charge}`,
        w: [
          [`${i.z}`, "a3"],
          [`${i.z + i.charge}`, "a3"],
          [`${i.z * 2}`, "a1"],
        ],
      };
    },
    (r) => {
      const e = pick(r, ELEMENTS);
      const n = e.a - e.z;
      return {
        q: `質量数 ${e.a}、中性子の数 ${n} の原子に含まれる電子の数は？`,
        a: `${e.z}`,
        w: [
          [`${n}`, "a1"],
          [`${e.a}`, "a2"],
          [`${e.a + n}`, "a2"],
        ],
      };
    },
  ],
});

// ── 物理基礎：等加速度直線運動
export const uniformAccel = defineUnit({
  id: "science-uniform-accel",
  subject: "science",
  course: "物理基礎",
  title: "等加速度直線運動",
  example: "初速度 4 m/s、加速度 2 m/s² で 3 秒間進んだときの速さ",
  steps: [
    ["k1", "わかっている量（v₀・a・t・x）を書き出し、向き（＋−）を決める", "condition", "初速度・加速度・時間のうち、わかっているのはどれ？", ["初速度", "加速度", "書き出", "向き", "正の向き"]],
    ["k2", "求める量に合う式（v = v₀ + at、x = v₀t + ½at²、v² − v₀² = 2ax）を選ぶ", "formula", "時間がわからないとき、どの式なら使える？", ["式", "v = v₀ + at", "½at²", "2ax", "選ぶ"]],
    ["k3", "代入して計算する（½ や t² を忘れない）", "calc", "½at² の t は、2乗する？", ["代入", "2乗", "½", "計算"]],
  ],
  gens: [
    (r) => {
      const v0 = ri(r, 1, 10);
      const a = ri(r, 1, 5);
      const t = ri(r, 2, 6);
      return {
        q: `初速度 ${v0} m/s、加速度 ${a} m/s² で ${t} 秒間進んだときの速さは何 m/s？`,
        a: num(v0 + a * t),
        w: [
          [num(a * t), "k1"],
          [num(v0 * t + (a * t * t) / 2), "k2"],
          [num(v0 + a), "k3"],
        ],
      };
    },
    (r) => {
      const v0 = ri(r, 1, 8);
      const a = ri(r, 1, 4) * 2;
      const t = ri(r, 2, 5);
      return {
        q: `初速度 ${v0} m/s、加速度 ${a} m/s² で ${t} 秒間に進む距離は何 m？`,
        a: num(v0 * t + (a * t * t) / 2),
        w: [
          [num(v0 * t + a * t * t), "k3"],
          [num(v0 * t + (a * t) / 2), "k3"],
          // 等速の式 x = vt を使ってしまった
          [num(v0 * t), "k2"],
        ],
      };
    },
    (r) => {
      const v0 = pick(r, [10, 12, 14, 16, 20]);
      const a = pick(r, [2, 4, 5]);
      const x = (v0 * v0) / (2 * a);
      return {
        q: `${v0} m/s で走っていた物体が、一定の加速度で減速して止まった。加速度の大きさが ${a} m/s² のとき、止まるまでに進んだ距離は何 m？`,
        a: num(x),
        w: [
          [num((v0 * v0) / a), "k3"],
          [num(v0 / (2 * a)), "k2"],
          [`-${num(x)}`, "k1"],
        ],
      };
    },
  ],
});

// ── 物理基礎：オームの法則と電力
export const ohm = defineUnit({
  id: "science-ohm",
  subject: "science",
  course: "物理基礎",
  title: "オームの法則と電力",
  example: "10 Ω の抵抗に 20 V の電圧をかけたときの電流",
  steps: [
    ["o1", "回路の量（電圧 V・電流 I・抵抗 R）と、つながり方（直列・並列）を書き出す", "condition", "この回路の抵抗は直列？ 並列？", ["電圧", "電流", "抵抗", "直列", "並列"]],
    ["o2", "V = RI を、求める量に合わせて変形する", "formula", "電流を求めたいとき、V = RI をどう変形する？", ["V = RI", "変形", "割る", "I = V/R"]],
    ["o3", "合成抵抗や電力 P = VI を計算する", "calc", "直列の 2 つの抵抗をまとめると何 Ω？", ["合成抵抗", "電力", "P = VI", "足す"]],
  ],
  gens: [
    (r) => {
      const R = pick(r, [2, 4, 5, 10, 20]);
      const I = pick(r, [0.5, 1.5, 2, 3, 4]);
      const V = R * I;
      return {
        q: `${R} Ω の抵抗に ${num(V)} V の電圧をかけたとき、流れる電流は何 A？`,
        a: num(I),
        w: [
          [num(V * R), "o2"],
          [num(R / V), "o2"],
          [num(V + R), "o1"],
        ],
      };
    },
    (r) => {
      const R1 = pick(r, [2, 3, 4, 6]);
      const R2 = pick(r, [4, 6, 8, 12]);
      const I = pick(r, [0.5, 1, 2]);
      const V = I * (R1 + R2);
      const par = (R1 * R2) / (R1 + R2);
      return {
        q: `${R1} Ω と ${R2} Ω の抵抗を直列につなぎ、${num(V)} V の電圧をかけた。流れる電流は何 A？`,
        a: num(I),
        w: [
          [num(V / R1), "o1"],
          [num(V / par), "o3"],
          [num(V * (R1 + R2)), "o2"],
        ],
      };
    },
    (r) => {
      const R = pick(r, [2, 4, 5, 10]);
      const V = pick(r, [4, 6, 10, 20]);
      if ((V * V) % R !== 0) return null;
      return {
        q: `${R} Ω の抵抗に ${V} V の電圧をかけたとき、消費電力は何 W？`,
        a: num((V * V) / R),
        w: [
          [num(V / R), "o3"],
          [num(V * R), "o2"],
          [num(V * V * R), "o2"],
        ],
      };
    },
  ],
});

// ── 生物基礎：DNA の塩基
const PAIR: Record<string, string> = { A: "T", T: "A", G: "C", C: "G" };
// まちがった組み合わせ（A–G、T–C）
const MISPAIR: Record<string, string> = { A: "G", G: "A", T: "C", C: "T" };
const seq = (r: () => number, n: number) => Array.from({ length: n }, () => pick(r, ["A", "T", "G", "C"])).join("");
const map = (s: string, t: Record<string, string>) => [...s].map((c) => t[c]).join("");

export const dnaBase = defineUnit({
  id: "science-dna",
  subject: "science",
  course: "生物基礎",
  title: "DNAの塩基（相補性と割合）",
  example: "2本鎖DNAで A が 30% のとき G は何%？",
  steps: [
    ["n1", "A と T、G と C が対になる（相補的）ことを使う", "notation", "A と対になる塩基はどれ？", ["相補", "対", "A と T", "G と C", "ペア"]],
    ["n2", "2本鎖では A = T、G = C の割合になることから式を立てる", "formula", "A が 30% なら、T は何%？", ["等しい", "A = T", "G = C", "同じ割合"]],
    ["n3", "全部で 100% になるように残りを計算する", "calc", "A と T で 60% なら、G と C は合わせて何%？", ["100", "残り", "合わせて", "引く", "半分"]],
  ],
  gens: [
    (r) => {
      const a = ri(r, 12, 38);
      return {
        q: `2本鎖DNAで、塩基 A の割合が ${a}% のとき、G の割合は何%？`,
        a: `${50 - a}`,
        w: [
          [`${a}`, "n1"],
          [`${100 - a}`, "n3"],
          [`${100 - 2 * a}`, "n2"],
        ],
      };
    },
    (r) => {
      const s = seq(r, 6);
      if (new Set(s).size < 3) return null;
      return {
        q: `DNAの一方の鎖の塩基配列が ${s} のとき、もう一方の鎖（向かい合う側）の配列は？`,
        a: map(s, PAIR),
        w: [
          [map(s, MISPAIR), "n1"],
          [s, "n1"],
          [map(s, PAIR).replace(/T/g, "U"), "n1"],
        ],
      };
    },
    (r) => {
      const c = ri(r, 12, 38);
      return {
        q: `2本鎖DNAで、塩基 C の割合が ${c}% のとき、A の割合は何%？`,
        a: `${50 - c}`,
        w: [
          [`${c}`, "n1"],
          [`${100 - c}`, "n3"],
          [`${100 - 2 * c}`, "n2"],
        ],
      };
    },
  ],
});

export const SCIENCE_HS = [atomStructure, mole, uniformAccel, ohm, dnaBase];
