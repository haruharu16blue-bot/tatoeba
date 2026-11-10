"use client";

// 解説の1手順を3段で見せる：やること（太字）／式（1行）／なぜ？（押すと開く）。
// 苦手な手順だけ「よくあるまちがい」をたたまずに出す。
// 分けていない解説（AIを使えないときの簡易版など）は、今までどおり文章で出す。

import { ChevronDown, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { ExplainSection } from "@/lib/contracts";
import { cn } from "@/lib/utils";
import { Glossed } from "./Glossed";
import { MathText } from "./MathText";

type Gloss = Omit<React.ComponentProps<typeof Glossed>, "text" | "className">;

export function StepExplain(props: {
  section: ExplainSection;
  gloss: Gloss;
  // 見出しにすでに手順名を出しているとき、同じ文の「やること」は出さない
  hideDo?: string;
  className?: string;
}) {
  const { section: s, gloss, hideDo, className } = props;
  const [open, setOpen] = useState(false);

  if (!s.do) {
    if (!s.text || s.text === `${hideDo}。`) return null;
    return <Glossed {...gloss} text={s.text} className={cn("text-[15px] leading-relaxed", className)} />;
  }

  return (
    <div className={cn("space-y-2.5", className)}>
      {s.do !== hideDo && <Glossed {...gloss} text={s.do} className="text-[15px] leading-snug font-semibold" />}
      {s.calc && (
        // 「→」ごとに行を分ける（スマホの幅でも、式の変化が上から下へ読めるように）
        <div className="rounded-lg bg-muted px-3 py-2 text-[15px] leading-relaxed font-medium tabular-nums">
          {s.calc.split(/\s*→\s*/).map((line, i) => (
            <p key={i} className="break-words">
              {i > 0 && <span className="mr-1.5 text-muted-foreground">→</span>}
              <MathText text={line} />
            </p>
          ))}
        </div>
      )}
      {s.pitfall && (
        <p className="flex gap-2 rounded-lg bg-bad/5 px-3 py-2 text-sm leading-relaxed text-bad">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-semibold">よくあるまちがい：</span>
            {s.pitfall}
          </span>
        </p>
      )}
      {s.why && (
        <div>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="flex items-center gap-1 text-sm font-medium text-primary"
          >
            なぜ？
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
          </button>
          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <Glossed {...gloss} text={s.why} className="pt-1.5 text-sm leading-relaxed text-muted-foreground" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
