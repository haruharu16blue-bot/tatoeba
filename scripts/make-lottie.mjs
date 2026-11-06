// このアプリ専用の Lottie アニメ（はなまる・チェック・考え中の線）を作る。
// 素材サイトの素材を使わず自作することで、アカウント登録もライセンス確認も要らない。
//   node scripts/make-lottie.mjs  → components/lottie/*.json を作り直す

import { mkdirSync, writeFileSync } from "node:fs";

const FPS = 60;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).concat(1);
const still = (k) => ({ a: 0, k });
const ease = { o: { x: [0.45], y: [0] }, i: { x: [0.2], y: [1] } };
const anim = (keys) => ({ a: 1, k: keys.map(([t, v], i) => ({ t, s: [v], ...(i < keys.length - 1 ? ease : {}) })) });

// 点の列を、なめらかに見える細かい折れ線のパスにする
const path = (pts, closed = false) => ({
  ty: "sh",
  ks: still({ i: pts.map(() => [0, 0]), o: pts.map(() => [0, 0]), v: pts, c: closed }),
});

// 1本の線を「描いていく」レイヤー。start/end はトリム（線のどこからどこまで見せるか）の動き
function strokeLayer({ ind, name, pts, color, width, end, start, op }) {
  return {
    ddd: 0,
    ind,
    ty: 4,
    nm: name,
    sr: 1,
    ks: { o: still(100), r: still(0), p: still([0, 0, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]) },
    ao: 0,
    shapes: [
      {
        ty: "gr",
        nm: name,
        it: [
          path(pts),
          { ty: "st", c: still(hex(color)), o: still(100), w: still(width), lc: 2, lj: 2, ml: 4 },
          { ty: "tr", p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100), sk: still(0), sa: still(0) },
        ],
      },
      { ty: "tm", nm: "trim", s: start ?? still(0), e: end, o: still(0), m: 1 },
    ],
    ip: 0,
    op,
    st: 0,
    bm: 0,
  };
}

const doc = (name, w, h, op, layers) => ({ v: "5.7.4", fr: FPS, ip: 0, op, w, h, nm: name, ddd: 0, assets: [], layers });

const range = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

// はなまる：うずまき＋花びらの輪（赤ペン）
const hanamaru = (() => {
  const c = 120;
  const spiral = range(160, (t) => {
    const th = t * Math.PI * 2 * 2.4 - Math.PI / 2;
    const r = 6 + t * 46;
    return [c + r * Math.cos(th), c + r * Math.sin(th)];
  });
  const petals = range(320, (t) => {
    const th = t * Math.PI * 2 * 1.04 - Math.PI / 2;
    const r = 74 + 20 * Math.abs(Math.sin(4 * th + Math.PI / 2));
    return [c + r * Math.cos(th), c + r * Math.sin(th)];
  });
  return doc("hanamaru", 240, 240, 100, [
    strokeLayer({ ind: 2, name: "petals", pts: petals, color: "#d9483b", width: 7, end: anim([[30, 0], [80, 100]]), op: 100 }),
    strokeLayer({ ind: 1, name: "spiral", pts: spiral, color: "#d9483b", width: 7, end: anim([[0, 0], [34, 100]]), op: 100 }),
  ]);
})();

// チェック：丸を描いてから ✓（緑）
const check = (() => {
  const c = 60;
  const circle = range(120, (t) => {
    const th = t * Math.PI * 2 - Math.PI / 2;
    return [c + 46 * Math.cos(th), c + 46 * Math.sin(th)];
  });
  const mark = [
    [38, 62],
    [53, 77],
    [84, 44],
  ];
  return doc("check", 120, 120, 50, [
    strokeLayer({ ind: 2, name: "mark", pts: mark, color: "#2f8f5b", width: 9, end: anim([[16, 0], [34, 100]]), op: 50 }),
    strokeLayer({ ind: 1, name: "circle", pts: circle, color: "#2f8f5b", width: 6, end: anim([[0, 0], [20, 100]]), op: 50 }),
  ]);
})();

// 考え中：鉛筆で波線を書いては消す（くり返し）
const thinking = (() => {
  const wave = range(120, (t) => [10 + t * 140, 30 + 10 * Math.sin(t * Math.PI * 6) * Math.sin(t * Math.PI)]);
  return doc("thinking", 160, 60, 80, [
    strokeLayer({
      ind: 1,
      name: "wave",
      pts: wave,
      color: "#2f5d9e",
      width: 4,
      end: anim([[0, 0], [40, 100]]),
      start: anim([[40, 0], [79, 100]]),
      op: 80,
    }),
  ]);
})();

mkdirSync("components/lottie", { recursive: true });
for (const [name, data] of Object.entries({ hanamaru, check, thinking })) {
  writeFileSync(`components/lottie/${name}.json`, JSON.stringify(data));
}
console.log("components/lottie に hanamaru / check / thinking を書き出しました");
