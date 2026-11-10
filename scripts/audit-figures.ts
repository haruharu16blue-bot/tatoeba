// 図の付き方を単元ごとに一覧にする（解説の例題の図・診断・演習）
import { UNITS } from "@/lib/catalog";
import { seeded } from "@/lib/rng";

for (const u of UNITS.filter((x) => x.ready)) {
  const diag = (u.makeDiagnostic?.(seeded(1)) ?? u.diagnostic).filter((q) => q.figure).length;
  let prac = 0;
  for (let s = 1; s <= 30; s++) if (u.makePractice?.(seeded(s))?.figure) prac++;
  console.log([u.id, u.title, u.exampleFigure ? "例題図あり" : "例題図なし", `診断図${diag}`, `演習図${prac}/30`, u.example ?? ""].join("\t"));
}
