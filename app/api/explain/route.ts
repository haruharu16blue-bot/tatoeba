// 解説。中身は lib/server/explain.ts（確認済みの解説 → AI → 簡易版 の順）
import { ExplainRequest } from "@/lib/contracts";
import { runExplain } from "@/lib/server/explain";
import { aiRoute } from "@/lib/server/guards";

export const POST = aiRoute({ name: "explain", fn: "explain", schema: ExplainRequest, perMinute: 20, requireAi: false, handle: runExplain });
