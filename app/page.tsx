"use client";

import { Camera, ChartNoAxesColumn, House, Pin } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Highlighter } from "@/components/ui/highlighter";
import { NumberTicker } from "@/components/ui/number-ticker";
import { ai } from "@/lib/ai";
import { SUBJECTS, UNITS, unitById } from "@/lib/catalog";
import { scoreSteps, type Level } from "@/lib/engine/mastery";
import { recommend } from "@/lib/engine/predict";
import { useEvents, useSettings } from "@/lib/store";
import type { LearnEvent, Unit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Records } from "./components/Records";
import { Scan } from "./components/Scan";
import { LevelTag, Meter, Paper, SectionTitle, stagger, Sticky, SUBJECT_STYLE } from "./components/ui";
import { UnitFlow } from "./components/UnitFlow";

type Tab = "home" | "scan" | "records";
type View = { name: Tab } | { name: "unit"; unitId: string; focus: string[] };

const TABS = [
  { key: "home", label: "ノート", icon: House },
  { key: "scan", label: "撮る", icon: Camera },
  { key: "records", label: "記録", icon: ChartNoAxesColumn },
] as const;

// 単元の到達度と、いちばん低い手順の状態
function unitSummary(unit: Unit, steps: ReturnType<typeof scoreSteps>, events: LearnEvent[]) {
  if (!events.some((e) => e.unitId === unit.id)) return null;
  const scores = unit.steps.map((s) => steps.get(`${unit.id}/${s.id}`));
  const rate = scores.reduce((a, s) => a + (s?.rate ?? 0.5), 0) / scores.length;
  const order: Level[] = ["weak", "shaky", "untried", "solid"];
  const worst = scores.map((s) => s?.level ?? "untried").sort((a, b) => order.indexOf(a) - order.indexOf(b))[0];
  return { rate, level: worst };
}

export default function Home() {
  const [view, setView] = useState<View>({ name: "home" });
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const { events, loaded, add, clear } = useEvents();
  const { settings, update } = useSettings();
  const markOffline = useCallback(() => setAiReady(false), []);
  const go = (name: Tab) => {
    setView({ name });
    window.scrollTo({ top: 0 });
  };
  const start = useCallback((unitId: string, focus: string[] = []) => {
    setView({ name: "unit", unitId, focus });
    window.scrollTo({ top: 0 });
  }, []);

  // AIが使えるかを最初に1回だけ聞く（使えなければ、はじめからオフライン版で動く）
  useEffect(() => {
    ai.health().then((h) => setAiReady(h?.ai ?? false));
  }, []);

  const steps = useMemo(() => scoreSteps(events), [events]);
  const recs = useMemo(() => recommend(events), [events]);
  const top = recs[0];
  const tab: Tab = view.name === "unit" ? "home" : view.name;
  const viewKey = view.name === "unit" ? `unit:${view.unitId}` : view.name;

  return (
    <div className="min-h-screen pb-28">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-5 py-3">
          <button onClick={() => go("home")} className="flex items-center gap-3 text-left" aria-label="タトエバ ホームへ">
            <Logo height={28} />
            <span className="hidden text-xs text-muted-foreground sm:inline">答えずに、聞き返すAI</span>
          </button>
          <AnimatePresence>
            {aiReady !== null && (
              <motion.span
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs",
                  aiReady ? "border-pen-green/30 bg-[#e6f4ec] text-pen-green" : "border-border bg-muted text-muted-foreground",
                )}
              >
                <span className={cn("size-1.5 rounded-full", aiReady ? "animate-pulse bg-pen-green" : "bg-muted-foreground")} />
                {aiReady ? "AI接続中" : "オフライン版"}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-5 py-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={viewKey}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            {view.name === "home" && (
              <div className="space-y-8">
                <section className="pt-2">
                  <p className="text-sm text-muted-foreground">解説を読んで分かったのに、テストで解けない。</p>
                  <h1 className="mt-1 font-hand text-[1.6rem] font-semibold leading-snug">
                    その「分かった」を、
                    <br />
                    <Highlighter action="highlight" color="#ffe45c" animationDuration={900} iterations={1} padding={3}>
                      自分の言葉で説明できる
                    </Highlighter>
                    「分かった」に。
                  </h1>
                </section>

                {loaded && top ? (
                  <Sticky>
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Pin className="size-3.5" />
                      {top.kind === "ahead" ? "先回りのおすすめ" : "復習のおすすめ"}
                    </div>
                    <p className="mt-2 font-hand text-xl font-semibold text-ink">{unitById(top.unitId)!.title}</p>
                    <p className="mt-1 text-sm leading-relaxed">{top.reason}</p>
                    <button
                      onClick={() => start(top.unitId, top.focusSteps)}
                      className="mt-4 rounded-lg bg-ink px-4 py-2 text-sm font-bold text-white shadow-[0_3px_0_#000] active:translate-y-[3px] active:shadow-none"
                    >
                      はじめる →
                    </button>
                  </Sticky>
                ) : (
                  <Sticky tilt={1}>
                    <p className="font-hand text-lg font-semibold text-ink">はじめての人へ</p>
                    <p className="mt-1 text-sm leading-relaxed">下の目次から単元を1つ選んで、診断から始めてみよう。苦手が見つかると、ここに次のおすすめが出ます。</p>
                  </Sticky>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} onClick={() => go("scan")} className="text-left">
                    <Paper className="h-full">
                      <Camera className="size-6 text-ink-blue" />
                      <p className="mt-2 font-bold">答案を撮る</p>
                      <p className="text-xs text-muted-foreground">×の付いた問題から苦手を記録</p>
                    </Paper>
                  </motion.button>
                  <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} onClick={() => go("records")} className="text-left">
                    <Paper className="h-full">
                      <ChartNoAxesColumn className="size-6 text-ink-blue" />
                      <p className="mt-2 font-bold">記録を見る</p>
                      <p className="text-xs text-muted-foreground">
                        {loaded ? <NumberTicker value={events.length} className="text-xs text-muted-foreground" /> : "…"}件の記録
                      </p>
                    </Paper>
                  </motion.button>
                </div>

                <section>
                  <SectionTitle note="単元を選ぶと診断から始まります">目次</SectionTitle>
                  <div className="space-y-6">
                    {SUBJECTS.map((subj) => {
                      const units = UNITS.filter((u) => u.subject === subj.id);
                      if (units.length === 0) return null;
                      const style = SUBJECT_STYLE[subj.id];
                      return (
                        <div key={subj.id}>
                          <span className={cn("inline-block rounded-t-md px-3 py-0.5 text-xs font-bold", style.tab)}>{subj.name}</span>
                          <motion.ul variants={stagger.container} initial="hidden" animate="show" className="space-y-2">
                            {units.map((u) => {
                              const sum = loaded ? unitSummary(u, steps, events) : null;
                              return (
                                <motion.li key={u.id} variants={stagger.item}>
                                  <motion.button
                                    whileHover={{ x: 3 }}
                                    whileTap={{ scale: 0.99 }}
                                    disabled={!u.ready}
                                    onClick={() => start(u.id)}
                                    className="w-full text-left disabled:opacity-50"
                                  >
                                    <Paper className="py-3.5">
                                      <div className="flex items-center gap-2">
                                        <span className={cn("size-2 shrink-0 rounded-full", style.dot)} />
                                        <span className="flex-1 font-medium">{u.title}</span>
                                        {u.draft && (
                                          <span className="rounded border border-dashed border-input px-1.5 text-[10px] text-muted-foreground">試作</span>
                                        )}
                                        {sum ? (
                                          <LevelTag level={sum.level} />
                                        ) : (
                                          <span className="text-xs text-muted-foreground">手順{u.steps.length}つ</span>
                                        )}
                                      </div>
                                      {sum && (
                                        <div className="mt-2.5 pl-4">
                                          <Meter value={sum.rate} level={sum.level} />
                                        </div>
                                      )}
                                    </Paper>
                                  </motion.button>
                                </motion.li>
                              );
                            })}
                          </motion.ul>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {view.name === "unit" && (
              <UnitFlow
                unit={unitById(view.unitId)!}
                events={events}
                focusSteps={view.focus}
                aiReady={aiReady}
                onEvent={add}
                onOffline={markOffline}
                onExit={() => go("home")}
              />
            )}
            {view.name === "records" && (
              <Records events={events} aiReady={aiReady} onClear={clear} onOffline={markOffline} onStart={start} />
            )}
            {view.name === "scan" && <Scan settings={settings} aiReady={aiReady} onSettings={update} onEvent={add} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-2xl grid-cols-3 px-4">
          {TABS.map(({ key, label, icon: Icon }) => (
            <li key={key}>
              <button
                onClick={() => go(key)}
                className={cn(
                  "relative flex w-full flex-col items-center gap-0.5 py-2.5 text-xs transition-colors",
                  tab === key ? "font-bold text-primary" : "text-muted-foreground",
                )}
              >
                {tab === key && (
                  <motion.span
                    layoutId="tab-indicator"
                    className="absolute inset-x-6 top-0 h-[3px] rounded-b-full bg-primary"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}
                <Icon className="size-5" />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
