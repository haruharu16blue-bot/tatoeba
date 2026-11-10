// 問題の図。問題を作るプログラムが、問題と同じ数字から図も作る（AIは使わない。数字が必ず合う）。
// 図に描くのは「問題に書いてあること」だけ。答え（求める長さ・角）は「?」にし、目で測れてしまう角を聞く問題には図を付けない。
//
// 図は「部品」の並び。座標は数学の座標（y は上向き）。画面の大きさへの合わせ込みは描く側（FigureView）がする。

export type Pt = [number, number];

export type FigItem =
  | { t: "line"; pts: Pt[]; closed?: boolean; dash?: boolean; muted?: boolean }
  | { t: "fill"; pts: Pt[] }
  | { t: "circle"; c: Pt; r: number }
  | { t: "dot"; at: Pt }
  | { t: "arrow"; from: Pt; to: Pt }
  // 文字。dir の向きに off ピクセルずらして置く（点の名前は外向き、辺の長さは辺の外側など）
  | { t: "label"; at: Pt; text: string; dir?: Pt; off?: number; ask?: boolean }
  // 角の印。at を頂点に、a 方向と b 方向の間。right なら直角の印。marks は同じ角を示す印の本数
  | { t: "angle"; at: Pt; a: Pt; b: Pt; right?: boolean; marks?: number };

export type Figure = {
  items: FigItem[];
  // 座標軸を描く（グラフ・ベクトル）
  axes?: boolean;
  // equal：縦横を同じ縮尺に（図形）／free：枠に合わせて縦横を別々に（グラフ）
  aspect?: "equal" | "free";
  // 図の下に添える一言（例：「図は正確とは限りません」）
  note?: string;
};

// ── 小さな計算
const add = (p: Pt, q: Pt): Pt => [p[0] + q[0], p[1] + q[1]];
const sub = (p: Pt, q: Pt): Pt => [p[0] - q[0], p[1] - q[1]];
const mul = (p: Pt, k: number): Pt => [p[0] * k, p[1] * k];
const len = (p: Pt) => Math.hypot(p[0], p[1]);
const unit = (p: Pt): Pt => {
  const l = len(p) || 1;
  return [p[0] / l, p[1] / l];
};
const mid = (p: Pt, q: Pt): Pt => mul(add(p, q), 0.5);
const rad = (deg: number) => (deg * Math.PI) / 180;
export const centroid = (ps: Pt[]): Pt => mul(ps.reduce(add, [0, 0]), 1 / ps.length);

// 辺 pq の長さの文字：辺の真ん中に、図形の中心 inside から離れる向きに置く
export function sideLabel(p: Pt, q: Pt, text: string, inside: Pt, ask = false): FigItem {
  const m = mid(p, q);
  const d = sub(q, p);
  let n: Pt = unit([-d[1], d[0]]);
  if (n[0] * (inside[0] - m[0]) + n[1] * (inside[1] - m[1]) > 0) n = mul(n, -1);
  return { t: "label", at: m, text, dir: n, off: 12, ask };
}

// 点の名前：図形の中心から外向きに置く
export const pointLabel = (p: Pt, text: string, inside: Pt): FigItem => ({ t: "label", at: p, text, dir: unit(sub(p, inside)), off: 13 });

// 角の大きさの文字：角の二等分線の向きに、内側へ置く
export function angleLabel(at: Pt, a: Pt, b: Pt, text: string, ask = false): FigItem {
  const dir = unit(add(unit(sub(a, at)), unit(sub(b, at))));
  return { t: "label", at, text, dir, off: 30, ask };
}

// ── 三角形
export type Tri = { A: Pt; B: Pt; C: Pt };

// 3辺 a = BC, b = CA, c = AB から頂点の位置を決める（B を原点、C を x 軸上に）
export function triFromSides(a: number, b: number, c: number): Tri {
  const x = (c * c + a * a - b * b) / (2 * a);
  const y = Math.sqrt(Math.max(c * c - x * x, 0));
  return { B: [0, 0], C: [a, 0], A: [x, y] };
}

// 2辺 b = CA, c = AB とその間の角 A から
export function triFromSAS(b: number, c: number, Adeg: number): Tri {
  const A: Pt = [0, 0];
  const B: Pt = [c, 0];
  const C: Pt = [b * Math.cos(rad(Adeg)), b * Math.sin(rad(Adeg))];
  // BC が下になるように回す（見なれた向き）
  const ang = Math.atan2(C[1] - B[1], C[0] - B[0]);
  const rot = (p: Pt): Pt => {
    const q = sub(p, B);
    return [q[0] * Math.cos(-ang) - q[1] * Math.sin(-ang), q[0] * Math.sin(-ang) + q[1] * Math.cos(-ang)];
  };
  const t = { A: rot(A), B: rot(B), C: rot(C) };
  // A が上に来るように
  return t.A[1] < 0 ? { A: [t.A[0], -t.A[1]], B: t.B, C: [t.C[0], -t.C[1]] } : t;
}

// 三角形の図。sides の a/b/c は辺 BC/CA/AB、angles の A/B/C は角。値が "?" なら求めるもの
export function triangleFigure(
  T: Tri,
  opts: {
    names?: [string, string, string];
    sides?: Partial<Record<"a" | "b" | "c", string>>;
    angles?: Partial<Record<"A" | "B" | "C", string>>;
    right?: "A" | "B" | "C";
    extra?: FigItem[];
  } = {},
): FigItem[] {
  const { A, B, C } = T;
  const g = centroid([A, B, C]);
  const [nA, nB, nC] = opts.names ?? ["A", "B", "C"];
  const items: FigItem[] = [{ t: "line", pts: [A, B, C], closed: true }];
  const s = opts.sides ?? {};
  if (s.a) items.push(sideLabel(B, C, s.a, g, s.a === "?"));
  if (s.b) items.push(sideLabel(C, A, s.b, g, s.b === "?"));
  if (s.c) items.push(sideLabel(A, B, s.c, g, s.c === "?"));
  const at = { A: [A, B, C], B: [B, C, A], C: [C, A, B] } as const;
  for (const k of ["A", "B", "C"] as const) {
    const [p, q, r] = at[k];
    if (opts.right === k) items.push({ t: "angle", at: p, a: q, b: r, right: true });
    const text = opts.angles?.[k];
    if (text) items.push({ t: "angle", at: p, a: q, b: r }, angleLabel(p, q, r, text, text === "?"));
  }
  items.push(...(opts.extra ?? []));
  items.push(pointLabel(A, nA, g), pointLabel(B, nB, g), pointLabel(C, nC, g));
  return items;
}

// 角の二等分線の図。AB = c, AC = b, BC = a。D は BC 上で BD : DC = AB : AC
export function bisectorFigure(a: number, b: number, c: number, labels: { AB?: string; AC?: string; BC?: string; BD?: string; DC?: string }): Figure {
  const T = triFromSides(a, b, c);
  const D: Pt = add(T.B, mul(sub(T.C, T.B), c / (b + c)));
  const g = centroid([T.A, T.B, T.C]);
  const below: Pt = [g[0], g[1] + 1e6]; // BD・DC の文字は BC の下に
  const extra: FigItem[] = [
    { t: "line", pts: [T.A, D] },
    { t: "angle", at: T.A, a: T.B, b: D, marks: 1 },
    { t: "angle", at: T.A, a: D, b: T.C, marks: 1 },
    { t: "dot", at: D },
    { t: "label", at: D, text: "D", dir: [0, -1], off: 13 },
  ];
  if (labels.BD) extra.push(sideLabel(T.B, D, labels.BD, below, labels.BD === "?"));
  if (labels.DC) extra.push(sideLabel(D, T.C, labels.DC, below, labels.DC === "?"));
  return {
    items: triangleFigure(T, { sides: { c: labels.AB, b: labels.AC, a: labels.BC }, extra }),
    aspect: "equal",
  };
}

// ── 円と線（方べきの定理）
// 点 P から方向 θ（ラジアン）に、P からの距離 t の位置
const along = (P: Pt, th: number, t: number): Pt => [P[0] + t * Math.cos(th), P[1] + t * Math.sin(th)];

// 円の中で2つの弦 AB, CD が P で交わる。PA·PB = PC·PD
export function chordsFigure(pa: number, pb: number, pc: number, pd: number, labels: [string, string, string, string]): Figure {
  // P = (d, 0)。弦の向き θ では P·u = (PB - PA)/2 になればよい
  const d = Math.max(Math.abs(pb - pa), Math.abs(pd - pc)) / 2 + 0.6;
  const R = Math.sqrt(pa * pb + d * d);
  const P: Pt = [d, 0];
  const th1 = Math.acos((pb - pa) / (2 * d));
  const th2 = -Math.acos((pd - pc) / (2 * d));
  const A = along(P, th1, pa);
  const Bp = along(P, th1, -pb);
  const Cp = along(P, th2, pc);
  const Dp = along(P, th2, -pd);
  const O: Pt = [0, 0];
  const out = (p: Pt, text: string): FigItem => ({ t: "label", at: p, text, dir: unit(p), off: 13 });
  return {
    aspect: "equal",
    items: [
      { t: "circle", c: O, r: R },
      { t: "line", pts: [A, Bp] },
      { t: "line", pts: [Cp, Dp] },
      { t: "dot", at: P },
      { t: "label", at: P, text: "P", dir: [1, 0], off: 12 },
      ...segOnLine(P, A, labels[0], O),
      ...segOnLine(P, Bp, labels[1], O),
      ...segOnLine(P, Cp, labels[2], O),
      ...segOnLine(P, Dp, labels[3], O),
      out(A, "A"),
      out(Bp, "B"),
      out(Cp, "C"),
      out(Dp, "D"),
    ],
  };
}

// 線分の長さの文字（空なら付けない）
function segOnLine(p: Pt, q: Pt, text: string, away: Pt): FigItem[] {
  if (!text) return [];
  const m = mid(p, q);
  const d = sub(q, p);
  let n: Pt = unit([-d[1], d[0]]);
  if (n[0] * (away[0] - m[0]) + n[1] * (away[1] - m[1]) > 0) n = mul(n, -1);
  return [{ t: "label", at: m, text, dir: n, off: 11, ask: text.includes("?") }];
}

// 円の外の点 P から、割線（P, A, B の順）と、接線 PT または2本目の割線（P, C, D の順）
export function secantFigure(
  pa: number,
  ab: number,
  second: { tangent: true; label: string } | { tangent: false; pc: number; pd: number; labels: [string, string] },
  labels: [string, string],
): Figure {
  const pb = pa + ab;
  const pd2 = second.tangent ? 0 : second.pd;
  const pc2 = second.tangent ? 0 : second.pc;
  // 半径は、どちらの弦も入る大きさに
  const R = Math.max(ab / 2, second.tangent ? 0 : (pd2 - pc2) / 2) + 1.2;
  const dist = Math.sqrt(R * R + pa * pb);
  const P: Pt = [dist, 0];
  const O: Pt = [0, 0];
  // P から原点向き（π）を基準に、弦の向きを決める：P·u = -(PA+PB)/2
  const th = (s: number, sum: number) => s * Math.acos(-sum / (2 * dist));
  const t1 = th(1, pa + pb);
  const A = along(P, t1, pa);
  const B = along(P, t1, pb);
  const out = (p: Pt, text: string): FigItem => ({ t: "label", at: p, text, dir: unit(p), off: 13 });
  // P に近い点（A・C）の名前は円の内側に置き、P の近くの長さの文字と重ならないように
  const inn = (p: Pt, text: string): FigItem => ({ t: "label", at: p, text, dir: unit(mul(p, -1)), off: 12 });
  // 上の線の長さは上に、下の線の長さは下に
  const up: Pt = [P[0], -1e6];
  const down: Pt = [P[0], 1e6];
  const items: FigItem[] = [
    { t: "circle", c: O, r: R },
    { t: "line", pts: [P, B] },
    { t: "dot", at: P },
    { t: "label", at: P, text: "P", dir: [1, 0], off: 12 },
    ...segOnLine(P, A, labels[0], up),
    ...segOnLine(A, B, labels[1], up),
    inn(A, "A"),
    out(B, "B"),
  ];
  if (second.tangent) {
    // 接点 T：∠OTP が直角
    const phi = -Math.acos(R / dist);
    const T: Pt = [R * Math.cos(phi), R * Math.sin(phi)];
    items.push({ t: "line", pts: [P, T] }, { t: "dot", at: T }, out(T, "T"), ...segOnLine(P, T, second.label, down));
  } else {
    const t2 = th(-1, pc2 + pd2);
    const C = along(P, t2, pc2);
    const D = along(P, t2, pd2);
    items.push({ t: "line", pts: [P, D] }, inn(C, "C"), out(D, "D"), ...segOnLine(P, C, second.labels[0], down), ...segOnLine(C, D, "", down), ...segOnLine(P, D, second.labels[1], O));
  }
  return { aspect: "equal", items };
}

// ── グラフ
// 関数を折れ線にする
export function plot(f: (x: number) => number, x0: number, x1: number, n = 60): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / n;
    return [x, f(x)] as Pt;
  });
}

// 2つのグラフ f（上）と g（下）にはさまれた部分（x0〜x1）
export function between(f: (x: number) => number, g: (x: number) => number, x0: number, x1: number): Pt[] {
  return [...plot(f, x0, x1, 40), ...plot(g, x0, x1, 40).reverse()];
}

export const fig = (items: FigItem[], extra: Omit<Figure, "items"> = {}): Figure => ({ items, ...extra });

// 点と、その名前（dir の向きに置く）
export const mark = (p: Pt, text: string, dir: Pt = [1, 1], ask = false): FigItem[] => [
  { t: "dot", at: p },
  { t: "label", at: p, text, dir: unit(dir), off: 14, ask },
];

// 単位円で角 deg の点 P をとる図。P から x 軸へ垂線を下ろし、聞いている座標を「?」にする
export function unitCircleFigure(deg: number, ask: "x" | "y"): Figure {
  const P: Pt = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  const O: Pt = [0, 0];
  const foot: Pt = [P[0], 0];
  const half = rad(deg / 2);
  return {
    axes: true,
    aspect: "equal",
    items: [
      { t: "circle", c: O, r: 1 },
      { t: "line", pts: [O, P] },
      { t: "line", pts: [P, foot], dash: true, muted: true },
      { t: "angle", at: O, a: [1, 0], b: P },
      { t: "label", at: O, text: `${deg}°`, dir: [Math.cos(half), Math.sin(half)], off: 34 },
      ...mark(P, "P", P),
      ask === "x"
        ? { t: "label", at: foot, text: "x 座標 ?", dir: [0, P[1] >= 0 ? -1 : 1], off: 14, ask: true }
        : { t: "label", at: mid(P, foot), text: "y 座標 ?", dir: [P[0] >= 0 ? 1 : -1, 0], off: 30, ask: true },
    ],
  };
}
