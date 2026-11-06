// 表計算ソフト（Excel・Googleスプレッドシート）で書き出した CSV を読む。
// "…" で囲んだ中のカンマ・改行・"" （" そのもの）に対応。先頭の BOM（Excel が付ける印）は外す。

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += c;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  // 空行は捨てる
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

// 1行目を見出しにして、行ごとの { 見出し: 値 } にする
export function csvRecords(text: string): { line: number; values: Record<string, string> }[] {
  const rows = parseCsv(text);
  if (rows.length === 0) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r, i) => ({
    line: i + 2,
    values: Object.fromEntries(head.map((h, j) => [h, (r[j] ?? "").trim()])),
  }));
}
