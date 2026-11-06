// 動作状況。画面が最初に1回呼び、AIが使えるかを先に知る（公開URLの門番の内側にある）
import { NextResponse } from "next/server";
import { catalogProblems, UNITS } from "@/lib/catalog";
import { hasKey, MODEL } from "@/lib/claude";

export function GET() {
  return NextResponse.json({
    ai: hasKey(),
    model: hasKey() ? MODEL : null,
    units: UNITS.filter((u) => u.ready).length,
    problems: catalogProblems(),
  });
}
