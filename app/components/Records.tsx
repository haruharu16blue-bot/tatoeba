"use client";

// 記録と先回り：間違いの共通点から、次に苦手になる所を予測する

import { Download, Trash2, Upload } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Lottie } from "@/components/lottie/Lottie";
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
import { NumberTicker } from "@/components/ui/number-ticker";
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
import { Button, LevelTag, Meter, Paper, SectionTitle, stagger, STATUS_LABEL, Sticky } from "./ui";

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
  const recs = useMemo(() => recommend(events).slice(0, 4), [events]);
  const mistakes = tally.reduce((a, t) => a + t.count, 0);
  const units = new Set(events.map((e) => e.unitId)).size;

  // 文章にするのだけAIに頼む。数はプログラムが数えたものを渡す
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
    toast.success("記録を書き出しました");
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const added = importData(await file.text());
      toast.success(`${added}件の記録を読み込みました`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const recent = [...events].reverse().slice(0, 8);
  const scored = SKILLS.map((s) => ({ skill: s, score: skills.get(s.id) }))
    .filter((x) => x.score)
    .sort((a, b) => a.score!.rate - b.score!.rate);

  return (
    <section className="space-y-7">
      <h1 className="font-hand text-[1.7rem] font-semibold">あなたの記録</h1>

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { label: "記録", value: events.length, color: "text-ink" },
          { label: "つまずき", value: mistakes, color: "text-pen-red" },
          { label: "単元", value: units, color: "text-ink-blue" },
        ].map((x) => (
          <Paper key={x.label} className="px-2 py-3">
            <NumberTicker value={x.value} className={cn("font-hand text-3xl font-semibold", x.color)} />
            <p className="text-xs text-muted-foreground">{x.label}</p>
          </Paper>
        ))}
      </div>

      {events.length === 0 ? (
        <Paper>
          <p className="text-muted-foreground">まだ記録がありません。単元の診断をするか、答案を撮ると記録されます。</p>
        </Paper>
      ) : (
        <>
          {tally.length > 0 && (
            <Paper className="border-l-4 border-l-primary">
              <p className="font-hand text-sm font-semibold text-primary">傾向</p>
              {summary ? (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 leading-relaxed">
                  {summary}
                </motion.p>
              ) : (
                <Lottie name="thinking" size={96} height={32} loop />
              )}
            </Paper>
          )}

          {recs.length > 0 && (
            <div>
              <SectionTitle note="同じ力を使う単元を予測">先回りのおすすめ</SectionTitle>
              <div className="grid gap-5 pt-3 sm:grid-cols-2">
                {recs.map((r, i) => {
                  const unit = unitById(r.unitId)!;
                  return (
                    <Sticky key={r.unitId} tilt={i % 2 === 0 ? -1.2 : 1} className={cn(r.kind === "review" && "bg-[#e3eefc] text-ink-blue")}>
                      <span className="text-[11px] font-bold">{r.kind === "ahead" ? "先回り" : "復習"}</span>
                      <p className="mt-1 font-hand text-lg font-semibold text-ink">{unit.title}</p>
                      <p className="mt-1 text-sm leading-relaxed">{r.reason}</p>
                      <button
                        onClick={() => onStart(r.unitId, r.focusSteps)}
                        className="mt-3 text-sm font-bold text-ink underline decoration-primary decoration-2 underline-offset-4"
                      >
                        この単元をはじめる →
                      </button>
                    </Sticky>
                  );
                })}
              </div>
            </div>
          )}

          {scored.length > 0 && (
            <div>
              <SectionTitle note="単元をまたいで合計">力ごとの状態</SectionTitle>
              <Paper>
                <motion.ul variants={stagger.container} initial="hidden" animate="show" className="space-y-4">
                  {scored.map(({ skill, score }, i) => (
                    <motion.li key={skill.id} variants={stagger.item}>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                        <span>{skill.name}</span>
                        <span className="flex items-center gap-2">
                          {score!.mistakes > 0 && <span className="text-xs text-pen-red">×{score!.mistakes}</span>}
                          <LevelTag level={score!.level} delay={0.2 + i * 0.06} />
                        </span>
                      </div>
                      <Meter value={score!.rate} level={score!.level} delay={0.1 + i * 0.06} />
                    </motion.li>
                  ))}
                </motion.ul>
              </Paper>
            </div>
          )}

          <div>
            <SectionTitle note={`全${events.length}件`}>最近の記録</SectionTitle>
            <Paper className="p-0">
              <ul className="text-sm">
                {recent.map((e) => {
                  const unit = unitById(e.unitId);
                  const st = e.stepId && unit ? stepOf(unit, e.stepId) : undefined;
                  const ok = e.kind === "answer" ? !e.stepId : e.status === "said";
                  const what =
                    e.kind === "answer"
                      ? e.stepId
                        ? `「${st?.text ?? e.stepId}」`
                        : "正解"
                      : `説明「${st?.text ?? e.stepId}」${STATUS_LABEL[e.status]}`;
                  return (
                    <li key={e.id} className="flex items-start gap-3 border-b border-dashed border-border px-4 py-2.5 last:border-0">
                      <span className={cn("font-hand text-lg leading-none font-semibold", ok ? "text-pen-green" : "text-pen-red")}>
                        {ok ? "○" : "×"}
                      </span>
                      <div className="flex-1">
                        <p>{what}</p>
                        <p className="text-xs text-muted-foreground">
                          {unit?.title ?? "（削除された単元）"}・{e.kind === "answer" ? e.source : "対話"}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">{when(e.at)}</span>
                    </li>
                  );
                })}
              </ul>
            </Paper>
          </div>
        </>
      )}

      <div>
        <SectionTitle>記録のバックアップ</SectionTitle>
        <Paper className="space-y-3">
          <p className="text-sm text-muted-foreground">
            記録はこの端末のブラウザだけに保存されています。別の端末に移すときは、書き出したファイルを読み込んでください。
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button tone="plain" onClick={download} disabled={events.length === 0}>
              <Download className="size-4" />
              書き出す
            </Button>
            <Button tone="plain" onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" />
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
            <button onClick={() => setConfirming(true)} className="flex items-center gap-1 text-xs text-pen-red hover:underline">
              <Trash2 className="size-3.5" />
              記録をすべて消す
            </button>
          )}
        </Paper>
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>記録をすべて消しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              {events.length}件の記録が消え、元に戻せません。残したいときは、先に「書き出す」で保存してください。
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
