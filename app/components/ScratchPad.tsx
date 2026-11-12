"use client";

// 問題を解きながら書けるメモ（計算用紙）。右下の「メモ」を押すと開く。
//   ・手書き：指やペン・マウスで方眼の上に書ける。消しゴムと「全部消す」
//   ・文字：キーボードで書ける
// 書いたものは、この単元を開いている間は残る（閉じても・次の問題に進んでも消えない）。記録やAIには送らない。
// 閉じているときも部品は消さずに隠すだけにして、手書きを残す。

import { Eraser, NotebookPen, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Tool = "pen" | "eraser";

export function ScratchPad(props: { show: boolean }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"draw" | "text">("draw");
  const [tool, setTool] = useState<Tool>("pen");
  const [text, setText] = useState("");
  const [used, setUsed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ x: number; y: number } | null>(null);

  // 画面の大きさに合わせて、くっきり書けるように画素を細かくする（最初に開いたとき）
  useEffect(() => {
    const c = canvas.current;
    if (!open || mode !== "draw" || !c || c.dataset.ready) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    c.getContext("2d")?.scale(dpr, dpr);
    c.dataset.ready = "1";
  }, [open, mode]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const line = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = getComputedStyle(canvas.current!).color;
    ctx.lineWidth = tool === "eraser" ? 22 : 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };
  const clear = () => {
    const c = canvas.current;
    if (mode === "text") setText("");
    else if (c) c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  };

  return (
    <>
      {/* 開くボタン（右下）。書いたものがあれば印を付ける */}
      {props.show && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="メモを開く"
          className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-medium shadow-lg transition-transform hover:scale-[1.03] lg:right-8 lg:bottom-8"
        >
          <NotebookPen className="size-4 text-primary" />
          メモ
          {(used || text) && <span className="size-1.5 rounded-full bg-primary" aria-label="書いたものあり" />}
        </button>
      )}

      {/* メモの紙。後ろの問題が見えるように、画面の下半分（広い画面は右下）だけに出す */}
      <div
        role="dialog"
        aria-label="メモ"
        hidden={!open}
        className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl rounded-t-3xl border border-border bg-background pb-[env(safe-area-inset-bottom)] shadow-2xl lg:inset-x-auto lg:right-8 lg:bottom-8 lg:w-[420px] lg:rounded-3xl"
      >
        <div className="flex items-center gap-1 border-b border-border px-3 py-2">
          <div className="flex rounded-full bg-muted p-0.5 text-xs font-medium">
            {(["draw", "text"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={cn("rounded-full px-3 py-1 transition-colors", mode === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground")}
              >
                {m === "draw" ? "手書き" : "文字"}
              </button>
            ))}
          </div>
          {mode === "draw" && (
            <>
              <IconButton label="ペン" active={tool === "pen"} onClick={() => setTool("pen")}>
                <Pencil className="size-4" />
              </IconButton>
              <IconButton label="消しゴム" active={tool === "eraser"} onClick={() => setTool("eraser")}>
                <Eraser className="size-4" />
              </IconButton>
            </>
          )}
          <span className="flex-1" />
          <IconButton label="全部消す" onClick={clear}>
            <Trash2 className="size-4" />
          </IconButton>
          <IconButton label="メモを閉じる" onClick={() => setOpen(false)}>
            <X className="size-5" />
          </IconButton>
        </div>

        <div className="p-3">
          {/* 手書き：方眼の上に書く。指で書いても画面がスクロールしないように touch-action を止める */}
          <canvas
            ref={canvas}
            hidden={mode !== "draw"}
            className="block h-[38vh] max-h-80 w-full touch-none rounded-xl border border-border bg-card text-foreground [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:20px_20px] lg:h-72"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drawing.current = pos(e);
              line(drawing.current, { x: drawing.current.x + 0.01, y: drawing.current.y });
              setUsed(true);
            }}
            onPointerMove={(e) => {
              if (!drawing.current) return;
              const p = pos(e);
              line(drawing.current, p);
              drawing.current = p;
            }}
            onPointerUp={() => (drawing.current = null)}
            onPointerCancel={() => (drawing.current = null)}
          />
          {mode === "text" && (
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="計算や考えたことを書いておけます（記録には残りません）"
              className="block h-[38vh] max-h-80 w-full resize-none rounded-xl border border-border bg-card px-3 py-2.5 text-[15px] leading-relaxed outline-none focus:border-primary/60 lg:h-72"
            />
          )}
          <p className="mt-2 text-xs text-muted-foreground">この単元を開いている間は残ります。記録やAIには送りません。</p>
        </div>
      </div>
    </>
  );
}

function IconButton(props: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-label={props.label}
      title={props.label}
      aria-pressed={props.active}
      className={cn(
        "grid size-9 place-items-center rounded-full transition-colors",
        props.active ? "bg-accent text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {props.children}
    </button>
  );
}
