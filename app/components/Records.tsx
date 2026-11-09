"use client";

// マイページ：ログイン（記録のクラウド保存）と、記録（間違いの共通点・次に練習するとよい単元）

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
import { scoreSkills } from "@/lib/engine/mastery";
import { recommend } from "@/lib/engine/predict";
import { tallyMistakes } from "@/lib/engine/tally";
import { summarizeTrend } from "@/lib/trend";
import { SKILLS, skillById } from "@/lib/skills";
import { exportData, importData } from "@/lib/store";
import type { LearnEvent } from "@/lib/types";
import type { AccountState } from "@/lib/cloud";
import { AccountCard } from "./AccountCard";
import { Button, Card, LevelTag, Meter, Note, SectionTitle } from "./ui";

export function Records(props: {
  events: LearnEvent[];
  onClear: () => void | Promise<void>;
  onStart: (unitId: string, focusSteps: string[]) => void;
  account: AccountState;
}) {
  const { events, onClear, onStart, account } = props;
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirming, setConfirming] = useState(false);

  const tally = useMemo(
    () =>
      tallyMistakes(events).flatMap((t) => {
        const unit = unitById(t.unitId);
        const step = unit && stepOf(unit, t.stepId);
        return unit && step ? [{ ...t, unit, step }] : [];
      }),
    [events],
  );
  const skills = useMemo(() => scoreSkills(events), [events]);
  const recs = useMemo(() => recommend(events).slice(0, 3), [events]);
  const mistakes = tally.reduce((a, t) => a + t.count, 0);
  const units = new Set(events.map((e) => e.unitId)).size;
  // 解説で意味を見た言葉（多い順）。何度も見る言葉は、まだ身についていない言葉
  const terms = useMemo(() => {
    const n = new Map<string, number>();
    for (const e of events) if (e.kind === "term") n.set(e.term, (n.get(e.term) ?? 0) + 1);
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

  const scored = SKILLS.map((s) => ({ skill: s, score: skills.get(s.id) }))
    .filter((x) => x.score)
    .sort((a, b) => a.score!.rate - b.score!.rate);

  return (
    <section className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">マイページ</h1>
        <div className="mt-5">
          <AccountCard account={account} />
        </div>
        <dl className="mt-5 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card py-4 text-center">
          {[
            { label: "記録", value: events.length },
            { label: "つまずき", value: mistakes },
            { label: "単元", value: units },
          ].map((x) => (
            <div key={x.label}>
              <dd className="text-2xl font-bold tabular-nums">{x.value}</dd>
              <dt className="mt-0.5 text-xs text-muted-foreground">{x.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      {events.length === 0 ? (
        <p className="leading-relaxed text-muted-foreground">記録はまだありません。</p>
      ) : (
        <>
          {tally.length > 0 && (
            <Note>
              <p className="text-xs font-semibold text-primary">共通点</p>
              <p className="mt-2 text-[15px] leading-relaxed">{summary}</p>
            </Note>
          )}

          {terms.length > 0 && (
            <div>
              <SectionTitle>解説で調べた言葉</SectionTitle>
              <ul className="flex flex-wrap gap-2">
                {terms.map(([t, c]) => (
                  <li key={t} className="rounded-full bg-accent px-3 py-1 text-sm text-primary">
                    {t}
                    <span className="ml-1.5 text-xs tabular-nums text-muted-foreground">{c}回</span>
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
                          <span className="block text-[15px] font-medium">{unitById(r.unitId)!.title}</span>
                          <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{r.reason}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          )}

          {scored.length > 0 && (
            <div>
              <SectionTitle note="単元をまたいで合計">力ごとの状態</SectionTitle>
              <Card>
                <ul className="space-y-4">
                  {scored.map(({ skill, score }) => (
                    <li key={skill.id}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                        <span>{skill.name}</span>
                        <LevelTag level={score!.level} />
                      </div>
                      <Meter value={score!.rate} level={score!.level} />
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
          <Button tone="plain" onClick={download} disabled={events.length === 0}>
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
          <button onClick={() => setConfirming(true)} className="mt-4 text-xs text-muted-foreground underline-offset-4 hover:text-bad hover:underline">
            記録をすべて消す
          </button>
        )}
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>記録をすべて消しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              {events.length}件の記録が消え、元に戻せません。{account.user && "クラウドに保存した記録も消えます。"}残したいときは、先に書き出してください。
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
