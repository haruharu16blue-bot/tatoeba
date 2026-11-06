import "server-only";

// 利用量を数える小さな保存先。
// UPSTASH_REDIS_REST_URL と UPSTASH_REDIS_REST_TOKEN があれば Upstash（サーバーが何台でも共有できる）、
// 無ければサーバー1台分のメモリ（手元の開発・小さな試し用）。

export interface Kv {
  // key に by を足して、新しい値を返す。ttlSec 秒たったら消える（最初に作られたときだけ設定）
  incr(key: string, by: number, ttlSec: number): Promise<number>;
  get(key: string): Promise<number>;
}

export function memoryKv(now: () => number = Date.now): Kv {
  const map = new Map<string, { v: number; until: number }>();
  const live = (key: string) => {
    const hit = map.get(key);
    if (hit && hit.until <= now()) {
      map.delete(key);
      return undefined;
    }
    return hit;
  };
  return {
    async incr(key, by, ttlSec) {
      const cur = live(key) ?? { v: 0, until: now() + ttlSec * 1000 };
      cur.v += by;
      map.set(key, cur);
      return cur.v;
    },
    async get(key) {
      return live(key)?.v ?? 0;
    },
  };
}

function upstashKv(url: string, token: string): Kv {
  const call = async (commands: (string | number)[][]) => {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`利用量の保存先（Upstash）に接続できません（${res.status}）`);
    return (await res.json()) as { result: unknown; error?: string }[];
  };
  return {
    async incr(key, by, ttlSec) {
      const [r] = await call([
        ["INCRBYFLOAT", key, by],
        ["EXPIRE", key, ttlSec, "NX"],
      ]);
      return Number(r.result);
    },
    async get(key) {
      const [r] = await call([["GET", key]]);
      return r.result == null ? 0 : Number(r.result);
    },
  };
}

let shared: Kv | null = null;

export function kv(): Kv {
  if (shared) return shared;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  shared = url && token ? upstashKv(url, token) : memoryKv();
  return shared;
}

export const kvKind = () => (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN ? "upstash" : "memory");
