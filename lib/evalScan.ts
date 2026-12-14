// 写真の読み取りの精度を測る計算（AIを呼ばない部分）。scripts/eval-scan.ts から使う。
// 読み取った問題と正解の問題を、問題文の似ている順に1対1で組にして、印・正誤・単元が合うかを数える。

export type Mark = "circle" | "cross" | "check" | "none";
export type ScanTruth = { problem: string; mark: Mark; unitId: string | null };
export type ScanRead = { problem: string; mark: Mark; correct: boolean; unitId: string | null; stepId: string | null };

// 比べる前に、空白・記号の書き方のちがいをそろえる
export function normalize(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/^\s*(問\s*\d+|\(\d+\)|\d+[.．])\s*/, "")
    .replace(/[−–—ー‐]/g, "-")
    .replace(/[\s　、。,.]/g, "")
    .toLowerCase();
}

// 2つの文の似ている度合い（0〜1）。1文字ずつの編集距離から出す
export function similarity(a: string, b: string): number {
  const x = [...normalize(a)];
  const y = [...normalize(b)];
  if (x.length === 0 && y.length === 0) return 1;
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[y.length] / Math.max(x.length, y.length);
}

// 似ている順に1対1で組にする。これより似ていなければ「別の問題」とみなす
export const MATCH_MIN = 0.5;

export function matchItems(truth: ScanTruth[], read: ScanRead[]) {
  const cand: { t: number; r: number; s: number }[] = [];
  truth.forEach((t, i) => read.forEach((r, j) => cand.push({ t: i, r: j, s: similarity(t.problem, r.problem) })));
  cand.sort((a, b) => b.s - a.s);
  const usedT = new Set<number>();
  const usedR = new Set<number>();
  const pairs: { truth: ScanTruth; read: ScanRead; sim: number }[] = [];
  for (const c of cand) {
    if (c.s < MATCH_MIN || usedT.has(c.t) || usedR.has(c.r)) continue;
    usedT.add(c.t);
    usedR.add(c.r);
    pairs.push({ truth: truth[c.t], read: read[c.r], sim: c.s });
  }
  return {
    pairs,
    missed: truth.filter((_, i) => !usedT.has(i)), // 写っているのに読まれなかった問題
    extra: read.filter((_, j) => !usedR.has(j)), // 写っていないのに出てきた問題
  };
}

// 正解の印と「✓の意味」から、正誤の正解を出す（アプリと同じ決まり）
export function truthCorrect(mark: Mark, checkMeans: "correct" | "wrong"): boolean {
  if (mark === "cross") return false;
  if (mark === "check") return checkMeans === "correct";
  return true;
}

export type ScanCaseResult = {
  id: string;
  total: number; // 正解の問題数
  found: number; // 組にできた（読めた）問題数
  extra: number;
  markOk: number;
  correctOk: number;
  // まちがえた問題を「正解」と読んでしまった数（記録から漏れる。いちばん困る）
  wrongAsRight: number;
  // 正解した問題を「まちがい」と読んでしまった数（本人が確認画面で外せる）
  rightAsWrong: number;
  unitOk: number;
  textSim: number; // 組にできた問題の問題文の似ている度合いの平均
  personalLeak: string[]; // 出力に出てしまった名前
};

export function scoreCase(
  c: { id: string; checkMeans: "correct" | "wrong"; personal: string[]; items: ScanTruth[] },
  read: ScanRead[],
): ScanCaseResult {
  const m = matchItems(c.items, read);
  let markOk = 0, correctOk = 0, wrongAsRight = 0, rightAsWrong = 0, unitOk = 0, sim = 0;
  for (const p of m.pairs) {
    const want = truthCorrect(p.truth.mark, c.checkMeans);
    if (p.read.mark === p.truth.mark) markOk++;
    if (p.read.correct === want) correctOk++;
    else if (want) rightAsWrong++;
    else wrongAsRight++;
    if (p.read.unitId === p.truth.unitId) unitOk++;
    sim += p.sim;
  }
  // 読まれなかった「まちがえた問題」も、記録から漏れるので数える
  wrongAsRight += m.missed.filter((t) => !truthCorrect(t.mark, c.checkMeans)).length;
  const text = read.map((r) => r.problem).join("\n");
  const personalLeak = c.personal.filter((p) => p.length >= 2 && text.includes(p));
  return {
    id: c.id,
    total: c.items.length,
    found: m.pairs.length,
    extra: m.extra.length,
    markOk,
    correctOk,
    wrongAsRight,
    rightAsWrong,
    unitOk,
    textSim: m.pairs.length ? sim / m.pairs.length : 0,
    personalLeak,
  };
}

export function summarize(rs: ScanCaseResult[]) {
  const sum = (k: keyof ScanCaseResult) => rs.reduce((a, r) => a + (r[k] as number), 0);
  const total = sum("total");
  const found = sum("found");
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "－");
  return {
    total,
    found,
    lines: [
      `  問題を見つけた        ${found} / ${total}（${pct(found, total)}）  余計に出た ${sum("extra")}件`,
      `  ○×✓ の読み取り        ${sum("markOk")} / ${found}（${pct(sum("markOk"), found)}）`,
      `  正誤の判定            ${sum("correctOk")} / ${found}（${pct(sum("correctOk"), found)}）`,
      `    まちがいを見逃した  ${sum("wrongAsRight")}件（記録から漏れる）`,
      `    正解をまちがい扱い  ${sum("rightAsWrong")}件（確認画面で外せる）`,
      `  単元の当てはめ        ${sum("unitOk")} / ${found}（${pct(sum("unitOk"), found)}）`,
      `  問題文の一致度        ${pct(rs.reduce((a, r) => a + r.textSim * r.found, 0), found)}`,
      `  名前が出てしまった    ${rs.reduce((a, r) => a + r.personalLeak.length, 0)}件`,
    ],
  };
}
