"use client";

// 説明を書く入力欄。文字・書き出しのことば・声の入力・送るを、1つの枠にまとめる。
//   ┌──────────────────────────────┐
//   │ 入力欄（聞き取り中の文もここに出る）        │
//   ├──────────────────────────────┤
//   │ x ² √ π ± × ÷ = …（「式」を押したときだけ）│
//   ├──────────────────────────────┤
//   │ まず、 次に、 最後に、 …  式  🎤  ➤ │
//   └──────────────────────────────┘
// 数式の記号は、押すとカーソルの位置に入る（入力欄からフォーカスを外さないので、スマホのキーボードも閉じない）。

import { Mic, Send, Square } from "lucide-react";
import { useRef, useState } from "react";
import { appendSpoken, useSpeech } from "@/lib/speech";
import { cn } from "@/lib/utils";

const STARTERS = [
  "まず、",
  "次に、",
  "最後に、",
  "なぜなら、",
  "気をつけるのは、",
];
// どの単元でも使う数式の記号（単元ごとの記号は extraKeys で足す）
const MATH_KEYS = [
  "x",
  "y",
  "²",
  "³",
  "√",
  "π",
  "±",
  "+",
  "−",
  "×",
  "÷",
  "=",
  "≠",
  "<",
  ">",
  "≦",
  "≧",
  "(",
  ")",
  "/",
  "→",
  "θ",
  "°",
];

export function Composer(props: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  sending: boolean;
  remaining: number;
  placeholder: string;
  // この問題で使う記号（カード入力と同じもの）。数式の記号の先頭に足す。undefined なら「式」ボタンを出さない
  extraKeys?: string[];
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [mathOpen, setMathOpen] = useState(false);
  const keys = [
    ...new Set([
      ...(props.extraKeys ?? []).filter((k) => k !== "^"),
      ...MATH_KEYS,
    ]),
  ];
  // カーソルの位置に記号を入れ、カーソルを記号のうしろへ動かす
  const insert = (k: string) => {
    const el = ref.current;
    const v = props.value;
    const at = el ? el.selectionStart : v.length;
    const end = el ? el.selectionEnd : v.length;
    props.onChange(v.slice(0, at) + k + v.slice(end));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(at + k.length, at + k.length);
    });
  };
  const speech = useSpeech((t) => props.onChange(appendSpoken(props.value, t)));
  const shown =
    speech.listening && speech.interim
      ? appendSpoken(props.value, speech.interim)
      : props.value;
  const canSend =
    !props.sending && !speech.listening && props.value.trim().length > 0;

  return (
    <div className="space-y-1.5">
      <div
        className={cn(
          "overflow-hidden rounded-2xl border bg-card transition-colors focus-within:border-primary/60",
          speech.listening ? "border-bad/40" : "border-border",
        )}
      >
        <textarea
          ref={ref}
          value={shown}
          readOnly={speech.listening}
          onChange={(e) => props.onChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter は改行、Shift + Enter で送る（漢字の変換を確定する Enter では送らない）
            if (e.key === "Enter" && e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (canSend) props.onSend();
            }
          }}
          rows={4}
          maxLength={1000}
          placeholder={
            speech.listening ? "聞き取っています…" : props.placeholder
          }
          className="block w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground"
        />
        {mathOpen && props.extraKeys && (
          <div
            className="flex flex-wrap gap-1.5 border-t border-border/70 px-2.5 py-2"
            aria-label="数式の記号"
          >
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                disabled={speech.listening}
                // 押してもフォーカスを入力欄に残す（スマホのキーボードが閉じないように）
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => insert(k)}
                aria-label={`${k} を入れる`}
                className="grid h-9 min-w-9 place-items-center rounded-lg border border-border bg-background px-2 text-[15px] font-medium transition-colors hover:border-primary/40 hover:bg-accent hover:text-primary disabled:opacity-40"
              >
                {k}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2 px-2.5 pb-2.5">
          {/* 書き出しのことば：押すと入力欄に足される */}
          <div className="-mx-1 flex flex-1 gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
            {STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={speech.listening}
                onClick={() => props.onChange(appendSpoken(props.value, s))}
                className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-primary disabled:opacity-40"
              >
                {s}
              </button>
            ))}
          </div>
          {props.extraKeys && (
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setMathOpen((o) => !o)}
              aria-pressed={mathOpen}
              aria-label="数式の記号を出す"
              title="数式の記号を出す"
              className={cn(
                "grid h-9 shrink-0 place-items-center rounded-full px-2.5 text-sm font-semibold transition-colors",
                mathOpen
                  ? "bg-accent text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              式
            </button>
          )}
          {speech.supported && (
            <button
              type="button"
              onClick={speech.toggle}
              aria-pressed={speech.listening}
              aria-label={speech.listening ? "話し終えた" : "声で入力する"}
              title={speech.listening ? "話し終えたら押す" : "声で入力する"}
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-full transition-colors",
                speech.listening
                  ? "animate-pulse bg-bad text-white"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {speech.listening ? (
                <Square className="size-3.5 fill-current" />
              ) : (
                <Mic className="size-[18px]" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={props.onSend}
            disabled={!canSend}
            aria-label="送る"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-30"
          >
            <Send className="size-4" />
          </button>
        </div>
      </div>
      <p
        className={cn(
          "px-1 text-xs",
          speech.error ? "text-bad" : "text-muted-foreground",
        )}
      >
        {speech.error ??
          (speech.listening
            ? "話し終えたら ■ を押してください"
            : `あと${props.remaining}回やりとりできます（Shift + Enter で送る）`)}
      </p>
    </div>
  );
}
