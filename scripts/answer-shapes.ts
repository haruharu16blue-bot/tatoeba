// 演習の答えの形を単元ごとに見る（カードで組めるかを決めるため）
import { UNITS } from "@/lib/catalog";
import { practiceFor } from "@/lib/practice";
import { seeded } from "@/lib/rng";

for (const u of UNITS.filter((x) => x.ready)) {
  const out = new Set<string>();
  for (let s = 1; s <= 6; s++) {
    const p = practiceFor(u, seeded(s));
    if (p) out.add(`${p.answer}  ／  ${p.options.filter((o) => o.mistakeStep).map((o) => o.label).join(" | ")}`);
  }
  console.log(`\n## ${u.id}`);
  for (const x of [...out].slice(0, 3)) console.log("  " + x);
}
