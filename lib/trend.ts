// 間違いの共通点を、決まった形の文にする（AIは使わない。回数はプログラムが数えたもの）

export type TrendInput = {
  tally: { unitTitle: string; stepText: string; skillName: string; count: number }[];
};

export function summarizeTrend(req: TrendInput): string {
  if (req.tally.length === 0) return "まだ記録がありません。";
  // 単元をまたいで合計し、いちばんまちがえている「力」を選ぶ（同じ回数なら記録の先頭に近いもの）
  const sums = new Map<string, number>();
  for (const t of req.tally) sums.set(t.skillName, (sums.get(t.skillName) ?? 0) + t.count);
  const topSkill = [...sums.entries()].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const top = req.tally.find((t) => t.skillName === topSkill)!;
  const same = req.tally.filter((t) => t.skillName === topSkill);
  const units = [...new Set(same.map((t) => t.unitTitle))];
  const total = same.reduce((a, t) => a + t.count, 0);
  // 「力」の名前だけだと何のことかわかりにくいので、いちばん多い手順を例として必ず添える
  if (units.length > 1) {
    // 単元が多いと読みにくいので、3つまでにして「など」をつける
    const names = units.length > 3 ? `${units.slice(0, 3).join("・")}など${units.length}単元` : units.join("・");
    return `${names}で、${top.skillName}に関わる所を計${total}回まちがえています。いちばん多いのは「${top.stepText}」の所です。`;
  }
  return `${top.unitTitle}の「${top.stepText}」の所で${top.count}回まちがえています。`;
}
