"use client";

// カードで式を組み立てて答える（式の展開の試作）。
// 下のカードをタップすると、上の欄に順に並ぶ。並んだカードをタップするとそこだけ消える。
// 累乗は「^」のあとに数字（x ^ 2 → x²）。² だけのカードにしないのは、x³ などにもそのまま使えるようにするため。
// 答えると、項ごとに「合っている・符号だけちがう・数がちがう・無い・まとめていない」を色で見せる。

import { Delete } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { type Diagnosis, type ExpandProblem, diagnoseExpand, monoName, termHint, termText, type TermKind } from "@/lib/expr";
import { cn } from "@/lib/utils";
import { shake } from "./fx";
import { Button } from "./ui";

const KEYS: { label: string; kind: "num" | "var" | "op" }[] = [
  ..."1234567890".split("").map((d) => ({ label: d, kind: "num" as const })),
  { label: "x", kind: "var" },
  { label: "y", kind: "var" },
  { label: "^", kind: "var" },
  { label: "+", kind: "op" },
  { label: "−", kind: "op" },
];

const isOp = (c: string) => c === "+" || c === "−";

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
// ^ のあとの数字を、右上の小さい数字（指数）にする
const toSup = (s: string) => s.replace(/\^(\d+)/g, (_, d: string) => [...d].map((c) => SUP[Number(c)]).join(""));

// 項の中で、^ と、そのあとに続く数字（指数）を見分ける
function exponentFlags(cards: string[], g: number[]): boolean[] {
  let inExp = false;
  return g.map((i) => {
    const c = cards[i];
    if (c === "^") {
      inExp = true;
      return true;
    }
    if (/\d/.test(c)) return inExp;
    inExp = false;
    return false;
  });
}

// カードの番号を、符号1枚ずつ／符号のあいだの項ごとにまとめる
function groups(cards: string[]): number[][] {
  const out: number[][] = [];
  cards.forEach((c, i) => {
    const last = out.at(-1);
    if (!last || isOp(c) || isOp(cards[last[0]])) out.push([i]);
    else last.push(i);
  });
  return out;
}

const KIND_STYLE: Record<TermKind, string> = {
  ok: "border-good/40 bg-good/10 text-good",
  sign: "border-bad/40 bg-bad/10 text-bad",
  number: "border-bad/40 bg-bad/10 text-bad",
  missing: "border-dashed border-bad/50 text-bad",
  extra: "border-bad/40 bg-bad/10 text-bad line-through",
  unmerged: "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400",
};
const KIND_LABEL: Record<TermKind, string> = {
  ok: "OK",
  sign: "符号",
  number: "数字",
  missing: "ぬけ",
  extra: "よぶん",
  unmerged: "まとめ",
};

export function CardBuilder(props: {
  problem: ExpandProblem;
  onAnswer: (built: string, d: Diagnosis) => void;
  result: { built: string; d: Diagnosis } | null;
}) {
  const { problem, onAnswer, result } = props;
  const [cards, setCards] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const done = result !== null;

  const add = (c: string) => {
    if (done) return;
    setError(null);
    setCards((xs) => [...xs, c]);
  };
  const submit = () => {
    const built = cards.join("");
    const d = diagnoseExpand(problem, built);
    if (!d) {
      setError(
        /\^(?!\d)/.test(built)
          ? "^ のあとに、何乗かの数字を入れよう（x ^ 2 で x²）。"
          : /\d\^/.test(built)
            ? "^ は文字のあとに付けよう（x ^ 2 で x²）。"
            : "式の形になっていません。符号のあとに数や文字が来ているか見てみよう。",
      );
      return;
    }
    // 記録・表示用に「x² − 2x − 15」の形に整える
    onAnswer(toSup(built).replace(/([+−])/g, " $1 ").trim().replace(/^([+−]) /, "$1"), d);
  };

  return (
    <div className="space-y-4">
      {/* 組み立てた式 */}
      <motion.div
        animate={result && !result.d.correct && !reduce ? shake : undefined}
        className={cn(
          "flex min-h-16 flex-wrap items-center gap-1 rounded-2xl border-2 bg-card px-3 py-3",
          !done && "border-primary/30",
          done && result.d.correct && "border-good bg-good/5",
          done && !result.d.correct && "border-bad/50",
        )}
        aria-label="組み立てた式"
      >
        {cards.length === 0 && <span className="px-1 text-sm text-muted-foreground">下のカードをタップして式を作ろう</span>}
        {/* 符号で区切って、項（16x² など）ごとに1つのかたまりに見せる。カードは1枚ずつタップで消せる */}
        {groups(cards).map((g) => (
          <span
            key={g[0]}
            className={cn("flex items-center", isOp(cards[g[0]]) ? "px-1" : "rounded-lg bg-accent px-1")}
          >
            {g.map((i, k) => {
              const exp = exponentFlags(cards, g)[k];
              const caret = cards[i] === "^";
              // ^ のあとに数字が来たら ^ は見せない（x² の形で見せる）。数字を消すと、また入れる場所が出る
              if (caret && /\d/.test(cards[g[k + 1]] ?? "")) return null;
              return (
              <motion.button
                key={`${i}-${cards[i]}`}
                type="button"
                initial={reduce ? false : { scale: 0.5, opacity: 0, y: 12 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 600, damping: 24 }}
                disabled={done}
                onClick={() => setCards((xs) => xs.filter((_, j) => j !== i))}
                aria-label={caret ? "累乗（^）を消す" : `${cards[i]} を消す`}
                className={cn(
                  "grid h-10 place-items-center rounded-md text-lg font-semibold",
                  isOp(cards[i]) ? "min-w-7 px-1.5 text-primary" : "px-px text-foreground",
                  // 指数は右上に小さく
                  exp && "-ml-px self-start h-6 pt-0.5 text-sm",
                  // 数字を待っている ^ は、右上に点線の小さな枠で見せる
                  caret && "mt-1 ml-0.5 h-4 w-3 self-start rounded-sm border border-dashed border-primary/60 p-0",
                  !done && "hover:bg-bad/10 hover:text-bad",
                )}
              >
                {caret ? null : cards[i]}
              </motion.button>
              );
            })}
          </span>
        ))}
      </motion.div>

      {error && <p className="text-sm text-bad">{error}</p>}

      {!done ? (
        <>
          <div className="grid grid-cols-5 gap-2">
            {KEYS.map((k) => (
              <motion.button
                key={k.label}
                type="button"
                whileTap={reduce ? undefined : { scale: 0.9, y: 2 }}
                onClick={() => add(k.label)}
                className={cn(
                  "h-12 rounded-xl border text-lg font-semibold shadow-[0_2px_0_var(--border)] transition-colors",
                  k.kind === "num" && "border-border bg-card hover:bg-muted",
                  k.kind === "var" && "border-primary/30 bg-accent text-primary hover:bg-accent/70",
                  k.kind === "op" && "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15",
                )}
              >
                {k.label}
              </motion.button>
            ))}
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Button tone="plain" className="px-4" onClick={() => setCards((xs) => xs.slice(0, -1))} disabled={cards.length === 0} aria-label="1つ消す">
              <Delete className="size-5" />
            </Button>
            <Button onClick={submit} disabled={cards.length === 0}>
              答える
            </Button>
          </div>
        </>
      ) : (
        !result.d.correct && <TermReport d={result.d} />
      )}
    </div>
  );
}

// 項ごとの見分けの結果
function TermReport({ d }: { d: Diagnosis }) {
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-semibold text-muted-foreground">項ごとに見ると</p>
      <ul className="flex flex-wrap gap-2">
        {d.terms.map((t) => (
          <li key={t.key} className={cn("flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm", KIND_STYLE[t.kind])}>
            <span className="font-semibold">
              {t.kind === "missing" || t.kind === "unmerged" ? monoName(t.key) : termText({ key: t.key, coef: t.got })}
            </span>
            <span className="text-[11px] opacity-80">{KIND_LABEL[t.kind]}</span>
          </li>
        ))}
      </ul>
      <ul className="space-y-1.5 text-sm leading-relaxed">
        {d.terms
          .filter((t) => t.kind !== "ok")
          .map((t) => (
            <li key={t.key}>・{termHint(t)}</li>
          ))}
      </ul>
    </div>
  );
}
