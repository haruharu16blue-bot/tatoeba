// 演習の出し方。プログラムで作れる単元は主にそれを使い、確認済みの追加問題があれば時々混ぜる。
// プログラムで作れない単元は、用意済みの問題と確認済みの追加問題から選ぶ。

import { reviewedPractice, type UnitQuestions } from "@/lib/questions";
import { pick, shuffle } from "@/lib/rng";
import type { Practice, Rng, Unit } from "@/lib/types";
import { QUESTIONS } from "@/lib/units/questions";

// プログラムの問題があるとき、追加問題を出す割合
const EXTRA_RATE = 0.25;

export function practicePool(unit: Unit, data: Record<string, UnitQuestions> = QUESTIONS): Practice[] {
  return [...(unit.bank ?? []), ...reviewedPractice(unit.id, data)];
}

export function practiceFor(unit: Unit, rng: Rng, data: Record<string, UnitQuestions> = QUESTIONS): Practice | null {
  const pool = practicePool(unit, data);
  if (unit.makePractice && (pool.length === 0 || rng() >= EXTRA_RATE)) return unit.makePractice(rng);
  if (pool.length === 0) return null;
  const p = pick(rng, pool);
  return { ...p, options: shuffle(rng, p.options) };
}
