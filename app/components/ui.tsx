"use client";

// 画面で使い回す部品。飾りは控えめにし、色は公式ロゴ（墨・青・生成り）に合わせる

import { motion } from "motion/react";
import { LogoMark } from "@/components/brand/Logo";
import { Button as ShadButton } from "@/components/ui/button";
import { STAGE_LABEL, type Stage } from "@/lib/engine/ladder";
import type { StepStatus, SubjectId } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STATUS_LABEL: Record<StepStatus, string> = { said: "言えた", vague: "あいまい", missing: "まだ" };

const STATUS_STYLE: Record<StepStatus, string> = {
  said: "bg-good/10 text-good",
  vague: "bg-marker/40 text-ink",
  missing: "bg-muted text-muted-foreground",
};
// はしごの段階の色：まちがえ中は赤、解けるは青、説明できるは緑
const STAGE_STYLE: Record<Stage, { tag: string; bar: string }> = {
  untried: { tag: "bg-muted text-muted-foreground", bar: "bg-input" },
  missed: { tag: "bg-bad/10 text-bad", bar: "bg-bad/70" },
  solving: { tag: "bg-accent text-primary", bar: "bg-primary/70" },
  explained: { tag: "bg-good/10 text-good", bar: "bg-good" },
};

export const SUBJECT_DOT: Record<SubjectId, string> = {
  math: "bg-ink-blue",
  english: "bg-[#7b6aa8]",
  science: "bg-good",
  japanese: "bg-bad",
  social: "bg-[#a8822e]",
  information: "bg-[#2e8a8a]",
};

const tagClass = "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium";

// 状態が変わるたびに、ぽんと出る（「言えた」になった瞬間がわかるように）
export function StatusTag({ status }: { status: StepStatus }) {
  return (
    <motion.span
      key={status}
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 18 }}
      className={cn(tagClass, STATUS_STYLE[status])}
    >
      {STATUS_LABEL[status]}
    </motion.span>
  );
}

export function StageTag({ stage }: { stage: Stage }) {
  return <span className={cn(tagClass, "shrink-0", STAGE_STYLE[stage].tag)}>{STAGE_LABEL[stage]}</span>;
}

// 進み具合の細い棒。左から伸びる
export function Meter({ value, stage }: { value: number; stage: Stage }) {
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
      <motion.div
        className={cn("h-full rounded-full", STAGE_STYLE[stage].bar)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.round(value * 100)}%` }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

type Tone = "primary" | "ink" | "plain";

export function Button({
  tone = "primary",
  className,
  children,
  ...rest
}: Omit<React.ComponentProps<typeof ShadButton>, "variant" | "size"> & { tone?: Tone }) {
  const style =
    tone === "primary"
      ? "bg-primary text-primary-foreground hover:bg-primary/90"
      : tone === "ink"
        ? "bg-ink text-white hover:bg-ink/90"
        : "border-input bg-card text-foreground hover:bg-muted";
  return (
    <ShadButton {...rest} className={cn("h-12 w-full rounded-xl text-[15px] font-semibold", style, className)}>
      {children}
    </ShadButton>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-2xl border border-border bg-card p-5", className)}>{children}</div>;
}

// 補足・おすすめの囲み
export function Note({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-2xl bg-accent p-5 text-foreground", className)}>{children}</div>;
}

export function Bubble({ who, children }: { who: "app" | "me"; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn("flex items-end gap-2.5", who === "me" ? "justify-end" : "justify-start")}
    >
      {who === "app" && (
        <span className="mb-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card">
          <LogoMark className="h-4" />
        </span>
      )}
      <div
        className={cn(
          "max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed",
          who === "me" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md border border-border bg-card",
        )}
      >
        {children}
      </div>
    </motion.div>
  );
}

// 返事を待っている間の点
export function Typing() {
  return (
    <span className="flex h-5 items-center gap-1" aria-label="考え中">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-muted-foreground"
          animate={{ opacity: [0.25, 1, 0.25] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}

export function BackLink({ onClick, label = "もどる" }: { onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} className="mb-6 text-sm text-muted-foreground transition-colors hover:text-foreground">
      ← {label}
    </button>
  );
}

export function SectionTitle({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-2">
      <h2 className="text-sm font-semibold text-muted-foreground">{children}</h2>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </div>
  );
}

// 画面の切り替え・リストの出方（控えめ）
export const fade = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.2, ease: "easeOut" as const },
};

export const stagger = {
  container: { hidden: {}, show: { transition: { staggerChildren: 0.04 } } },
  item: { hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0, transition: { duration: 0.2 } } },
};
