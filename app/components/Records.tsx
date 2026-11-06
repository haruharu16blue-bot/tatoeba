"use client";

// 記録：間違いの共通点と、次に練習するとよい単元

import { ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { ai } from "@/lib/ai";
import { stepOf, unitById } from "@/lib/catalog";
import { scoreSkills } from "@/lib/engine/mastery";
import { recommend } from "@/lib/engine/predict";
import { tallyMistakes } from "@/lib/engine/tally";
import { offlineTrend } from "@/lib/offline";
import { SKILLS, skillById } from "@/lib/skills";
import { exportData, importData } from "@/lib/store";
import type { LearnEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, Card, LevelTag, Meter, Note, SectionTitle, STATUS_LABEL, Typing } from "./ui";

const when = (at: number) => {
  const d = new Date(at);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export function Records(props: {
  events: LearnEvent[];
  aiReady: boolean | null;
  onClear: () => void;
  onOffline: () => void;
  onStart: (unitId: string, focusSteps: string[]) => void;
}) {
  const { events, aiReady, onClear, onOffline, onStart } = props;
  const fileRef = useRef<HTMLInputElement>(null);
  const [summary, setSummary] = useState<string | null>(null);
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

  // 文章にするところだけAIに任せる。数はプログラムが数えたものを渡す
  const trendReq = useMemo(
    () => ({
      tally: tally.slice(0, 10).map((r) => ({
        unitTitle: r.unit.title,
        stepText: r.step.text,
        skillName: skillById(r.step.skill)?.name ?? "",
        count: r.count,
      })),
    }),
    [tally],
  );
  useEffect(() => {
    let alive = true;
    const fallback = () => alive && setSummary(offlineTrend(trendReq));
    if (aiReady === false || trendReq.tally.length === 0) {
      Promise.resolve().then(fallback);
    } else {
      ai.trend(trendReq)
        .then((res) => {
          if (!res) onOffline();
          if (alive) setSummary(res?.summary ?? offlineTrend(trendReq));
        })
        .catch(fallback);
    }
    return () => {
      alive = false;
    };
  }, [trendReq, aiReady, onOffline]);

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

  const recent = [...events].reverse().slice(0, 8);
  const scored = SKILLS.map((s) => ({ skill: s, score: skills.get(s.id) }))
    .filter((x) => x.score)
    .sort((a, b) => a.score!.rate - b.score!.rate);

  return (
    <section className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">記録</h1>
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
              <div className="mt-2 text-[15px] leading-relaxed">{summary ?? <Typing />}</div>
            </Note>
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

          <div>
            <SectionTitle note={`全${events.length}件`}>最近の記録</SectionTitle>
            <Card className="p-0">
              <ul className="divide-y divide-border text-sm">
                {recent.map((e) => {
                  const unit = unitById(e.unitId);
                  const st = e.stepId && unit ? stepOf(unit, e.stepId) : undefined;
                  const ok = e.kind === "answer" ? !e.stepId : e.status === "said";
                  const what =
                    e.kind === "answer"
                      ? e.stepId
                        ? (st?.text ?? e.stepId)
                        : "正解"
                      : `${st?.text ?? e.stepId}（${STATUS_LABEL[e.status]}）`;
                  return (
                    <li key={e.id} className="flex items-start gap-3 px-5 py-3">
                      <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", ok ? "bg-good" : "bg-bad")} />
                      <div className="flex-1">
                        <p>{what}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {unit?.title ?? "（削除された単元）"}・{e.kind === "answer" ? e.source : "説明"}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{when(e.at)}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>
        </>
      )}

      <div>
        <SectionTitle>バックアップ</SectionTitle>
        <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
          記録はこの端末に保存されます。別の端末へ移すときは、書き出したファイルを読み込んでください。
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
              {events.length}件の記録が消え、元に戻せません。残したいときは、先に書き出してください。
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
