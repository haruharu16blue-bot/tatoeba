// 写真の読み取りの精度を、正解（data/eval/scan.json）と比べて測る。
//   npm run eval:scan                                 … .env の AI_SCAN の設定で測る（料金がかかる。1枚 約1〜2円）
//   npm run eval:scan -- --model anthropic:claude-sonnet-5-5 --model anthropic:claude-haiku-5-5
//                                                     … モデルを並べて比べる
//   npm run eval:scan -- --model mock                 … 仕組みの確認（キー不要。中身は見本なので点は低い）
// 試しの答案は scripts/eval-scan-sheets/make.py で作る。結果は data/eval/results/ に保存する。

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseRoute, routeFor } from "@/lib/ai/config";
import type { Route } from "@/lib/ai/types";
import { scoreCase, summarize, type ScanCaseResult, type ScanTruth } from "@/lib/evalScan";

type Case = { id: string; image: string; photo: string; checkMeans: "correct" | "wrong"; personal: string[]; items: ScanTruth[] };

const argValues = (flag: string) => process.argv.flatMap((a, i) => (a === flag && process.argv[i + 1] ? [process.argv[i + 1]] : []));

async function runOne(cases: Case[], route: Route) {
  const { runScanWith } = await import("@/lib/server/scan");
  const results: ScanCaseResult[] = [];
  const details: unknown[] = [];
  for (const c of cases) {
    const imageBase64 = readFileSync(join("data/eval/scan", c.image)).toString("base64");
    const t0 = Date.now();
    const out = await runScanWith({ imageBase64, mediaType: "image/jpeg", checkMeans: c.checkMeans }, { userId: "eval", route });
    const r = scoreCase(c, out.items);
    results.push(r);
    const bad = r.total - r.markOk + r.extra + r.personalLeak.length;
    console.log(
      `  ${bad === 0 ? "○" : "×"} ${c.id.padEnd(16)}（${c.photo}）問題 ${r.found}/${r.total}  印 ${r.markOk}/${r.found}  単元 ${r.unitOk}/${r.found}  ${((Date.now() - t0) / 1000).toFixed(1)}秒` +
        (r.personalLeak.length ? `  名前もれ：${r.personalLeak.join("・")}` : ""),
    );
    details.push({ id: c.id, read: out.items, score: r });
  }
  return { results, details };
}

async function main() {
  const { cases } = JSON.parse(readFileSync("data/eval/scan.json", "utf8")) as { cases: Case[] };
  const models = argValues("--model").map(parseRoute);
  const routes = models.length > 0 ? models : [routeFor("scan")];

  const all: { name: string; summary: string[]; details: unknown[] }[] = [];
  for (const route of routes) {
    if (!route) throw new Error("モデルの書き方が正しくありません（例：anthropic:claude-sonnet-5-5）");
    const name = `${route.provider}:${route.model}`;
    console.log(`\n■ ${name}（${cases.length}枚・${cases.reduce((a, c) => a + c.items.length, 0)}問）`);
    const { results, details } = await runOne(cases, route);
    const s = summarize(results);
    console.log(s.lines.join("\n"));
    all.push({ name, summary: s.lines, details });
  }

  mkdirSync("data/eval/results", { recursive: true });
  const file = `data/eval/results/scan-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify({ results: all }, null, 2));
  console.log(`\n結果を保存しました：${file}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
