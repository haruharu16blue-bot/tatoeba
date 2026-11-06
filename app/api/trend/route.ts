// 傾向の文章。中身は lib/server/trend.ts（数字はプログラムが数えたものだけ）
import { TrendRequest } from "@/lib/contracts";
import { aiRoute } from "@/lib/server/guards";
import { runTrend } from "@/lib/server/trend";

export const POST = aiRoute({ name: "trend", schema: TrendRequest, perMinute: 20, handle: runTrend });
