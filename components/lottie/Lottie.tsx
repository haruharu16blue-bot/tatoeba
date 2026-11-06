"use client";

// 自作の Lottie アニメを表示する。描画エンジン（WASM）は外部CDNではなく自分のサーバーから読む
// （public/lottie/ に scripts/copy-lottie-wasm.mjs が置く）

import { DotLottieReact, setWasmUrl } from "@lottiefiles/dotlottie-react";
import check from "./check.json";
import hanamaru from "./hanamaru.json";
import thinking from "./thinking.json";

if (typeof window !== "undefined") setWasmUrl("/lottie/dotlottie-player.wasm");

const DATA = { check, hanamaru, thinking };

export function Lottie(props: { name: keyof typeof DATA; size: number; height?: number; loop?: boolean; className?: string }) {
  return (
    <DotLottieReact
      data={DATA[props.name]}
      autoplay
      loop={props.loop ?? false}
      className={props.className}
      style={{ width: props.size, height: props.height ?? props.size }}
    />
  );
}
