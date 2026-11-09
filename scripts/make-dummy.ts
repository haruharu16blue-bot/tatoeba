// ローカル確認用のダミー記録を作る（id はすべて "dummy-" で始まる → あとで消せる）
// 使い方: npx tsx <このファイル> <出力先.json>
import { writeFileSync } from "node:fs";
import { UNITS } from "@/lib/catalog";
import { GLOSSARY } from "@/lib/glossary";
import { practiceFor } from "@/lib/practice";
import { pick, seeded } from "@/lib/rng";
import type { LearnEvent, TestInfo, Unit } from "@/lib/types";

const rng = seeded(20261110);
const DAY = 86400000;
const NOW = new Date("2026-11-10T19:00:00+09:00").getTime();
const events: LearnEvent[] = [];
let n = 0;
const id = () => `dummy-${String(++n).padStart(4, "0")}`;
const at = (daysAgo: number) => NOW - daysAgo * DAY - Math.floor(rng() * 8 * 3600000);

const ready = UNITS.filter((u) => u.ready && u.subject === "math");
const units = ready.slice(0, 16);

// 単元ごとの「この生徒の得意さ」：まちがえる確率
type Plan = { unit: Unit; start: number; wrongRate: number; explain: "all" | "some" | "none" };
const plans: Plan[] = units.map((u, i) => ({
  unit: u,
  start: 70 - i * 4,
  wrongRate: [0.1, 0.45, 0.25, 0.6, 0.15, 0.35][i % 6],
  explain: (["all", "some", "none", "some", "all", "none"] as const)[i % 6],
}));

function practiceEvent(p: Plan, daysAgo: number, source: "演習" | "診断") {
  const u = p.unit;
  const pr = practiceFor(u, rng);
  const all = u.steps.map((s) => s.id);
  const wrongOpts = pr?.options.filter((o) => o.mistakeStep && u.steps.some((s) => s.id === o.mistakeStep)) ?? [];
  if (rng() < p.wrongRate && (wrongOpts.length || !pr)) {
    const o = wrongOpts.length ? pick(rng, wrongOpts) : null;
    const stepId = o?.mistakeStep ?? pick(rng, all);
    events.push({
      id: id(),
      at: at(daysAgo),
      kind: "answer",
      unitId: u.id,
      source,
      stepId,
      tested: all,
      ...(pr && o ? { problem: pr.display.slice(0, 300), picked: o.label.slice(0, 300), correct: pr.answer.slice(0, 300) } : {}),
    });
  } else {
    events.push({ id: id(), at: at(daysAgo), kind: "answer", unitId: u.id, source, stepId: null, tested: all });
  }
}

for (const p of plans) {
  const u = p.unit;
  // 診断
  for (let i = 0; i < 4; i++) practiceEvent(p, p.start, "診断");
  // 用語を調べる
  const terms = GLOSSARY.filter((t) => !t.unit || t.unit === u.id);
  for (let i = 0; i < 1 + Math.floor(rng() * 3); i++) {
    events.push({ id: id(), at: at(p.start), kind: "term", unitId: u.id, term: pick(rng, terms).term });
  }
  // 演習（数日に分けて）
  const sessions = 2 + Math.floor(rng() * 4);
  for (let s = 0; s < sessions; s++) {
    const d = Math.max(0, p.start - s * 3 - Math.floor(rng() * 3));
    for (let i = 0; i < 3 + Math.floor(rng() * 5); i++) practiceEvent(p, d, "演習");
  }
  // 説明
  const d = Math.max(0, p.start - sessions * 3);
  u.steps.forEach((st, i) => {
    if (p.explain === "none") return;
    const status = p.explain === "all" ? "said" : i === 0 ? "said" : pick(rng, ["said", "vague", "missing"] as const);
    events.push({ id: id(), at: at(d), kind: "explain", unitId: u.id, stepId: st.id, status });
  });
}

// ここ5日は毎日少しずつ（連続記録が出るように）
for (let d = 0; d < 5; d++) {
  for (let i = 0; i < 3; i++) practiceEvent(pick(rng, plans.slice(0, 8)), d, "演習");
}

// 答案から記録したテスト
const tests: { test: TestInfo; daysAgo: number; count: number }[] = [
  { test: { kind: "期末", name: "1学期期末", date: "2026-07-08", score: 64 }, daysAgo: 124, count: 7 },
  { test: { kind: "模試", name: "進研模試", date: "2026-09-12" }, daysAgo: 58, count: 6 },
  { test: { kind: "中間", name: "2学期中間", date: "2026-10-21", score: 71 }, daysAgo: 19, count: 5 },
  { test: { kind: "小テスト", name: "数学 第5回", date: "2026-10-30", score: 8 }, daysAgo: 10, count: 2 },
  { test: { kind: "小テスト", name: "数学 第6回", date: "2026-11-06" }, daysAgo: 4, count: 3 },
  { test: { kind: "宿題", name: "", date: "2026-11-09" }, daysAgo: 1, count: 2 },
];
for (const t of tests) {
  const pool = plans.slice(0, 10).filter((_, i) => i % 2 === 0 || rng() < 0.5);
  for (let i = 0; i < t.count; i++) {
    const p = pick(rng, pool.slice(0, 3 + (i % 3)));
    const pr = practiceFor(p.unit, rng);
    const step = pick(rng, p.unit.steps);
    events.push({
      id: id(),
      at: at(t.daysAgo),
      kind: "answer",
      unitId: p.unit.id,
      source: "撮影",
      stepId: step.id,
      tested: [step.id],
      ...(pr ? { problem: pr.display.slice(0, 300) } : {}),
      test: t.test,
    });
  }
}

events.sort((a, b) => a.at - b.at);
writeFileSync(process.argv[2], JSON.stringify(events));
console.log(`${events.length}件（単元${units.length}・テスト${tests.length}）`);
