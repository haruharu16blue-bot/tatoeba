"use client";

// カードで答えを組み立てる（どの単元の演習でも使う）。
// 下のカードをタップすると、上の欄のカーソルの位置に入る。← → でカーソルを動かせる。並んだカードをタップするとそこだけ消える。
// パソコンのキーボードでも打てる（数字・文字・記号、← →、Backspace、Enter で答える）。カードに無い記号は入らない。
// 累乗は「^」のあとに数字（x ^ 2 → x²）。数字が入ると ^ は見せず、右上に小さく出す。
// どのカードを出すか・答えをどう見分けるかは、呼ぶ側が決める（lib/answerCards.ts・式の展開は lib/expr.ts）。

import { ChevronLeft, ChevronRight, Delete } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import { exponentRange, SEPARATORS, showTokens } from "@/lib/answerCards";
import { type Diagnosis, monoName, termHint, termText, type TermKind } from "@/lib/expr";
import { cn } from "@/lib/utils";
import { shake } from "./fx";
import { Button } from "./ui";

const DIGITS = "1234567890".split("");
const isSep = (c: string) => SEPARATORS.has(c);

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

// カードの番号を、区切り（+ − = , など）1枚ずつ／区切りのあいだのかたまりごとにまとめる
function groups(cards: string[]): number[][] {
  const out: number[][] = [];
  cards.forEach((c, i) => {
    const last = out.at(-1);
    if (!last || isSep(c) || isSep(cards[last[0]])) out.push([i]);
    else last.push(i);
  });
  return out;
}

// カーソル（点滅する縦線）
const Cursor = () => <span aria-hidden className="mx-px inline-block h-7 w-0.5 shrink-0 animate-pulse rounded-full bg-primary" />;

export function CardBuilder(props: {
  keys: string[]; // 数字以外のカード
  prefix?: string[]; // 欄の前に固定で出す（x = など）
  suffix?: string; // 欄の後に固定で出す（通り など）
  // 答える。まだ答えにできない形なら、直し方の一言を返す
  onSubmit: (cards: string[]) => string | null;
  status: "input" | "right" | "wrong";
  report?: ReactNode; // 答えたあとの見分けの結果
  // 答えたときに組んだカード。解き方を見直して戻ってきたとき（この部品が作り直されたとき）も、答えを出し続ける
  answered?: string[];
}) {
  const { keys, prefix = [], suffix = "", onSubmit, status, report } = props;
  const [draft, setCards] = useState<string[]>([]);
  // カーソルの位置（draft の何枚目の前か。draft.length なら最後）
  const [pos, setPos] = useState(0);
  const cards = status !== "input" && props.answered ? props.answered : draft;
  const [error, setError] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const done = status !== "input";

  const add = (c: string) => {
    if (done) return;
    setError(null);
    setCards([...draft.slice(0, pos), c, ...draft.slice(pos)]);
    setPos(pos + 1);
  };
  // ^ と指数のあいだは見た目が同じ場所なので、止まらずに飛ばす
  const hiddenStop = (p: number) => draft[p - 1] === "^" && /\d/.test(draft[p] ?? "");
  const moveLeft = () => {
    if (pos === 0) return;
    setPos(hiddenStop(pos - 1) ? pos - 2 : pos - 1);
  };
  const moveRight = () => {
    if (pos === draft.length) return;
    setPos(hiddenStop(pos + 1) ? pos + 2 : pos + 1);
  };
  // i 枚目を消す。累乗の数字なら、見えない ^ ごと累乗全体を1回で消す
  const removeAt = (i: number) => {
    const [start, end] = exponentRange(draft, i) ?? [i, i + 1];
    setError(null);
    setCards([...draft.slice(0, start), ...draft.slice(end)]);
    setPos(pos >= end ? pos - (end - start) : Math.min(pos, start));
  };
  // カーソルの左の1枚を消す
  const backspace = () => {
    if (pos > 0) removeAt(pos - 1);
  };
  const submit = () => {
    const last = cards.at(-1);
    if (last === "^") return setError("^ のあとに、何乗かの数字を入れよう（x ^ 2 で x²）。");
    setError(onSubmit(cards));
  };
  const opKey = (k: string) => isSep(k);

  // ── キーボード：押されたキーを、この問題のカードに直す（無ければ null）
  const usable = new Set([...DIGITS, ...keys]);
  const toCard = (key: string): string | null => {
    const alias: Record<string, string> = { "-": "−", "*": "×", "_": "−" };
    for (const k of [key, alias[key], key.toLowerCase(), key.toUpperCase()]) if (k && usable.has(k)) return k;
    return null;
  };
  const handleKey = (e: KeyboardEvent) => {
    if (done || e.ctrlKey || e.metaKey || e.altKey) return;
    // 入力欄（質問AIなど）に打っているときは横取りしない
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    let handled = true;
    if (e.key === "Backspace") backspace();
    else if (e.key === "ArrowLeft") moveLeft();
    else if (e.key === "ArrowRight") moveRight();
    else if (e.key === "Enter") {
      if (cards.length) submit();
    } else {
      const c = e.key.length === 1 ? toCard(e.key) : null;
      if (c) add(c);
      else handled = false;
    }
    if (handled) e.preventDefault();
  };
  // 描画のたびに付けかえて、いつも最新のカードとカーソルで動かす
  useEffect(() => {
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  return (
    <div className="space-y-4">
      {/* 組み立てた答え */}
      <motion.div
        animate={status === "wrong" && !reduce ? shake : undefined}
        className={cn(
          "flex min-h-16 flex-wrap items-center gap-1 rounded-2xl border-2 bg-card px-3 py-3",
          status === "input" && "border-primary/30",
          status === "right" && "border-good bg-good/5",
          status === "wrong" && "border-bad/50",
        )}
        aria-label="組み立てた答え"
      >
        {prefix.length > 0 && <span className="px-1 text-lg font-semibold text-muted-foreground">{showTokens(prefix)}</span>}
        {cards.length === 0 && <span className="px-1 text-sm text-muted-foreground">下のカードをタップして答えを作ろう</span>}
        {/* 区切りで分けて、かたまり（16x² など）ごとに見せる。カードは1枚ずつタップで消せる */}
        {groups(cards).map((g) => (
          <span key={g[0]} className={cn("flex items-center", isSep(cards[g[0]]) ? "px-1" : "rounded-lg bg-accent px-1")}>
            {g.map((i, k) => {
              const exp = exponentFlags(cards, g)[k];
              const caret = cards[i] === "^";
              // ^ のあとに数字が来たら ^ は見せない（x² の形）。数字を消すと、また入れる場所が出る
              if (caret && /\d/.test(cards[g[k + 1]] ?? "")) return !done && pos === i ? <Cursor key={`cur-${i}`} /> : null;
              // 数字以外が続く ^（5^(n−1) など）は、そのまま ^ と見せる
              const placeholder = caret && g[k + 1] === undefined;
              return (
                <Fragment key={`${i}-${cards[i]}`}>
                {!done && pos === i && <Cursor />}
                <motion.button
                  type="button"
                  initial={reduce ? false : { scale: 0.5, opacity: 0, y: 12 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 600, damping: 24 }}
                  disabled={done}
                  onClick={() => removeAt(i)}
                  aria-label={caret || exp ? "累乗を消す" : `${cards[i]} を消す`}
                  className={cn(
                    "grid h-10 place-items-center rounded-md text-lg font-semibold",
                    isSep(cards[i]) ? "min-w-7 px-1.5 text-primary" : "px-px text-foreground",
                    // 指数は右上に小さく
                    exp && !caret && "-ml-px h-6 self-start pt-0.5 text-sm",
                    // 数字を待っている ^ は、右上に点線の小さな枠で見せる
                    placeholder && "mt-1 ml-0.5 h-4 w-3 self-start rounded-sm border border-dashed border-primary/60 p-0",
                    !done && "hover:bg-bad/10 hover:text-bad",
                  )}
                >
                  {placeholder ? null : cards[i]}
                </motion.button>
                </Fragment>
              );
            })}
          </span>
        ))}
        {!done && pos === cards.length && <Cursor />}
        {suffix && <span className="px-1 text-lg font-semibold text-muted-foreground">{suffix}</span>}
      </motion.div>

      {error && <p className="text-sm text-bad">{error}</p>}

      {!done ? (
        <>
          <div className="grid grid-cols-5 gap-2">
            {[...DIGITS, ...keys].map((k) => (
              <motion.button
                key={k}
                type="button"
                whileTap={reduce ? undefined : { scale: 0.9, y: 2 }}
                onClick={() => add(k)}
                aria-label={k === "^" ? "累乗（^ のあとに数字）" : k}
                className={cn(
                  "h-12 rounded-xl border text-lg font-semibold shadow-[0_2px_0_var(--border)] transition-colors",
                  /\d/.test(k) && "border-border bg-card hover:bg-muted",
                  !/\d/.test(k) && !opKey(k) && "border-primary/30 bg-accent text-primary hover:bg-accent/70",
                  opKey(k) && "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15",
                )}
              >
                {k}
              </motion.button>
            ))}
          </div>
          <div className="grid grid-cols-[auto_auto_auto_1fr] gap-2">
            <Button tone="plain" className="px-3.5" onClick={moveLeft} disabled={pos === 0} aria-label="カーソルを左へ">
              <ChevronLeft className="size-5" />
            </Button>
            <Button tone="plain" className="px-3.5" onClick={moveRight} disabled={pos === cards.length} aria-label="カーソルを右へ">
              <ChevronRight className="size-5" />
            </Button>
            <Button tone="plain" className="px-3.5" onClick={backspace} disabled={pos === 0} aria-label="カーソルの左を1つ消す">
              <Delete className="size-5" />
            </Button>
            <Button onClick={submit} disabled={cards.length === 0}>
              答える
            </Button>
          </div>
          <p className="hidden text-xs text-muted-foreground lg:block">
            キーボードでも打てます（← → で移動、Backspace で消す、Enter で答える。累乗は ^ のあとに数字）
          </p>
        </>
      ) : (
        report
      )}
    </div>
  );
}

// ── 式の展開：項ごとの見分けの結果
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

export function TermReport({ d }: { d: Diagnosis }) {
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
