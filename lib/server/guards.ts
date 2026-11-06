import "server-only";

// API の入口でかける共通の処理：回数制限・入力検査・キャッシュ・記録。
// どれもサーバーの1台ぶんのメモリで持つ仮の実装。台数が増えたら Redis などに移す。

import { NextResponse } from "next/server";
import type { z } from "zod";
import { errorMessage, hasKey } from "@/lib/claude";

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

// API の型どおりの入口。AIキーが無ければ 501（画面はオフライン版に切り替える）
export function aiRoute<S extends z.ZodType, R>(opts: {
  name: string;
  schema: S;
  perMinute: number;
  handle: (body: z.infer<S>) => Promise<R>;
}) {
  return async (req: Request) => {
    if (!hasKey()) return NextResponse.json({ notImplemented: true }, { status: 501 });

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
      const res = await opts.handle(parsed.data);
      log("api", { name: opts.name, ok: true, ms: Date.now() - started });
      return NextResponse.json(res);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 502;
      log("api", { name: opts.name, ok: false, status, ms: Date.now() - started, error: errorMessage(e) });
      return NextResponse.json({ error: e instanceof HttpError ? e.message : errorMessage(e) }, { status });
    }
  };
}
