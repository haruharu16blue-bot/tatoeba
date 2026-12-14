import "server-only";

// 撮影：答案の写真から、問題文と採点記号を読み取る。
// - チェックマークの意味は req.checkMeans に従う。AIに推測させない（正誤はプログラムで決める）
// - 手書きの途中式は対象外。印刷された問題と採点記号だけ
// - 名前は読まない・保存しない。画像はこの関数の中だけで使い、どこにも保存しない

import { z } from "zod";
import { UNITS } from "@/lib/catalog";
import { runAI } from "@/lib/ai";
import type { Route } from "@/lib/ai/types";
import type { ScanRequest, ScanResponse } from "@/lib/contracts";

const Schema = z.object({
  items: z.array(
    z.object({
      problem: z.string(),
      mark: z.enum(["circle", "cross", "check", "none"]),
      unitId: z.string().nullable(),
      stepId: z.string().nullable(),
    }),
  ),
});

const MAX_ITEMS = 30;

// 名前や番号らしきものが混ざっていたら消す（AIへの指示に加えた二重の守り）
export function scrubPersonal(text: string): string {
  return text
    .replace(/(氏名|名前|なまえ|Name)\s*[:：]?\s*\S+/gi, "$1：＿＿")
    .replace(/(出席番号|学籍番号|番号|No\.?)\s*[:：]?\s*\d+/gi, "$1：＿＿")
    .slice(0, 300);
}

// ○×✓ と「✓の意味」から正誤を決める
export function isCorrect(mark: ScanResponse["items"][number]["mark"], checkMeans: ScanRequest["checkMeans"]): boolean {
  if (mark === "cross") return false;
  if (mark === "check") return checkMeans === "correct";
  return true;
}

// モック（キーなし）のときの見本の読み取り結果
function mockScan(): z.infer<typeof Schema> {
  return {
    items: [
      { problem: "問1　x² − 4x + 1 = 0 を解け。", mark: "circle", unitId: "math-quadratic", stepId: null },
      { problem: "問2　3x² = 5x + 2 を解け。", mark: "cross", unitId: "math-quadratic", stepId: "s1" },
      { problem: "問3　2x − 3 = 5x + 9 を解け。", mark: "check", unitId: "math-linear-equation", stepId: "e2" },
    ],
  };
}

export async function runScan(req: ScanRequest, ctx: { userId: string }): Promise<ScanResponse> {
  return runScanWith(req, ctx);
}

// モデルを選べる版。精度の測定スクリプト（scripts/eval-scan.ts）からも呼ぶ
export async function runScanWith(req: ScanRequest, ctx: { userId: string; route?: Route }): Promise<ScanResponse> {
  const ready = UNITS.filter((u) => u.ready);
  const catalog = ready
    .map((u) => `${u.id}「${u.title}」\n${u.steps.map((s) => `  - ${s.id}: ${s.text}`).join("\n")}`)
    .join("\n");

  const out = await runAI({
    fn: "scan",
    userId: ctx.userId,
    route: ctx.route,
    mock: mockScan,
    system:
      "あなたは答案の写真を読み取る係です。印刷された問題文と、先生が付けた採点記号（○=circle、×=cross、✓=check、なし=none）だけを読みます。" +
      "氏名・学籍番号など個人を特定できる情報は絶対に出力しません。手書きの途中式は読みません。" +
      "各問題が単元一覧のどれに当たるかを unitId に入れ、当たらなければ null。" +
      "×や✓の問題は、その問題で間違えやすい手順を stepId に1つ推測して入れます（分からなければ null）。○の問題は stepId を null にします。",
    user: `単元一覧：\n${catalog}\n\n写真に写っている問題を、上から順に返してください。`,
    image: { base64: req.imageBase64, mediaType: req.mediaType },
    schema: Schema,
  });

  return {
    items: out.items.slice(0, MAX_ITEMS).map((it) => {
      const correct = isCorrect(it.mark, req.checkMeans);
      const unit = ready.find((u) => u.id === it.unitId);
      const stepId = !correct && unit?.steps.some((s) => s.id === it.stepId) ? it.stepId : null;
      return { problem: scrubPersonal(it.problem), mark: it.mark, correct, unitId: unit?.id ?? null, stepId };
    }),
  };
}
