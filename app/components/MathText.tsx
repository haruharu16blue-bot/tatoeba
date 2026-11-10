// 文の中の分数を、縦の分数（分子の下に線、その下に分母）で描く。それ以外の文字はそのまま。
// 読み上げでは「2分の3」と読めるよう、分数ごとに aria-label を付ける。

import { type MathPiece, splitFractions } from "@/lib/mathText";
import { cn } from "@/lib/utils";

export function Frac(props: { num: string; den: string; className?: string }) {
  return (
    <span
      role="math"
      aria-label={`${props.den}分の${props.num}`}
      className={cn(
        "mx-[0.15em] my-[0.15em] inline-flex flex-col items-center align-middle text-[1.05em] leading-[1.2] font-medium tabular-nums",
        props.className,
      )}
    >
      <span aria-hidden className="px-[0.2em]">
        {props.num}
      </span>
      <span aria-hidden className="w-full border-t-[1.5px] border-current px-[0.2em] text-center">
        {props.den}
      </span>
    </span>
  );
}

export function renderPieces(pieces: MathPiece[], keyPrefix = "") {
  return pieces.map((p, i) => (typeof p === "string" ? p : <Frac key={`${keyPrefix}${i}`} num={p.num} den={p.den} />));
}

export function MathText(props: { text: string; className?: string }) {
  const pieces = splitFractions(props.text);
  if (pieces.length === 1 && typeof pieces[0] === "string") {
    return props.className ? <span className={props.className}>{props.text}</span> : <>{props.text}</>;
  }
  return <span className={props.className}>{renderPieces(pieces)}</span>;
}
