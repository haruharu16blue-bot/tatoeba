// 接続状況。画面が最初に1回呼び、どの機能でAIが使えるかを先に知る（公開URLの門番の内側にある）
import { NextResponse } from "next/server";
import { aiStatus } from "@/lib/ai";
import { offlineFallbackEnabled } from "@/lib/ai/config";
import { catalogProblems, UNITS } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await aiStatus();
  return NextResponse.json({
    functions: status.functions,
    offlineFallback: offlineFallbackEnabled(),
    units: UNITS.filter((u) => u.ready).length,
    problems: catalogProblems(),
  });
}
