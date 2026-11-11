"use client";

import { Camera, ChevronRight, CircleUser, House, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { ai } from "@/lib/api";
import {
  MATH_COURSES,
  searchUnits,
  SUBJECTS,
  UNITS,
  unitById,
} from "@/lib/catalog";
import { stepStates, unitState } from "@/lib/engine/ladder";
import { recommend } from "@/lib/engine/predict";
import { useAccount } from "@/lib/cloud";
import { useEvents, useSettings } from "@/lib/store";
import type { LearnEvent, Unit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { HomeTop } from "./components/HomeTop";
import { Records } from "./components/Records";
import { Scan } from "./components/Scan";
import {
  fade,
  Meter,
  SectionTitle,
  StageTag,
  stagger,
  SUBJECT_DOT,
} from "./components/ui";
import { UnitFlow } from "./components/UnitFlow";

type Tab = "home" | "scan" | "records";
type View = { name: Tab } | { name: "unit"; unitId: string; focus: string[] };

const TABS = [
  { key: "home", label: "ホーム", icon: House },
  { key: "scan", label: "答案", icon: Camera },
  { key: "records", label: "マイページ", icon: CircleUser },
] as const;

// 単元の段階（はしご）。まだ記録が無い単元は null
function unitSummary(
  unit: Unit,
  states: ReturnType<typeof stepStates>,
  events: LearnEvent[],
) {
  if (!events.some((e) => e.unitId === unit.id)) return null;
  return unitState(unit, states);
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

  const states = useMemo(() => stepStates(events), [events]);
  const recs = useMemo(() => recommend(events), [events]);
  const found = useMemo(() => searchUnits(query), [query]);
  const tab: Tab = view.name === "unit" ? "home" : view.name;
  const viewKey = view.name === "unit" ? `unit:${view.unitId}` : view.name;

  return (
    <div
      className={cn(
        "min-h-screen lg:pb-16 lg:pl-60",
        // 単元の中は下のタブを出さないので、タブのぶんの余白もいらない
        view.name === "unit" ? "pb-[calc(2rem+env(safe-area-inset-bottom))]" : "pb-24",
      )}
    >
      {/* パソコン（広い画面）：左にメニュー。スマホでは下のタブを使う */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border/70 bg-card/60 px-4 py-6 backdrop-blur lg:flex">
        <button
          onClick={() => go("home")}
          aria-label="ホームへ"
          className="px-2"
        >
          <Logo height={30} />
          <span className="mt-2 block text-left text-xs text-muted-foreground">
            答えずに、聞き返すAI
          </span>
        </button>
        <nav className="mt-8">
          <ul className="space-y-1">
            {TABS.map(({ key, label, icon: Icon }) => (
              <li key={key}>
                <button
                  onClick={() => go(key)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                    tab === key
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon
                    className="size-[18px]"
                    strokeWidth={tab === key ? 2.2 : 1.8}
                  />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto space-y-3 px-2">
          {aiReady === false && (
            <p className="text-xs text-muted-foreground">
              {offlineFallback ? "AI未接続（簡易モード）" : "AI未接続"}
            </p>
          )}
          <button
            onClick={() => go("records")}
            className="flex w-full items-center gap-2.5 rounded-xl text-left"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-primary">
              {account.user ? (
                account.user.name.slice(0, 1)
              ) : (
                <CircleUser className="size-4" />
              )}
            </span>
            <span className="min-w-0 text-xs">
              <span className="block truncate font-medium">
                {account.user ? account.user.name : "ログインしていません"}
              </span>
              <span className="block text-muted-foreground">
                {account.user ? "記録はクラウドに保存" : "マイページでログイン"}
              </span>
            </span>
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/90 backdrop-blur lg:hidden">
        <div className="mx-auto flex h-14 max-w-xl items-center px-5">
          <button
            onClick={() => go("home")}
            aria-label="ホームへ"
            className="flex items-center gap-3"
          >
            <Logo height={26} />
            <span className="hidden text-xs text-muted-foreground sm:inline">
              答えずに、聞き返すAI
            </span>
          </button>
          {aiReady === false && view.name !== "unit" && (
            <span className="ml-auto text-xs text-muted-foreground">
              {offlineFallback ? "AI未接続（簡易モード）" : "AI未接続"}
            </span>
          )}
        </div>
      </header>

      <main
        className={cn(
          "mx-auto w-full max-w-xl px-5 pt-8 lg:px-10 lg:pt-10",
          // 広い画面では、ホーム・単元・マイページは横に広く、答案は読みやすい幅に
          view.name === "scan" ? "lg:max-w-2xl" : "lg:max-w-5xl",
        )}
      >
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
                <div className="relative -mt-4 lg:max-w-md">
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
                      <p className="text-sm text-muted-foreground">
                        見つかりませんでした。別の言葉でさがしてみてください。
                      </p>
                    ) : (
                      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card lg:grid lg:grid-cols-2 lg:gap-px lg:divide-y-0 lg:bg-border lg:[&>li:last-child:nth-child(odd)]:col-span-2">
                        {found.map(({ unit: u, via }) => (
                          <li key={u.id} className="bg-card">
                            <button
                              onClick={() => start(u.id)}
                              className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/60"
                            >
                              <span className="flex-1">
                                <span className="block text-[15px] font-medium">
                                  {u.title}
                                </span>
                                <span className="mt-0.5 block text-xs text-muted-foreground">
                                  {u.course ??
                                    SUBJECTS.find((x) => x.id === u.subject)
                                      ?.name}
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
                        const all = UNITS.filter(
                          (u) => u.subject === subj.id && u.ready,
                        );
                        if (all.length === 0) return null;
                        // 数学は単元が多いので、科目（数学I・数学A…）で切りかえて出す
                        const courses =
                          subj.id === "math"
                            ? MATH_COURSES.filter((c) =>
                                all.some((u) => u.course === c),
                              )
                            : [];
                        const units = courses.length
                          ? all.filter((u) => u.course === course)
                          : all;
                        return (
                          <div key={subj.id}>
                            <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  SUBJECT_DOT[subj.id],
                                )}
                              />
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
                                      course === c
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-border bg-card text-muted-foreground hover:bg-muted/60",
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
                              className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card lg:grid lg:grid-cols-2 lg:gap-px lg:divide-y-0 lg:bg-border lg:[&>li:last-child:nth-child(odd)]:col-span-2"
                            >
                              {units.map((u) => {
                                const sum = loaded
                                  ? unitSummary(u, states, events)
                                  : null;
                                return (
                                  <motion.li
                                    key={u.id}
                                    variants={stagger.item}
                                    className="bg-card"
                                  >
                                    <button
                                      onClick={() => start(u.id)}
                                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/60"
                                    >
                                      <span className="flex-1">
                                        <span className="block text-[15px] font-medium">
                                          {u.title}
                                        </span>
                                        {sum && (
                                          <>
                                            {sum.reason && (
                                              <span className="mt-0.5 block text-xs text-muted-foreground">
                                                {sum.reason}
                                              </span>
                                            )}
                                            <span className="mt-2 block w-32">
                                              <Meter
                                                value={sum.progress}
                                                stage={sum.stage}
                                              />
                                            </span>
                                          </>
                                        )}
                                      </span>
                                      {sum && <StageTag stage={sum.stage} />}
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
            {view.name === "scan" && (
              <Scan
                settings={settings}
                aiReady={scanReady}
                events={events}
                onSettings={update}
                onEvent={add}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* 単元の中では出さない（戻るのは上の「← ホーム」から） */}
      {view.name !== "unit" && (
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border/70 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-xl grid-cols-3">
          {TABS.map(({ key, label, icon: Icon }) => (
            <li key={key}>
              <button
                onClick={() => go(key)}
                className={cn(
                  "flex w-full flex-col items-center gap-1 py-2.5 text-[11px] transition-colors",
                  tab === key
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon
                  className="size-5"
                  strokeWidth={tab === key ? 2.2 : 1.8}
                />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      )}
    </div>
  );
}
