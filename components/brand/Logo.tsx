// タトエバ公式ロゴ（7b 確定版）。図形データは scripts/make-brand.py が PDF から作る mark.json。
// ロゴの決まり：変形・色の入れ替え・影・グラデーションをしない。横組みは高さ24px以上、マーク単体は16px以上。

import { cn } from "@/lib/utils";
import mark from "./mark.json";

const COLORS = {
  // 基本：墨のかっこと付箋、青い点（点＝説明する生徒）
  color: { line: "#2B2A33", dot: "#2F5D9E" },
  // 青やオレンジ、写真の上：白抜き、点は蛍光ペンの黄
  white: { line: "#FFFFFF", dot: "#FFE45C" },
  // 墨1色
  ink: { line: "#2B2A33", dot: "#2B2A33" },
} as const;

export type LogoVariant = keyof typeof COLORS;

export function LogoMark({
  variant = "color",
  className,
  style,
}: {
  variant?: LogoVariant;
  className?: string;
  style?: React.CSSProperties;
}) {
  const c = COLORS[variant];
  return (
    <svg viewBox={mark.viewBox} className={className} style={style} role="img" aria-label="タトエバ">
      <path d={mark.notes} fill={c.line} fillRule="evenodd" />
      <path
        d={mark.brackets}
        fill="none"
        stroke={c.line}
        strokeWidth={mark.bracketWidth}
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
      <circle cx={mark.dot[0]} cy={mark.dot[1]} r={mark.dot[2]} fill={c.dot} />
    </svg>
  );
}

// 「タトエバ」の文字。PDF の字形をアウトラインにしたもの（フォントは読み込まない）
function Wordmark({ fontSize, color }: { fontSize: number; color: string }) {
  const w = mark.wordmark.ja;
  const inkHeight = Number(w.viewBox.split(" ")[3]);
  return (
    <svg viewBox={w.viewBox} style={{ height: fontSize * inkHeight }} aria-hidden="true">
      {w.glyphs.map((g, i) => (
        <path key={i} d={g.d} transform={`matrix(1 0 0 -1 ${g.x} 0)`} fill={color} />
      ))}
    </svg>
  );
}

// 横組み・英字なし（高さ32px以下のヘッダー用）。height はマークの高さ（px）
// 大きさ・すき間は確定版の比率：マークの高さ＝文字の約1.65倍、マークと文字の線のすき間＝文字の約0.78倍
export function Logo({ height = 28, variant = "color", className }: { height?: number; variant?: LogoVariant; className?: string }) {
  const fontSize = height / 1.65;
  return (
    <span className={cn("inline-flex items-center", className)} style={{ gap: fontSize * 0.776 }} role="img" aria-label="タトエバ">
      <LogoMark variant={variant} className="shrink-0" style={{ height }} />
      <Wordmark fontSize={fontSize} color={COLORS[variant].line} />
    </span>
  );
}
