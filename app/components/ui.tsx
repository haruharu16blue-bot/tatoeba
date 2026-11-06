"use client";

// ノート風の部品。shadcn/ui の部品（Button・Card）に、付箋・はんこ・蛍光ペンの見た目と動きを足したもの

import { motion } from "motion/react";
import { Button as ShadButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Level } from "@/lib/engine/mastery";
import { LEVEL_LABEL } from "@/lib/engine/mastery";
import type { StepStatus, SubjectId } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STATUS_LABEL: Record<StepStatus, string> = { said: "言えた", vague: "あいまい", missing: "まだ" };

// はんこの色（言えた=緑ペン、あいまい=オレンジ、まだ=赤ペン）
const STATUS_STAMP: Record<StepStatus, string> = {
  said: "border-pen-green text-pen-green",
  vague: "border-primary text-primary",
  missing: "border-pen-red/70 text-pen-red/80",
};
const LEVEL_STAMP: Record<Level, string> = {
  untried: "border-muted-foreground/40 text-muted-foreground",
  weak: "border-pen-red text-pen-red",
  shaky: "border-primary text-primary",
  solid: "border-pen-green text-pen-green",
};
// 蛍光ペンの色
const LEVEL_MARKER: Record<Level, string> = {
  untried: "bg-muted-foreground/25",
  weak: "bg-[#ffb3a8]",
  shaky: "bg-marker",
  solid: "bg-[#a8e6bd]",
};

export const SUBJECT_STYLE: Record<SubjectId, { dot: string; tab: string }> = {
  math: { dot: "bg-ink-blue", tab: "bg-[#dbe7f7] text-ink-blue" },
  english: { dot: "bg-[#7a5bb5]", tab: "bg-[#ebe3f7] text-[#5b3f94]" },
  science: { dot: "bg-pen-green", tab: "bg-[#dcf1e4] text-pen-green" },
  japanese: { dot: "bg-pen-red", tab: "bg-[#f9e0dd] text-pen-red" },
  social: { dot: "bg-[#b07a12]", tab: "bg-[#f6ead0] text-[#8a5d00]" },
};

// はんこ。出てくるときに「ポン」と押す動き
function Stamp({ children, className, delay = 0 }: { children: React.ReactNode; className: string; delay?: number }) {
  return (
    <motion.span
      initial={{ scale: 1.8, opacity: 0, rotate: -14 }}
      animate={{ scale: 1, opacity: 1, rotate: -6 }}
      transition={{ type: "spring", stiffness: 500, damping: 22, delay }}
      className={cn(
        "inline-block shrink-0 rounded-md border-2 px-1.5 py-px font-hand text-xs font-semibold leading-tight",
        className,
      )}
    >
      {children}
    </motion.span>
  );
}

export function StatusTag({ status, delay }: { status: StepStatus; delay?: number }) {
  return (
    <Stamp key={status} className={STATUS_STAMP[status]} delay={delay}>
      {STATUS_LABEL[status]}
    </Stamp>
  );
}

export function LevelTag({ level, delay }: { level: Level; delay?: number }) {
  return (
    <Stamp key={level} className={LEVEL_STAMP[level]} delay={delay}>
      {LEVEL_LABEL[level]}
    </Stamp>
  );
}

// 蛍光ペンで引いたような進み具合のバー。左から伸びる
export function Meter({ value, level, delay = 0 }: { value: number; level: Level; delay?: number }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
      <motion.div
        className={cn("h-full rounded-[3px_8px_4px_10px]", LEVEL_MARKER[level])}
        initial={{ width: 0 }}
        animate={{ width: `${Math.round(value * 100)}%` }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay }}
      />
    </div>
  );
}

type Tone = "primary" | "ink" | "plain";

// 大きいボタン。押すと少し沈む
export function Button({
  tone = "ink",
  className,
  children,
  ...rest
}: Omit<React.ComponentProps<typeof ShadButton>, "variant" | "size"> & { tone?: Tone }) {
  const style =
    tone === "primary"
      ? "bg-primary text-primary-foreground shadow-[0_3px_0_#b8560c] hover:bg-primary/90"
      : tone === "ink"
        ? "bg-ink text-white shadow-[0_3px_0_#000] hover:bg-ink/90"
        : "border-input bg-card text-foreground shadow-[0_3px_0_var(--input)] hover:bg-muted";
  return (
    <ShadButton
      {...rest}
      className={cn("h-12 w-full rounded-xl text-base font-bold active:translate-y-[3px] active:shadow-none", style, className)}
    >
      {children}
    </ShadButton>
  );
}

// 紙のカード（shadcn の Card に紙の影を足したもの）
export function Paper({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Card className={cn("gap-0 px-4 py-4 shadow-[0_1px_0_var(--border),0_10px_24px_-16px_rgba(80,50,0,0.35)] ring-border", className)}>
      {children}
    </Card>
  );
}

// 付箋。少し傾けてテープで貼ってある。触ると少し持ち上がる
export function Sticky({
  children,
  className,
  tilt = -1.2,
}: {
  children: React.ReactNode;
  className?: string;
  tilt?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, rotate: tilt * 3 }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      whileHover={{ rotate: 0, y: -2 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      className={cn(
        "tape relative rounded-sm bg-sticky p-5 text-sticky-ink shadow-[0_12px_24px_-14px_rgba(107,82,0,0.6)]",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

// 吹き出し。AI（タトエバ）は手書きの文字、自分は青ペン
export function Bubble({ who, children }: { who: "ai" | "me"; children: React.ReactNode }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className={cn("flex items-end gap-2", who === "me" ? "justify-end" : "justify-start")}
    >
      {who === "ai" && (
        <span className="mb-1 grid size-8 shrink-0 place-items-center rounded-full bg-primary font-hand text-sm font-semibold text-white">
          タ
        </span>
      )}
      <div
        className={cn(
          "max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 leading-relaxed",
          who === "me"
            ? "rounded-br-sm bg-ink-blue text-white"
            : "rounded-bl-sm border border-border bg-card font-hand text-[1.05rem] shadow-sm",
        )}
      >
        {children}
      </div>
    </motion.div>
  );
}

export function BackLink({ onClick, label = "ホームへ" }: { onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} className="mb-4 text-sm text-muted-foreground hover:text-foreground">
      ← {label}
    </button>
  );
}

export function SectionTitle({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-2 border-b border-dashed border-input pb-1">
      <h2 className="font-hand text-base font-semibold text-foreground">{children}</h2>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </div>
  );
}

// 子要素を少しずつ時間差で出す
export const stagger = {
  container: { hidden: {}, show: { transition: { staggerChildren: 0.06 } } },
  item: {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 320, damping: 26 } },
  },
};
