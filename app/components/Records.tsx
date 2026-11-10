"use client";

// マイページ：ログイン（記録のクラウド保存）と、記録（いちばん多いまちがい・最近まちがえた問題・単元ごとの段階・次に練習するとよい単元）

import { ChevronRight } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { stepOf, unitById } from "@/lib/catalog";
import { recommend } from "@/lib/engine/predict";
import { RECENT_DAYS, recentEvents, tallyMistakes } from "@/lib/engine/tally";
import { summarizeTrend } from "@/lib/trend";
import { skillById } from "@/lib/skills";
import { ago } from "@/lib/engine/activity";
import { recentMistakes, stepStates, unitState } from "@/lib/engine/ladder";
import { exportData, importData } from "@/lib/store";
import { groupByTest, testDate, testTitle } from "@/lib/testInfo";
import type { LearnEvent } from "@/lib/types";
import type { AccountState } from "@/lib/cloud";
import { AccountCard } from "./AccountCard";
import { Button, Card, Meter, Note, SectionTitle, StageTag } from "./ui";
import { MathText } from "./MathText";

export function Records(props: {
  events: LearnEvent[];
  onClear: () => void | Promise<void>;
  onStart: (unitId: string, focusSteps: string[]) => void;
  account: AccountState;
}) {
  const { events, onClear, onStart, account } = props;
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirming, setConfirming] = useState(false);

  // 「いちばん多いまちがい」は直近30日の記録から数える
  const [now] = useState(() => Date.now());
  const tally = useMemo(
    () =>
      tallyMistakes(recentEvents(events, now)).flatMap((t) => {
        const unit = unitById(t.unitId);
        const step = unit && stepOf(unit, t.stepId);
        return unit && step ? [{ ...t, unit, step }] : [];
      }),
    [events, now],
  );
  const recs = useMemo(() => recommend(events).slice(0, 3), [events]);
  const states = useMemo(() => stepStates(events), [events]);
  // 学んだ単元ごとの段階（はしご）
  const unitRows = useMemo(
    () =>
      [...new Set(events.map((e) => e.unitId))].flatMap((id) => {
        const u = unitById(id);
        return u ? [{ unit: u, st: unitState(u, states) }] : [];
      }),
    [events, states],
  );
  const answers = events.filter((e) => e.kind === "answer");
  const wrongCount = answers.filter((e) => e.stepId !== null).length;
  const explainedUnits = unitRows.filter(
    (r) => r.st.stage === "explained",
  ).length;
  const mistakesList = useMemo(() => recentMistakes(events, 5), [events]);
  // 答案に書いた「どのテストか」でまとめたまちがい
  const tests = useMemo(() => groupByTest(events).slice(0, 6), [events]);
  // 解説で意味を見た言葉（多い順）。何度も見る言葉は、まだ身についていない言葉
  const terms = useMemo(() => {
    const n = new Map<string, number>();
    for (const e of events)
      if (e.kind === "term") n.set(e.term, (n.get(e.term) ?? 0) + 1);
    return [...n].sort((x, y) => y[1] - x[1]).slice(0, 8);
  }, [events]);

  // 共通点は決まった形の文にする（回数はプログラムが数えたもの。AIは使わない）
  const summary = useMemo(
    () =>
      summarizeTrend({
        tally: tally.map((r) => ({
          unitTitle: r.unit.title,
          stepText: r.step.text,
          skillName: skillById(r.step.skill)?.name ?? "",
          count: r.count,
        })),
      }),
    [tally],
  );

  const download = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `tatoeba-records-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("記録を書き出しました");
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const added = importData(await file.text());
      toast(`${added}件の記録を読み込みました`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <section className="space-y-10 lg:columns-2 lg:gap-10 lg:space-y-0 lg:[&>*]:mb-10 lg:[&>*]:break-inside-avoid">
      <div className="lg:[column-span:all]">
        <h1 className="text-2xl font-bold tracking-tight">マイページ</h1>
        <div className="mt-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10">
          <AccountCard account={account} />
          <dl className="mt-5 lg:mt-0 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card py-4 text-center">
            {[
              { label: "解いた問題", value: answers.length },
              { label: "まちがえた", value: wrongCount },
              { label: "説明できた単元", value: explainedUnits },
            ].map((x) => (
              <div key={x.label}>
                <dd className="text-2xl font-bold tabular-nums">{x.value}</dd>
                <dt className="mt-0.5 text-xs text-muted-foreground">
                  {x.label}
                </dt>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {events.length === 0 ? (
        <p className="leading-relaxed text-muted-foreground">
          記録はまだありません。
        </p>
      ) : (
        <>
          {tally.length > 0 && (
            <Note>
              <p className="flex items-baseline justify-between gap-2 text-xs font-semibold text-primary">
                いちばん多いまちがい
                <span className="font-normal text-muted-foreground">直近{RECENT_DAYS}日</span>
              </p>
              <p className="mt-2 text-[15px] leading-relaxed">{summary}</p>
            </Note>
          )}

          {terms.length > 0 && (
            <div>
              <SectionTitle>解説で調べた言葉</SectionTitle>
              <ul className="flex flex-wrap gap-2">
                {terms.map(([t, c]) => (
                  <li
                    key={t}
                    className="rounded-full bg-accent px-3 py-1 text-sm text-primary"
                  >
                    {t}
                    <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">
                      {c}回
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {recs.length > 0 && (
            <div>
              <SectionTitle>おすすめの単元</SectionTitle>
              <Card className="p-0">
                <ul className="divide-y divide-border">
                  {recs.map((r) => (
                    <li key={r.unitId}>
                      <button
                        onClick={() => onStart(r.unitId, r.focusSteps)}
                        className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-muted/60"
                      >
                        <span className="flex-1">
                          <span className="block text-[15px] font-medium">
                            {unitById(r.unitId)!.title}
                          </span>
                          <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                            {r.reason}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          )}

          {tests.length > 0 && (
            <div>
              <SectionTitle note="答案に書いたテストごと">テストごとのまちがい</SectionTitle>
              <ul className="space-y-2">
                {tests.map((g) => (
                  <li key={g.key}>
                    <Card className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold">{testTitle(g.test)}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {testDate(g.test.date)}・まちがい{g.mistakes.length}問
                          </p>
                        </div>
                        {g.test.score !== undefined && (
                          <span className="shrink-0 text-xl font-bold tabular-nums">
                            {g.test.score}
                            <span className="ml-0.5 text-xs font-normal text-muted-foreground">点</span>
                          </span>
                        )}
                      </div>
                      {g.units.length > 0 && (
                        <ul className="space-y-1.5">
                          {g.units.map(({ unitId, stepIds }) => {
                            const u = unitById(unitId);
                            if (!u) return null;
                            const steps = stepIds.flatMap((id) => stepOf(u, id) ?? []);
                            return (
                              <li key={unitId}>
                                <button
                                  onClick={() => onStart(u.id, stepIds)}
                                  className="flex w-full items-center gap-3 rounded-xl bg-accent px-3.5 py-2.5 text-left hover:bg-accent/70"
                                >
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-medium text-primary">{u.title}をやり直す</span>
                                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                                      {steps.map((st) => `「${st.text}」`).join("・")}
                                    </span>
                                  </span>
                                  <ChevronRight className="size-4 shrink-0 text-primary" />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </Card>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {mistakesList.length > 0 && (
            <div>
              <SectionTitle note="新しい順に5つ">
                最近まちがえた問題
              </SectionTitle>
              <ul className="space-y-2">
                {mistakesList.map((e) => {
                  const u = unitById(e.unitId);
                  const st = u && e.stepId ? stepOf(u, e.stepId) : undefined;
                  if (!u || !st) return null;
                  return (
                    <li key={e.id}>
                      <Card className="space-y-2.5">
                        <p className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>{u.title}</span>
                          <span>
                            {ago(e.at)}・{e.test ? testTitle(e.test) : e.source}
                          </span>
                        </p>
                        {e.problem && (
                          <p className="whitespace-pre-wrap text-[15px] font-medium leading-relaxed">
                            <MathText text={e.problem} />
                          </p>
                        )}
                        {e.picked && e.correct && (
                          <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                            <span className="text-muted-foreground">
                              選んだ答え
                            </span>
                            <span className="text-bad line-through decoration-bad/40">
                              <MathText text={e.picked} />
                            </span>
                            <span className="text-muted-foreground">
                              正しい答え
                            </span>
                            <span className="font-semibold text-good">
                              <MathText text={e.correct} />
                            </span>
                          </div>
                        )}
                        <p className="text-sm leading-relaxed">
                          まちがえた所：
                          <span className="font-medium">「{st.text}」</span>
                        </p>
                        <button
                          onClick={() => onStart(u.id, [st.id])}
                          className="flex w-full items-center justify-between rounded-xl bg-accent px-3.5 py-2.5 text-left text-sm font-medium text-primary"
                        >
                          この手順の問題をもう一度
                          <ChevronRight className="size-4" />
                        </button>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {unitRows.length > 0 && (
            <div>
              <SectionTitle note="まだ → まちがえ中 → 解ける → 説明できる">
                単元ごとの段階
              </SectionTitle>
              <Card className="p-0">
                <ul className="divide-y divide-border">
                  {unitRows.map(({ unit: u, st }) => (
                    <li key={u.id}>
                      <button
                        onClick={() =>
                          onStart(u.id, st.missedStep ? [st.missedStep] : [])
                        }
                        className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-muted/60"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-medium">
                            {u.title}
                          </span>
                          {st.reason && (
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {st.reason}
                            </span>
                          )}
                          <span className="mt-2 block w-32">
                            <Meter value={st.progress} stage={st.stage} />
                          </span>
                        </span>
                        <StageTag stage={st.stage} />
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          )}
        </>
      )}

      <div>
        <SectionTitle>バックアップ</SectionTitle>
        <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
          {account.user
            ? "記録はクラウドにも保存されています。念のため、ファイルに書き出しておくこともできます。"
            : "記録はこの端末に保存されます。別の端末へ移すときは、ログインするか、書き出したファイルを読み込んでください。"}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button
            tone="plain"
            onClick={download}
            disabled={events.length === 0}
          >
            書き出す
          </Button>
          <Button tone="plain" onClick={() => fileRef.current?.click()}>
            読み込む
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            upload(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {events.length > 0 && (
          <button
            onClick={() => setConfirming(true)}
            className="mt-4 text-xs text-muted-foreground underline-offset-4 hover:text-bad hover:underline"
          >
            記録をすべて消す
          </button>
        )}
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>記録をすべて消しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              {events.length}件の記録が消え、元に戻せません。
              {account.user && "クラウドに保存した記録も消えます。"}
              残したいときは、先に書き出してください。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>やめる</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                onClear();
                setConfirming(false);
                toast("記録を消しました");
              }}
            >
              消す
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
