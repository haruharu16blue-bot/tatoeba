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
  // その力でいちばん多くまちがえた「単元の手順」（理由の文で、抽象的な力の名前の代わりに使う）
  const source = (skillId: string) => {
    let best: { unit: Unit; text: string; mistakes: number } | null = null;
    for (const u of units) {
      for (const st of u.steps) {
        if (st.skill !== skillId) continue;
        const m = steps.get(`${u.id}/${st.id}`)?.mistakes ?? 0;
        if (m > 0 && (!best || m > best.mistakes)) best = { unit: u, text: st.text, mistakes: m };
      }
    }
    return best;
  };

  for (const [skillId, sc] of weak) {
    const name = skillById(skillId)?.name ?? skillId;
    const src = source(skillId);
    for (const u of units) {
      if (!u.ready) continue;
      const focus = u.steps.filter((s) => s.skill === skillId).map((s) => s.id);
      if (focus.length === 0) continue;

      const rec: Recommendation = touched.has(u.id)
        ? {
            unitId: u.id,
            kind: "review",
            skill: skillId,
            reason: (() => {
              const here = focus.map((id) => ({ id, m: steps.get(`${u.id}/${id}`)?.mistakes ?? 0 })).sort((a, b) => b.m - a.m)[0];
              const st = u.steps.find((x) => x.id === here.id)!;
              return here.m > 0 ? `「${st.text}」で${here.m}回まちがえています。` : `ほかの単元で${name}をまちがえています。この単元の「${st.text}」も同じ力です。`;
            })(),
            focusSteps: focus.filter((id) => (steps.get(`${u.id}/${id}`)?.level ?? "untried") !== "solid"),
            priority: weakness(sc),
          }
        : {
            unitId: u.id,
            kind: "ahead",
            skill: skillId,
            reason: src
              ? `${src.unit.title}でまちがえた「${src.text}」と同じ力を使う、まだやっていない単元です。`
              : `${name}を使う、まだやっていない単元です。`,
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
