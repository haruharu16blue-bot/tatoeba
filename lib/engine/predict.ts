// 先回り予測：苦手なスキルが出てくる、まだ解いていない単元を探す。
// 「解き方の手順は単元をまたいで共通する。だから予測の理由を説明できる」（企画シート p.11）

import { UNITS } from "@/lib/catalog";
import { skillById } from "@/lib/skills";
import type { LearnEvent, Unit } from "@/lib/types";
import { scoreSkills, scoreSteps, type Score } from "./mastery";

export type Recommendation = {
  unitId: string;
  kind: "ahead" | "review";
  skill: string;
  // 予測の理由（画面にそのまま出す）
  reason: string;
  // この単元で重点的に見る手順
  focusSteps: string[];
  priority: number;
};

export function recommend(events: LearnEvent[], now = Date.now(), units: Unit[] = UNITS): Recommendation[] {
  const skills = scoreSkills(events, now, units);
  const steps = scoreSteps(events, now, units);
  const touched = new Set(events.map((e) => e.unitId));

  // 苦手・あやしいスキルを、苦手な順に
  const weak = [...skills.entries()]
    .filter(([, s]) => s.level === "weak" || s.level === "shaky")
    .sort((a, b) => a[1].rate - b[1].rate);

  const out = new Map<string, Recommendation>();
  for (const [skillId, sc] of weak) {
    const name = skillById(skillId)?.name ?? skillId;
    for (const u of units) {
      if (!u.ready) continue;
      const focus = u.steps.filter((s) => s.skill === skillId).map((s) => s.id);
      if (focus.length === 0) continue;

      const rec: Recommendation = touched.has(u.id)
        ? {
            unitId: u.id,
            kind: "review",
            skill: skillId,
            reason: `「${name}」で${sc.mistakes}回つまずいています。この単元で復習しましょう。`,
            focusSteps: focus.filter((id) => (steps.get(`${u.id}/${id}`)?.level ?? "untried") !== "solid"),
            priority: weakness(sc),
          }
        : {
            unitId: u.id,
            kind: "ahead",
            skill: skillId,
            reason: `他の単元で「${name}」につまずいています。この単元にも同じ手順が出てくるので、先に練習しておくと効果的です。`,
            focusSteps: focus,
            // まだ解いていない単元は、苦手になる前に手を打てるので少し優先
            priority: weakness(sc) * 1.2,
          };
      if (rec.focusSteps.length === 0) continue;
      const prev = out.get(u.id);
      if (!prev || prev.priority < rec.priority) out.set(u.id, rec);
    }
  }
  return [...out.values()].sort((a, b) => b.priority - a.priority);
}

// 苦手の強さ：rate が低いほど、証拠が多いほど大きい
const weakness = (s: Score) => (1 - s.rate) * Math.log2(2 + s.pos + s.neg);

// 診断問題を、重点手順を試す問題から先に並べる
export function orderDiagnostic<Q extends { options: { mistakeStep: string | null }[] }>(qs: Q[], focus: string[]): Q[] {
  if (focus.length === 0) return qs;
  const hits = (q: Q) => q.options.filter((o) => o.mistakeStep && focus.includes(o.mistakeStep)).length;
  return qs
    .map((q, i) => ({ q, i, h: hits(q) }))
    .sort((a, b) => b.h - a.h || a.i - b.i)
    .map((x) => x.q);
}
