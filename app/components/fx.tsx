"use client";

// 動きの部品。どれも「動きを減らす」設定（OS の視差効果を減らす）の人には動かさない。
//   FloatingSymbols … 背景に数学の記号がゆっくり漂う（ホームの上のカード）
//   Burst          … 中心から粒がはじける（練習で正解したとき）
//   Confetti       … 紙吹雪が画面の上から降る（説明を全部できたとき）
//   CountUp        … 数字が 0 から数え上がる
//   shake          … まちがえたとき、ぶるっと揺れる

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useMemo } from "react";

// 毎回同じ並びにする乱数（画面を描き直しても位置が飛ばない）
function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ── 漂う記号
const SYMBOLS = ["x²", "√", "π", "Σ", "∫", "+", "×", "÷", "=", "θ", "∞", "y", "%", "△"];

export function FloatingSymbols({ count = 12, seed = 7 }: { count?: number; seed?: number }) {
  const reduce = useReducedMotion();
  const items = useMemo(() => {
    const r = rand(seed);
    return Array.from({ length: count }, (_, i) => ({
      s: SYMBOLS[i % SYMBOLS.length],
      left: r() * 100,
      top: r() * 100,
      size: 14 + r() * 22,
      rot: (r() - 0.5) * 40,
      dur: 6 + r() * 6,
      delay: r() * 3,
      dy: 8 + r() * 14,
      op: 0.1 + r() * 0.16,
    }));
  }, [count, seed]);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {items.map((it, i) => (
        <motion.span
          key={i}
          className="absolute font-serif font-semibold"
          style={{ left: `${it.left}%`, top: `${it.top}%`, fontSize: it.size, opacity: it.op, rotate: it.rot }}
          animate={reduce ? undefined : { y: [0, -it.dy, 0], rotate: [it.rot, it.rot + 8, it.rot] }}
          transition={{ duration: it.dur, delay: it.delay, repeat: Infinity, ease: "easeInOut" }}
        >
          {it.s}
        </motion.span>
      ))}
    </div>
  );
}

// ── はじける粒（親を relative にして、その中心からはじける。trigger が変わるたびに1回）
const BURST_COLORS = ["bg-good", "bg-primary", "bg-amber-400", "bg-sky-400"];

export function Burst({ trigger, count = 14 }: { trigger: number | string; count?: number }) {
  const reduce = useReducedMotion();
  const parts = useMemo(() => {
    const r = rand(typeof trigger === "number" ? trigger + 3 : trigger.length + 11);
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + r() * 0.4;
      const d = 34 + r() * 30;
      return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 4 + r() * 5, c: BURST_COLORS[i % BURST_COLORS.length] };
    });
  }, [trigger, count]);
  if (reduce) return null;
  return (
    <span aria-hidden key={trigger} className="pointer-events-none absolute top-1/2 left-1/2">
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className={`absolute rounded-full ${p.c}`}
          style={{ width: p.s, height: p.s, marginLeft: -p.s / 2, marginTop: -p.s / 2 }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.x, y: p.y, opacity: 0, scale: 0.4 }}
          transition={{ duration: 0.7, ease: [0.2, 0.8, 0.3, 1] }}
        />
      ))}
    </span>
  );
}

// ── 紙吹雪（画面全体。show の間だけ）
const CONFETTI_COLORS = ["#2f5d9e", "#3fa66b", "#f2b233", "#e2574c", "#7cc4f4", "#b48ee8"];

export function Confetti({ show, count = 70 }: { show: boolean; count?: number }) {
  const reduce = useReducedMotion();
  const pieces = useMemo(() => {
    const r = rand(42);
    return Array.from({ length: count }, (_, i) => ({
      left: r() * 100,
      w: 6 + r() * 6,
      h: 8 + r() * 10,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      delay: r() * 0.6,
      dur: 2.2 + r() * 1.6,
      drift: (r() - 0.5) * 160,
      spin: (r() - 0.5) * 720,
      round: r() < 0.3,
    }));
  }, [count]);
  if (!show || reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          className="absolute top-0"
          style={{ left: `${p.left}%`, width: p.w, height: p.round ? p.w : p.h, background: p.color, borderRadius: p.round ? "50%" : 2 }}
          initial={{ y: -40, x: 0, rotate: 0, opacity: 1 }}
          animate={{ y: "105vh", x: p.drift, rotate: p.spin, opacity: [1, 1, 0.8, 0] }}
          transition={{ duration: p.dur, delay: p.delay, ease: "easeIn" }}
        />
      ))}
    </div>
  );
}

// ── 数え上がる数字
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, (v) => `${Math.round(v)}${suffix}`);
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration: 0.9, ease: "easeOut" });
    return () => c.stop();
  }, [value, reduce, mv]);
  return <motion.span>{text}</motion.span>;
}

// ── まちがえたときの揺れ（motion の animate にそのまま渡す）
// 選択肢の「出てくる動き」（透明→表示）を上書きしても消えないよう、見える状態も一緒に指定する
export const shake = { x: [0, -8, 8, -6, 6, -3, 3, 0], opacity: 1, y: 0, transition: { duration: 0.45 } };
// 正解のときの弾み
export const pop = { scale: [1, 1.04, 1], opacity: 1, y: 0, transition: { duration: 0.35 } };
