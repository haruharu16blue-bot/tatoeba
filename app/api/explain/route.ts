// 解説。中身は lib/server/explain.ts（同じ組み合わせは使い回す）
import { ExplainRequest } from "@/lib/contracts";
import { runExplain } from "@/lib/server/explain";
import { aiRoute } from "@/lib/server/guards";

export const POST = aiRoute({ name: "explain", schema: ExplainRequest, perMinute: 20, handle: runExplain });
