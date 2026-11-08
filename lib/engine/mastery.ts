// 得意・苦手の度合いを、出来事の記録から計算する（AIは使わない）。
// 新しい記録ほど重く、古い記録は半減期で軽くなる。

import { UNITS } from "@/lib/catalog";
import type { LearnEvent, Unit } from "@/lib/types";

export const HALF_LIFE_DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;

// 1件の記録がどれだけ「できた / できない」の証拠になるか
const WEIGHT = {
  wrong: 1, // 診断・演習・撮影で、その手順を間違えた
  right: 0.5, // 正解した問題で試された手順（当て推量もあるので軽め）
  said: 1, // 対話で自分の言葉で説明できた
  vague: 0.5, // 対話であいまいだった（できない側に数える）
  missing: 1, // 対話で説明から抜けていた
} as const;

export type Level = "untried" | "weak" | "shaky" | "solid";
export const LEVEL_LABEL: Record<Level, string> = { untried: "まだ", weak: "苦手", shaky: "あやしい", solid: "得意" };

export type Score = {
  pos: number;
  neg: number;
  // 0〜1。証拠が少ないうちは 0.5 に寄せる（2回分の「どちらでもない」を足す）
  rate: number;
  level: Level;
  mistakes: number; // 減衰させない生の間違い回数（表示用）
  lastAt: number | null;
};

const decay = (at: number, now: number) => Math.pow(0.5, Math.max(0, now - at) / (HALF_LIFE_DAYS * DAY));

function level(pos: number, neg: number): Level {
  if (pos + neg < 0.5) return "untried";
  const rate = (pos + 1) / (pos + neg + 2);
  if (rate < 0.45) return "weak";
  if (rate < 0.7) return "shaky";
  return "solid";
}

const empty = (): Score => ({ pos: 0, neg: 0, rate: 0.5, level: "untried", mistakes: 0, lastAt: null });

function finish(s: Score): Score {
  return { ...s, rate: (s.pos + 1) / (s.pos + s.neg + 2), level: level(s.pos, s.neg) };
}

type Key = string; // `${unitId}/${stepId}`

// 手順ごとの点数
export function scoreSteps(events: LearnEvent[], now = Date.now(), units: Unit[] = UNITS): Map<Key, Score> {
  const map = new Map<Key, Score>();
  const add = (unitId: string, stepId: string, pos: number, neg: number, at: number, mistake: boolean) => {
    const key = `${unitId}/${stepId}`;
    const cur = map.get(key) ?? empty();
    const w = decay(at, now);
    cur.pos += pos * w;
    cur.neg += neg * w;
    if (mistake) cur.mistakes++;
    cur.lastAt = Math.max(cur.lastAt ?? 0, at);
    map.set(key, cur);
  };
  const known = new Set(units.flatMap((u) => u.steps.map((s) => `${u.id}/${s.id}`)));

  for (const e of events) {
    if (e.kind === "answer") {
      if (e.stepId) {
        if (known.has(`${e.unitId}/${e.stepId}`)) add(e.unitId, e.stepId, 0, WEIGHT.wrong, e.at, true);
      } else {
        for (const s of e.tested) if (known.has(`${e.unitId}/${s}`)) add(e.unitId, s, WEIGHT.right, 0, e.at, false);
      }
    } else if (e.kind === "explain" && known.has(`${e.unitId}/${e.stepId}`)) {
      if (e.status === "said") add(e.unitId, e.stepId, WEIGHT.said, 0, e.at, false);
      else add(e.unitId, e.stepId, 0, WEIGHT[e.status], e.at, true);
    }
  }
  for (const [k, v] of map) map.set(k, finish(v));
  return map;
}

// スキルごとの点数（同じスキルを持つ手順を、単元をまたいで合計する）
export function scoreSkills(events: LearnEvent[], now = Date.now(), units: Unit[] = UNITS): Map<string, Score> {
  const steps = scoreSteps(events, now, units);
  const map = new Map<string, Score>();
  for (const u of units) {
    for (const s of u.steps) {
      const sc = steps.get(`${u.id}/${s.id}`);
      if (!sc) continue;
      const cur = map.get(s.skill) ?? empty();
      cur.pos += sc.pos;
      cur.neg += sc.neg;
      cur.mistakes += sc.mistakes;
      cur.lastAt = Math.max(cur.lastAt ?? 0, sc.lastAt ?? 0) || null;
      map.set(s.skill, cur);
    }
  }
  for (const [k, v] of map) map.set(k, finish(v));
  return map;
}

// 単元ごとの到達度（手順の rate の平均）。一度も触っていなければ null
export function unitProgress(events: LearnEvent[], unit: Unit, now = Date.now()): number | null {
  if (!events.some((e) => e.unitId === unit.id)) return null;
  const steps = scoreSteps(events, now, [unit]);
  const rates = unit.steps.map((s) => steps.get(`${unit.id}/${s.id}`)?.rate ?? 0.5);
  return rates.reduce((a, b) => a + b, 0) / rates.length;
}
