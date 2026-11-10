"use client";

// 解説の文。用語に点線の下線を引き、押すと文のすぐ下に意味が出る（もう一度押すと閉じる）。
// 意味は用意済みの一覧から出すので、押してもAIは呼ばない。

import { splitFractions } from "@/lib/mathText";
import { renderPieces } from "./MathText";
import { ArrowRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { unitById } from "@/lib/catalog";
import { splitTerms, type Term } from "@/lib/glossary";
import { cn } from "@/lib/utils";

export function Glossed(props: {
  text: string;
  unitId: string;
  className?: string;
  onLookup?: (term: string) => void;
  onOpenUnit?: (unitId: string) => void;
}) {
  const [open, setOpen] = useState<Term | null>(null);
  const pieces = splitTerms(props.text);
  const other = open?.unit && open.unit !== props.unitId ? unitById(open.unit) : undefined;

  const toggle = (t: Term) => {
    if (open?.term === t.term) return setOpen(null);
    setOpen(t);
    props.onLookup?.(t.term);
  };

  return (
    <div>
      <p className={cn("whitespace-pre-wrap", props.className)}>
        {pieces.map((p, i) =>
          typeof p === "string" ? (
            // 分数は縦に描く
            renderPieces(splitFractions(p), `${i}-`)
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => toggle(p.term)}
              aria-expanded={open?.term === p.term.term}
              className={cn(
                "inline rounded-sm underline decoration-dotted decoration-primary/70 underline-offset-4 transition-colors hover:bg-accent",
                open?.term === p.term.term && "bg-accent text-primary",
              )}
            >
              {p.word}
            </button>
          ),
        )}
      </p>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key={open.term}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 rounded-xl bg-accent/70 px-4 py-3 text-sm leading-relaxed">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-primary">{open.term}</p>
                <button type="button" onClick={() => setOpen(null)} aria-label="閉じる" className="-m-1 p-1 text-muted-foreground hover:text-foreground">
                  <X className="size-4" />
                </button>
              </div>
              <p className="mt-1">{open.meaning}</p>
              {open.example && <p className="mt-1 text-muted-foreground">例：{open.example}</p>}
              {other && props.onOpenUnit && (
                <button
                  type="button"
                  onClick={() => props.onOpenUnit!(other.id)}
                  className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  「{other.title}」で学ぶ
                  <ArrowRight className="size-3.5" />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
