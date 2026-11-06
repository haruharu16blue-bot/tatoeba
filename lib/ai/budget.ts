import "server-only";

// 料金の上限。
// - アプリ全体：1日に使ってよい金額（DAILY_BUDGET_USD、初期値 $2 ≒ 300円）
// - 1人あたり：1日に AI を呼べる回数（PER_USER_DAILY_CALLS、初期値 60回）
// 日付は日本時間で切り替える。どちらも各社の管理画面の上限設定と合わせて使う（二重の守り）

import type { Kv } from "./kv";
import { LimitError } from "./types";

const DAY = 60 * 60 * 26; // 日付が変わるまで残れば十分（少し長めに）

export const limits = (env: Record<string, string | undefined> = process.env) => ({
  dailyBudgetUsd: Number(env.DAILY_BUDGET_USD ?? 2),
  perUserDailyCalls: Number(env.PER_USER_DAILY_CALLS ?? 60),
});

export const today = (now = Date.now()) => new Date(now).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });

const spentKey = (day: string) => `spent:${day}`;
const callsKey = (day: string, userId: string) => `calls:${day}:${userId}`;

export function createBudget(store: Kv, env: Record<string, string | undefined> = process.env, now = Date.now) {
  return {
    // AI を呼ぶ前に確かめる。超えていたら LimitError
    async check(userId: string) {
      const { dailyBudgetUsd, perUserDailyCalls } = limits(env);
      const day = today(now());
      if ((await store.get(spentKey(day))) >= dailyBudgetUsd) {
        throw new LimitError("今日のAIの利用上限に達しました。明日また使えます。");
      }
      if ((await store.get(callsKey(day, userId))) >= perUserDailyCalls) {
        throw new LimitError("今日あなたが使える回数の上限に達しました。明日また使えます。");
      }
    },
    // AI を呼んだあとに記録する
    async record(userId: string, costUsd: number) {
      const day = today(now());
      await store.incr(spentKey(day), costUsd, DAY);
      await store.incr(callsKey(day, userId), 1, DAY);
    },
    async spentToday() {
      return store.get(spentKey(today(now())));
    },
  };
}
