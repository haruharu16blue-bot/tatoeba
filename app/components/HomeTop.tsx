"use client";

// ホームの上の部分。
//   ・あいさつと、この1週間の数字（連続日数・解いた問題・説明できた手順）
//   ・続きから（最後に学んだ単元）／今日の復習（間違いが多い手順のある単元、または次のおすすめ）
//   ・はじめての人には、入口を2つ（習ったところを確かめる・答案の写真から）
// 数字はすべて端末（ログイン中はクラウドと同じ）の記録から計算する。

import { ArrowRight, Camera, Flame, History, ListChecks, MessageSquareText, PenLine, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { unitById } from "@/lib/catalog";
import { ago, lastUnit, streak, thisWeek } from "@/lib/engine/activity";
import type { Recommendation } from "@/lib/engine/predict";
import type { LearnEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { stagger } from "./ui";

export function HomeTop(props: {
  events: LearnEvent[];
  name: string | null;
  recs: Recommendation[];
  onStart: (unitId: string, focus?: string[]) => void;
  onScan: () => void;
}) {
  const { events, recs } = props;
  const last = lastUnit(events);
  const lastU = last ? unitById(last.unitId) : undefined;
  const week = thisWeek(events);
  const days = streak(events);
  // 続きと同じ単元を「復習」に出さない
  const review = recs.find((r) => r.unitId !== last?.unitId);
  const hour = new Date().getHours();
  const hello = hour < 11 ? "おはよう" : hour < 18 ? "こんにちは" : "こんばんは";

  return (
    <motion.div variants={stagger.container} initial="hidden" animate="show" className="space-y-3">
      {/* あいさつと、この1週間 */}
      <motion.section
        variants={stagger.item}
        className="relative overflow-hidden rounded-3xl bg-primary px-5 pt-5 pb-4 text-primary-foreground shadow-sm"
      >
        <div aria-hidden className="pointer-events-none absolute -top-10 -right-8 size-40 rounded-full bg-white/10" />
        <div aria-hidden className="pointer-events-none absolute -right-2 bottom-[-3.5rem] size-28 rounded-full bg-white/10" />
        <p className="text-sm opacity-80">
          {hello}
          {props.name ? `、${props.name}さん` : ""}
        </p>
        <p className="mt-0.5 text-xl font-bold">
          {events.length === 0 ? "答えずに、聞き返す。今日から始めよう" : days > 0 ? `${days}日連続で学んでいます` : "今日も少しだけ進めよう"}
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-2">
          <Stat icon={<Flame className="size-4" />} label="連続" value={`${days}日`} />
          <Stat icon={<PenLine className="size-4" />} label="今週 解いた" value={`${week.solved}問`} />
          <Stat icon={<MessageSquareText className="size-4" />} label="今週 説明" value={`${week.explained}手順`} />
        </dl>
      </motion.section>

      {events.length === 0 ? (
        // はじめての人の入口
        <div className="grid grid-cols-2 gap-3">
          <Tile
            icon={<ListChecks className="size-5" />}
            title="習ったところを確かめる"
            sub="式の展開から"
            onClick={() => props.onStart("math-expand")}
          />
          <Tile icon={<Camera className="size-5" />} title="答案の写真から" sub="つまずいた所から始める" onClick={props.onScan} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {lastU && last && (
            <Tile
              icon={<History className="size-5" />}
              label="続きから"
              title={lastU.title}
              sub={`${ago(last.at)}に学習`}
              onClick={() => props.onStart(lastU.id)}
              strong
            />
          )}
          {review ? (
            <Tile
              icon={<RotateCcw className="size-5" />}
              label={review.kind === "review" ? "今日の復習" : "次のおすすめ"}
              title={unitById(review.unitId)!.title}
              sub={review.reason}
              onClick={() => props.onStart(review.unitId, review.focusSteps)}
            />
          ) : (
            <Tile icon={<Camera className="size-5" />} label="答案から" title="テストを撮る" sub="つまずいた所を記録" onClick={props.onScan} />
          )}
        </div>
      )}
    </motion.div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/12 px-3 py-2.5 backdrop-blur-sm">
      <dt className="flex items-center gap-1 text-[11px] opacity-80">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 text-lg font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function Tile(props: { icon: React.ReactNode; label?: string; title: string; sub: string; onClick: () => void; strong?: boolean }) {
  return (
    <motion.button
      variants={stagger.item}
      type="button"
      onClick={props.onClick}
      className={cn(
        "group flex min-h-32 flex-col rounded-2xl border p-4 text-left transition-colors",
        props.strong ? "border-primary/30 bg-accent hover:bg-accent/70" : "border-border bg-card hover:bg-muted/60",
      )}
    >
      <span className="flex items-center justify-between text-primary">
        {props.icon}
        <ArrowRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
      {props.label && <span className="mt-3 text-[11px] font-semibold text-primary">{props.label}</span>}
      <span className={cn("font-bold leading-snug", props.label ? "mt-0.5" : "mt-3")}>{props.title}</span>
      <span className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{props.sub}</span>
    </motion.button>
  );
}
