"use client";

// 問題の図を描く（lib/figure.ts の部品を SVG にする）。
// 数学の座標（y 上向き）を画面の座標に直し、枠に収まるように縮める。文字は画面のピクセルでずらして置く。

import { useId } from "react";
import type { Figure, FigItem, Pt } from "@/lib/figure";
import { cn } from "@/lib/utils";

const W = 320;
const PAD = 30;

function bounds(f: Figure) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const take = (p: Pt) => {
    x0 = Math.min(x0, p[0]);
    y0 = Math.min(y0, p[1]);
    x1 = Math.max(x1, p[0]);
    y1 = Math.max(y1, p[1]);
  };
  for (const it of f.items) {
    if (it.t === "line" || it.t === "fill") it.pts.forEach(take);
    else if (it.t === "circle") {
      take([it.c[0] - it.r, it.c[1] - it.r]);
      take([it.c[0] + it.r, it.c[1] + it.r]);
    } else if (it.t === "dot") take(it.at);
    else if (it.t === "arrow") {
      take(it.from);
      take(it.to);
    }
  }
  if (f.axes) {
    take([0, 0]);
    // 軸の先に少し余白
    const mx = (x1 - x0) * 0.12 || 1;
    const my = (y1 - y0) * 0.12 || 1;
    [x0, x1, y0, y1] = [x0 - mx, x1 + mx, y0 - my, y1 + my];
  }
  return { x0, y0, x1, y1 };
}

export function FigureView({ figure, className }: { figure: Figure; className?: string }) {
  const id = useId().replace(/:/g, "");
  const b = bounds(figure);
  const dx = b.x1 - b.x0 || 1;
  const dy = b.y1 - b.y0 || 1;
  const equal = figure.aspect !== "free";
  const sx = (W - 2 * PAD) / dx;
  const sy0 = equal ? sx : 180 / dy;
  // 図形は縦長になりすぎないよう、高さに上限
  const s = equal ? Math.min(sx, 220 / dy) : sx;
  const ky = equal ? s : sy0;
  const H = dy * ky + 2 * PAD;
  const offX = (W - dx * s) / 2;
  const X = (x: number) => offX + (x - b.x0) * s;
  const Y = (y: number) => H - PAD - (y - b.y0) * ky;
  const P = (p: Pt) => `${X(p[0])},${Y(p[1])}`;

  const draw = (it: FigItem, i: number) => {
    switch (it.t) {
      case "line":
        return it.closed ? (
          <polygon key={i} points={it.pts.map(P).join(" ")} className="fill-none stroke-foreground" strokeWidth={1.6} strokeLinejoin="round" />
        ) : (
          <polyline
            key={i}
            points={it.pts.map(P).join(" ")}
            className={cn("fill-none", it.muted ? "stroke-muted-foreground" : "stroke-foreground")}
            strokeWidth={1.6}
            strokeDasharray={it.dash ? "5 4" : undefined}
            strokeLinejoin="round"
          />
        );
      case "fill":
        return <polygon key={i} points={it.pts.map(P).join(" ")} className="fill-primary/20 stroke-none" />;
      case "circle":
        return <ellipse key={i} cx={X(it.c[0])} cy={Y(it.c[1])} rx={it.r * s} ry={it.r * ky} className="fill-none stroke-foreground" strokeWidth={1.6} />;
      case "dot":
        return <circle key={i} cx={X(it.at[0])} cy={Y(it.at[1])} r={2.6} className="fill-foreground" />;
      case "arrow":
        return (
          <line
            key={i}
            x1={X(it.from[0])}
            y1={Y(it.from[1])}
            x2={X(it.to[0])}
            y2={Y(it.to[1])}
            className="stroke-primary"
            strokeWidth={2}
            markerEnd={`url(#${id}-arrow)`}
          />
        );
      case "label": {
        const [ux, uy] = it.dir ?? [0, 0];
        const off = it.off ?? 0;
        const x = X(it.at[0]) + ux * off;
        const y = Y(it.at[1]) - uy * off;
        const anchor = ux > 0.35 ? "start" : ux < -0.35 ? "end" : "middle";
        return (
          <text
            key={i}
            x={x}
            y={y}
            textAnchor={anchor}
            dominantBaseline="central"
            className={cn("text-[13px]", it.ask ? "fill-primary font-bold" : "fill-foreground")}
          >
            {it.text}
          </text>
        );
      }
      case "angle": {
        const cx = X(it.at[0]);
        const cy = Y(it.at[1]);
        const ang = (p: Pt) => Math.atan2(Y(p[1]) - cy, X(p[0]) - cx);
        const a1 = ang(it.a);
        const a2 = ang(it.b);
        if (it.right) {
          const r = 9;
          const u = [Math.cos(a1) * r, Math.sin(a1) * r];
          const v = [Math.cos(a2) * r, Math.sin(a2) * r];
          return (
            <polyline
              key={i}
              points={`${cx + u[0]},${cy + u[1]} ${cx + u[0] + v[0]},${cy + u[1] + v[1]} ${cx + v[0]},${cy + v[1]}`}
              className="fill-none stroke-foreground"
              strokeWidth={1.2}
            />
          );
        }
        let d = a2 - a1;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        const arcs = Math.max(1, it.marks ?? 1);
        return (
          <g key={i}>
            {Array.from({ length: arcs }, (_, k) => {
              const r = 15 + k * 4;
              return (
                <path
                  key={k}
                  d={`M ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r} A ${r} ${r} 0 0 ${d > 0 ? 1 : 0} ${cx + Math.cos(a1 + d) * r} ${cy + Math.sin(a1 + d) * r}`}
                  className={cn("fill-none", it.marks ? "stroke-primary" : "stroke-foreground")}
                  strokeWidth={1.2}
                />
              );
            })}
          </g>
        );
      }
    }
  };

  return (
    <figure className={cn("mx-auto w-full max-w-[320px]", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="問題の図">
        <defs>
          <marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="fill-primary" />
          </marker>
          <marker id={`${id}-axis`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="fill-muted-foreground" />
          </marker>
        </defs>
        {figure.axes && (
          <g className="stroke-muted-foreground" strokeWidth={1}>
            <line x1={X(b.x0)} y1={Y(0)} x2={X(b.x1)} y2={Y(0)} markerEnd={`url(#${id}-axis)`} />
            <line x1={X(0)} y1={Y(b.y0)} x2={X(0)} y2={Y(b.y1)} markerEnd={`url(#${id}-axis)`} />
            <text x={X(b.x1) - 2} y={Y(0) + 14} textAnchor="end" className="fill-muted-foreground stroke-none text-[12px] italic">
              x
            </text>
            <text x={X(0) + 8} y={Y(b.y1) + 8} className="fill-muted-foreground stroke-none text-[12px] italic">
              y
            </text>
            <text x={X(0) - 5} y={Y(0) + 13} textAnchor="end" className="fill-muted-foreground stroke-none text-[12px] italic">
              O
            </text>
          </g>
        )}
        {figure.items.map(draw)}
      </svg>
      {figure.note && <figcaption className="mt-1 text-center text-[11px] text-muted-foreground">{figure.note}</figcaption>}
    </figure>
  );
}
