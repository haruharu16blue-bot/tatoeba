import "server-only";

// API の入口でかける共通の処理：回数制限・入力検査・キャッシュ・記録。
// どれもサーバーの1台ぶんのメモリで持つ仮の実装。台数が増えたら Redis などに移す。

import { NextResponse } from "next/server";
import type { z } from "zod";
import { errorMessage, isAvailable } from "@/lib/ai";
import type { AiFunction } from "@/lib/ai/types";
import { LimitError } from "@/lib/ai/types";

// --- 回数制限（固定窓。IPごと・APIごと） ---
const hits = new Map<string, { start: number; count: number }>();

export function rateLimit(key: string, limit: number, windowMs = 60_000): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || now - cur.start >= windowMs) {
    hits.set(key, { start: now, count: 1 });
    if (hits.size > 10_000) for (const [k, v] of hits) if (now - v.start >= windowMs) hits.delete(k);
    return { ok: true, retryAfter: 0 };
  }
  cur.count++;
  return { ok: cur.count <= limit, retryAfter: Math.ceil((cur.start + windowMs - now) / 1000) };
}

// --- 結果の使い回し（同じ解説を何度もAIに書かせない） ---
export function createCache<V>(max: number, ttlMs: number) {
  const map = new Map<string, { v: V; at: number }>();
  return {
    get(key: string): V | undefined {
      const hit = map.get(key);
      if (!hit) return undefined;
      if (Date.now() - hit.at > ttlMs) {
        map.delete(key);
        return undefined;
      }
      // 使われたものを後ろへ（古いものから捨てるため）
      map.delete(key);
      map.set(key, hit);
      return hit.v;
    },
    set(key: string, v: V) {
      map.delete(key);
      map.set(key, { v, at: Date.now() });
      while (map.size > max) map.delete(map.keys().next().value!);
    },
  };
}

// --- 記録（Vercel のログに1行JSONで出す。画像や生徒の文章は出さない） ---
export function log(event: string, data: Record<string, unknown>) {
  console.log(JSON.stringify({ event, at: new Date().toISOString(), ...data }));
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const clientIp = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";

// 1人ずつの区別。proxy.ts が端末ごとに付ける番号（名前などの個人情報ではない）。無ければ IP で代用
export const USER_COOKIE = "tatoeba_uid";
const userIdOf = (req: Request) => {
  const m = req.headers.get("cookie")?.match(/(?:^|;\s*)tatoeba_uid=([^;]+)/);
  return m ? m[1] : `ip:${clientIp(req)}`;
};

export type RouteContext = { userId: string };

// API の型どおりの入口。
// requireAi（初期値 true）：その機能の AI が使えなければ 501（画面は簡易版に切り替える）
export function aiRoute<S extends z.ZodType, R>(opts: {
  name: string;
  fn: AiFunction;
  schema: S;
  perMinute: number;
  requireAi?: boolean;
  handle: (body: z.infer<S>, ctx: RouteContext) => Promise<R>;
}) {
  return async (req: Request) => {
    if ((opts.requireAi ?? true) && !isAvailable(opts.fn)) return NextResponse.json({ notImplemented: true }, { status: 501 });

    const limit = rateLimit(`${opts.name}:${clientIp(req)}`, opts.perMinute);
    if (!limit.ok) {
      return NextResponse.json(
        { error: "短い時間に使いすぎです。少し待ってからもう一度" },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
      );
    }

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return NextResponse.json({ error: "送られたデータを読めませんでした" }, { status: 400 });
    }
    const parsed = opts.schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "送られたデータの形が正しくありません" }, { status: 400 });
    }

    const started = Date.now();
    try {
      const res = await opts.handle(parsed.data, { userId: userIdOf(req) });
      log("api", { name: opts.name, ok: true, ms: Date.now() - started });
      return NextResponse.json(res);
    } catch (e) {
      if (e instanceof HttpError && e.status === 501) return NextResponse.json({ notImplemented: true }, { status: 501 });
      const status = e instanceof HttpError ? e.status : e instanceof LimitError ? 429 : 502;
      const message = e instanceof HttpError || e instanceof LimitError ? e.message : errorMessage(e);
      log("api", { name: opts.name, ok: false, status, ms: Date.now() - started, error: message });
      return NextResponse.json({ error: message }, { status });
    }
  };
}
