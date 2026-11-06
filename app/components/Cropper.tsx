"use client";

// 写真から、送る範囲（問題の部分）だけを選ぶ。名前の欄などを外してから送れるようにする。
// 指やマウスでなぞって四角を描く。送る前に縮小もする（通信量を減らし、細かい手書きを読み取りにくくする）

import { useEffect, useRef, useState } from "react";
import { Button } from "./ui";

type Rect = { x: number; y: number; w: number; h: number }; // 0〜1 の割合

export async function cropToJpeg(file: File, r: Rect, maxSide = 1600): Promise<{ base64: string; mediaType: "image/jpeg" }> {
  const bmp = await createImageBitmap(file);
  const sx = Math.round(r.x * bmp.width);
  const sy = Math.round(r.y * bmp.height);
  const sw = Math.max(1, Math.round(r.w * bmp.width));
  const sh = Math.max(1, Math.round(r.h * bmp.height));
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  canvas.getContext("2d")!.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return { base64: canvas.toDataURL("image/jpeg", 0.85).split(",")[1], mediaType: "image/jpeg" };
}

export function Cropper({ file, onSend, onCancel }: { file: File; onSend: (r: Rect) => void; onCancel: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [rect, setRect] = useState<Rect>({ x: 0.04, y: 0.04, w: 0.92, h: 0.92 });
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    // 画像の読み込みが終わってから表示する（effect の中で直接 state を変えない）
    const img = new Image();
    img.onload = () => setUrl(u);
    img.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const point = (e: React.PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)) };
  };

  const down = (e: React.PointerEvent) => {
    box.current?.setPointerCapture(e.pointerId);
    start.current = point(e);
  };
  const move = (e: React.PointerEvent) => {
    if (!start.current) return;
    const p = point(e);
    const s = start.current;
    setRect({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
  };
  const up = () => {
    start.current = null;
  };

  const tooSmall = rect.w < 0.05 || rect.h < 0.05;

  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-muted-foreground">送る範囲をなぞって選んでください。名前の欄は入れないでください。</p>
      <div
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        className="relative touch-none overflow-hidden rounded-xl border border-border bg-muted select-none"
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- 端末の中の写真を表示するだけ（最適化は不要）
          <img src={url} alt="選んだ写真" className="pointer-events-none block w-full" draggable={false} />
        ) : (
          <div className="h-48" />
        )}
        <div
          className="pointer-events-none absolute rounded-sm border-2 border-white"
          style={{
            left: `${rect.x * 100}%`,
            top: `${rect.y * 100}%`,
            width: `${rect.w * 100}%`,
            height: `${rect.h * 100}%`,
            boxShadow: "0 0 0 9999px rgba(43, 42, 51, 0.5)",
          }}
        />
      </div>
      <div className="grid grid-cols-[1fr_2fr] gap-2">
        <Button tone="plain" onClick={onCancel}>
          やめる
        </Button>
        <Button onClick={() => onSend(rect)} disabled={!url || tooSmall}>
          この範囲を送る
        </Button>
      </div>
    </div>
  );
}
