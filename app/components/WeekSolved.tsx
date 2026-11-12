"use client";

// ホームの「今週 解いた」を押すと開く、直近7日に解いた問題の一覧。
// 日ごとに分け、正解は ✓、まちがいは ✗ と正しい答え・まちがえた手順を出す。押すとその単元を開く（まちがいはその手順から）。
// 前のしくみで記録した問題（問題文を残していなかったもの）は、単元名だけ出す。

import { Check, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { stepOf, unitById } from "@/lib/catalog";
import { ago, weekAnswers } from "@/lib/engine/activity";
import type { LearnEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MathText } from "./MathText";

export function WeekSolved(props: {
  open: boolean;
  onClose: () => void;
  events: LearnEvent[];
  onStart: (unitId: string, focus?: string[]) => void;
}) {
  const { open, onClose } = props;
  // Esc で閉じる
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  const list = open ? weekAnswers(props.events) : [];
  const right = list.filter((e) => !e.stepId).length;
  // 日ごとに分ける（「今日」「昨日」…）
  const days: { label: string; items: typeof list }[] = [];
  for (const e of list) {
    const label = ago(e.at);
    const d = days.at(-1);
    if (d && d.label === label) d.items.push(e);
    else days.push({ label, items: [e] });
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-foreground/20"
          />
          <motion.div
            role="dialog"
            aria-label="今週解いた問題"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85vh] max-w-xl flex-col rounded-t-3xl border border-border bg-background pb-[env(safe-area-inset-bottom)] shadow-2xl lg:bottom-8 lg:max-h-[80vh] lg:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <div>
                <p className="font-semibold">今週解いた問題</p>
                <p className="text-xs text-muted-foreground">
                  直近7日で {list.length}問（正解 {right}・まちがい {list.length - right}）
                </p>
              </div>
              <button type="button" onClick={onClose} aria-label="閉じる" className="-mr-1 p-1 text-muted-foreground hover:text-foreground">
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground">この1週間に解いた問題はまだありません。</p>
              ) : (
                <div className="space-y-5">
                  {days.map((d) => (
                    <section key={d.label}>
                      <p className="mb-2 text-xs font-semibold text-muted-foreground">{d.label}</p>
                      <ul className="space-y-2">
                        {d.items.map((e) => {
                          const u = unitById(e.unitId);
                          const wrong = e.stepId !== null;
                          const st = u && e.stepId ? stepOf(u, e.stepId) : undefined;
                          return (
                            <li key={e.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  props.onStart(e.unitId, e.stepId ? [e.stepId] : []);
                                }}
                                className="flex w-full items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-muted/60"
                              >
                                <span
                                  className={cn(
                                    "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-white",
                                    wrong ? "bg-bad" : "bg-good",
                                  )}
                                  aria-label={wrong ? "まちがい" : "正解"}
                                >
                                  {wrong ? <X className="size-3.5" strokeWidth={3} /> : <Check className="size-3.5" strokeWidth={3} />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-xs text-muted-foreground">
                                    {u?.title ?? "（なくなった単元）"}・{e.source}
                                  </span>
                                  {e.problem ? (
                                    <span className="mt-1 block text-[15px] leading-relaxed font-medium whitespace-pre-wrap">
                                      <MathText text={e.problem} />
                                    </span>
                                  ) : (
                                    <span className="mt-1 block text-sm text-muted-foreground">問題文は記録していません</span>
                                  )}
                                  {e.picked && (
                                    <span className="mt-1 block text-sm">
                                      <span className="text-muted-foreground">答え：</span>
                                      <span className={cn(wrong && "text-bad line-through decoration-bad/40")}>
                                        <MathText text={e.picked} />
                                      </span>
                                      {wrong && e.correct && (
                                        <>
                                          <span className="ml-2 text-muted-foreground">正しくは</span>{" "}
                                          <span className="font-semibold text-good">
                                            <MathText text={e.correct} />
                                          </span>
                                        </>
                                      )}
                                    </span>
                                  )}
                                  {st && <span className="mt-1 block text-xs text-bad">まちがえた所：「{st.text}」</span>}
                                </span>
                                <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
