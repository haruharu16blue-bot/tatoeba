"use client";

import { Camera, ChevronRight, CircleUser, House, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { ai } from "@/lib/api";
import { MATH_COURSES, searchUnits, SUBJECTS, UNITS, unitById } from "@/lib/catalog";
import { scoreSteps, type Level } from "@/lib/engine/mastery";
import { recommend } from "@/lib/engine/predict";
import { useAccount } from "@/lib/cloud";
import { useEvents, useSettings } from "@/lib/store";
import type { LearnEvent, Unit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { HomeTop } from "./components/HomeTop";
import { Records } from "./components/Records";
import { Scan } from "./components/Scan";
import { fade, LevelTag, Meter, SectionTitle, stagger, SUBJECT_DOT } from "./components/ui";
import { UnitFlow } from "./components/UnitFlow";

type Tab = "home" | "scan" | "records";
type View = { name: Tab } | { name: "unit"; unitId: string; focus: string[] };

const TABS = [
  { key: "home", label: "ホーム", icon: House },
  { key: "scan", label: "答案", icon: Camera },
  { key: "records", label: "マイページ", icon: CircleUser },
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
  const [course, setCourse] = useState("数学I");
  const [query, setQuery] = useState("");
  // 機能ごとに AI が使えるか（null＝まだ確認中）
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [scanReady, setScanReady] = useState<boolean | null>(null);
  const [offlineFallback, setOfflineFallback] = useState(true);
  const { events, loaded, add, clear } = useEvents();
  // ログイン中は、記録をクラウドと同期する（lib/cloud.ts）
  const account = useAccount();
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

  // AIが使えるかを最初に1回だけ聞く（使えなければ、はじめから簡易版で動く）
  useEffect(() => {
    ai.health().then((h) => {
      setAiReady(h?.functions.dialogue.ready ?? false);
      setScanReady(h?.functions.scan.ready ?? false);
      setOfflineFallback(h?.offlineFallback ?? true);
    });
  }, []);

  const steps = useMemo(() => scoreSteps(events), [events]);
  const recs = useMemo(() => recommend(events), [events]);
  const found = useMemo(() => searchUnits(query), [query]);
  const tab: Tab = view.name === "unit" ? "home" : view.name;
  const viewKey = view.name === "unit" ? `unit:${view.unitId}` : view.name;

  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-xl items-center px-5">
          <button onClick={() => go("home")} aria-label="ホームへ" className="flex items-center gap-3">
            <Logo height={26} />
            <span className="hidden text-xs text-muted-foreground sm:inline">答えずに、聞き返すAI</span>
          </button>
          {aiReady === false && view.name !== "unit" && (
            <span className="ml-auto text-xs text-muted-foreground">{offlineFallback ? "AI未接続（簡易モード）" : "AI未接続"}</span>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-5 pt-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={viewKey} {...fade}>
            {view.name === "home" && (
              <div className="space-y-10">
                {loaded && (
                  <HomeTop
                    events={events}
                    name={account.user?.name ?? null}
                    recs={recs}
                    onStart={start}
                    onScan={() => go("scan")}
                  />
                )}
                {/* 単元名か用語でさがす（例：「因数」「判別式」） */}
                <div className="relative -mt-4">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="単元や用語でさがす（例：因数、判別式）"
                    className="h-11 w-full rounded-xl border border-border bg-card pr-3 pl-10 text-[15px] outline-none focus:border-primary"
                  />
                </div>
                {query.trim() ? (
                  <section>
                    <SectionTitle>さがした結果</SectionTitle>
                    {found.length === 0 ? (
                      <p className="text-sm text-muted-foreground">見つかりませんでした。別の言葉でさがしてみてください。</p>
                    ) : (
                      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                        {found.map(({ unit: u, via }) => (
                          <li key={u.id}>
                            <button onClick={() => start(u.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/60">
                              <span className="flex-1">
                                <span className="block text-[15px] font-medium">{u.title}</span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">
                                  {u.course ?? SUBJECTS.find((x) => x.id === u.subject)?.name}
                                  {via && `・「${via}」を習う単元`}
                                </span>
                              </span>
                              <ChevronRight className="size-4 text-muted-foreground" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ) : (
                <section>
                  <SectionTitle>単元</SectionTitle>
                  <div className="space-y-6">
                    {SUBJECTS.map((subj) => {
                      const all = UNITS.filter((u) => u.subject === subj.id && u.ready);
                      if (all.length === 0) return null;
                      // 数学は単元が多いので、科目（数学I・数学A…）で切りかえて出す
                      const courses = subj.id === "math" ? MATH_COURSES.filter((c) => all.some((u) => u.course === c)) : [];
                      const units = courses.length ? all.filter((u) => u.course === course) : all;
                      return (
                        <div key={subj.id}>
                          <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                            <span className={cn("size-1.5 rounded-full", SUBJECT_DOT[subj.id])} />
                            {subj.name}
                          </p>
                          {courses.length > 0 && (
                            <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
                              {courses.map((c) => (
                                <button
                                  key={c}
                                  onClick={() => setCourse(c)}
                                  aria-pressed={course === c}
                                  className={cn(
                                    "shrink-0 rounded-full border px-3 py-1 text-xs transition-colors",
                                    course === c ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:bg-muted/60",
                                  )}
                                >
                                  {c}
                                </button>
                              ))}
                            </div>
                          )}
                          <motion.ul
                            key={courses.length ? course : subj.id}
                            variants={stagger.container}
                            initial="hidden"
                            animate="show"
                            className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card"
                          >
                            {units.map((u) => {
                              const sum = loaded ? unitSummary(u, steps, events) : null;
                              return (
                                <motion.li key={u.id} variants={stagger.item}>
                                  <button
                                    onClick={() => start(u.id)}
                                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/60"
                                  >
                                    <span className="flex-1">
                                      <span className="block text-[15px] font-medium">{u.title}</span>
                                      {sum && (
                                        <span className="mt-2 block w-32">
                                          <Meter value={sum.rate} level={sum.level} />
                                        </span>
                                      )}
                                    </span>
                                    {sum && <LevelTag level={sum.level} />}
                                    <ChevronRight className="size-4 text-muted-foreground" />
                                  </button>
                                </motion.li>
                              );
                            })}
                          </motion.ul>
                        </div>
                      );
                    })}
                  </div>
                </section>
                )}
              </div>
            )}

            {view.name === "unit" && (
              <UnitFlow
                key={view.unitId}
                unit={unitById(view.unitId)!}
                events={events}
                focusSteps={view.focus}
                aiReady={aiReady}
                offlineFallback={offlineFallback}
                onEvent={add}
                onOffline={markOffline}
                onExit={() => go("home")}
                onOpenUnit={(id) => start(id)}
              />
            )}
            {view.name === "records" && (
              <Records
                events={events}
                account={account}
                onClear={async () => {
                  if (account.user) await account.clearCloud();
                  clear();
                }}
                onStart={start}
              />
            )}
            {view.name === "scan" && <Scan settings={settings} aiReady={scanReady} onSettings={update} onEvent={add} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border/70 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-xl grid-cols-3">
          {TABS.map(({ key, label, icon: Icon }) => (
            <li key={key}>
              <button
                onClick={() => go(key)}
                className={cn(
                  "flex w-full flex-col items-center gap-1 py-2.5 text-[11px] transition-colors",
                  tab === key ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-5" strokeWidth={tab === key ? 2.2 : 1.8} />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
