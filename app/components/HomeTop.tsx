"use client";

// ホームの上の部分。
//   ・あいさつと、この1週間の数字（連続日数・解いた問題・説明できた手順）。「今週 解いた」を押すと解いた問題の一覧
//   ・続きから（最後に学んだ単元）／今日の復習（間違いが多い手順のある単元、または次のおすすめ）
//   ・はじめての人には、入口を2つ（習ったところを確かめる・答案の写真から）
// 数字はすべて端末（ログイン中はクラウドと同じ）の記録から計算する。

import {
  ArrowRight,
  Camera,
  ChevronRight,
  Flame,
  History,
  ListChecks,
  MessageSquareText,
  PenLine,
  RotateCcw,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { unitById } from "@/lib/catalog";
import { ago, lastUnit, streak, thisWeek } from "@/lib/engine/activity";
import type { Recommendation } from "@/lib/engine/predict";
import type { LearnEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CountUp, FloatingSymbols } from "./fx";
import { stagger } from "./ui";
import { WeekSolved } from "./WeekSolved";

export function HomeTop(props: {
  events: LearnEvent[];
  name: string | null;
  recs: Recommendation[];
  onStart: (unitId: string, focus?: string[]) => void;
  onScan: () => void;
}) {
  const { events, recs } = props;
  // 「動きを減らす」設定の人には、ずっと動き続けるものを止める
  const reduce = useReducedMotion();
  const last = lastUnit(events);
  const lastU = last ? unitById(last.unitId) : undefined;
  const week = thisWeek(events);
  const [listOpen, setListOpen] = useState(false);
  const days = streak(events);
  // 続きと同じ単元を「復習」に出さない
  const review = recs.find((r) => r.unitId !== last?.unitId);
  const hour = new Date().getHours();
  const hello =
    hour < 11 ? "おはよう" : hour < 18 ? "こんにちは" : "こんばんは";

  return (
    <motion.div
      variants={stagger.container}
      initial="hidden"
      animate="show"
      className="space-y-3 lg:grid lg:grid-cols-[3fr_2fr] lg:gap-4 lg:space-y-0"
    >
      {/* あいさつと、この1週間 */}
      <motion.section
        variants={stagger.item}
        className="relative overflow-hidden rounded-3xl bg-primary px-5 pt-5 pb-4 text-primary-foreground shadow-sm"
      >
        {/* ゆっくり動く丸と、漂う数学の記号 */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute -top-10 -right-8 size-40 rounded-full bg-white/10"
          animate={reduce ? undefined : { scale: [1, 1.08, 1], x: [0, -6, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          aria-hidden
          className="pointer-events-none absolute -right-2 bottom-[-3.5rem] size-28 rounded-full bg-white/10"
          animate={reduce ? undefined : { scale: [1, 1.12, 1], y: [0, -6, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        />
        <FloatingSymbols />
        <p className="relative text-sm opacity-80">
          {hello}
          {props.name ? `、${props.name}さん` : ""}
        </p>
        <p className="relative mt-0.5 text-xl font-bold">
          {events.length === 0
            ? "答えずに、聞き返す。今日から始めよう"
            : days > 0
              ? `${days}日連続で学んでいます`
              : "今日も少しだけ進めよう"}
        </p>
        <dl className="relative mt-4 grid grid-cols-3 gap-2">
          <Stat
            icon={
              // 続いている日は、炎がゆらめく
              <motion.span
                className="inline-flex"
                animate={
                  days > 0 && !reduce
                    ? { scale: [1, 1.25, 1], rotate: [0, -8, 6, 0] }
                    : undefined
                }
                transition={{
                  duration: 1.6,
                  repeat: Infinity,
                  repeatDelay: 1.2,
                }}
              >
                <Flame className={cn("size-4", days > 0 && "text-amber-300")} />
              </motion.span>
            }
            label="連続"
            value={days}
            suffix="日"
          />
          <Stat
            icon={<PenLine className="size-4" />}
            label="今週 解いた"
            value={week.solved}
            suffix="問"
            onClick={() => setListOpen(true)}
          />
          <Stat
            icon={<MessageSquareText className="size-4" />}
            label="今週 説明"
            value={week.explained}
            suffix="手順"
          />
        </dl>
      </motion.section>
      <WeekSolved open={listOpen} onClose={() => setListOpen(false)} events={events} onStart={props.onStart} />

      {events.length === 0 ? (
        // はじめての人の入口
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:grid-rows-2">
          <Tile
            icon={<ListChecks className="size-5" />}
            title="習ったところを確かめる"
            sub="式の展開から"
            onClick={() => props.onStart("math-expand")}
          />
          <Tile
            icon={<Camera className="size-5" />}
            title="答案の写真から"
            sub="まちがえた所から始める"
            onClick={props.onScan}
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:grid-rows-2">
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
            <Tile
              icon={<Camera className="size-5" />}
              label="答案から"
              title="テストを撮る"
              sub="まちがえた所を記録"
              onClick={props.onScan}
            />
          )}
        </div>
      )}
    </motion.div>
  );
}

function Stat({
  icon,
  label,
  value,
  suffix,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  suffix: string;
  // あれば押せる（一覧を開く）
  onClick?: () => void;
}) {
  const body = (
    <>
      <dt className="flex items-center gap-1 text-[11px] opacity-80">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 flex items-center justify-between text-lg font-bold tabular-nums">
        <CountUp value={value} suffix={suffix} />
        {onClick && <ChevronRight className="size-4 opacity-70" />}
      </dd>
    </>
  );
  if (!onClick) return <div className="rounded-2xl bg-white/12 px-3 py-2.5 backdrop-blur-sm">{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} ${value}${suffix}（一覧を見る）`}
      className="rounded-2xl bg-white/12 px-3 py-2.5 text-left backdrop-blur-sm transition-colors hover:bg-white/20 active:scale-[0.98]"
    >
      {body}
    </button>
  );
}

function Tile(props: {
  icon: React.ReactNode;
  label?: string;
  title: string;
  sub: string;
  onClick: () => void;
  strong?: boolean;
}) {
  return (
    <motion.button
      variants={stagger.item}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.97 }}
      type="button"
      onClick={props.onClick}
      className={cn(
        "group flex min-h-32 flex-col rounded-2xl border p-4 text-left transition-colors lg:min-h-0",
        props.strong
          ? "border-primary/30 bg-accent hover:bg-accent/70"
          : "border-border bg-card hover:bg-muted/60",
      )}
    >
      <span className="flex items-center justify-between text-primary">
        <span className="transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110">
          {props.icon}
        </span>
        <ArrowRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
      {props.label && (
        <span className="mt-3 text-[11px] font-semibold text-primary">
          {props.label}
        </span>
      )}
      <span
        className={cn(
          "font-bold leading-snug",
          props.label ? "mt-0.5" : "mt-3",
        )}
      >
        {props.title}
      </span>
      <span className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
        {props.sub}
      </span>
    </motion.button>
  );
}
