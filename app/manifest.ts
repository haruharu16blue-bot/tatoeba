// スマホの「ホーム画面に追加」で、アプリのように開けるようにする（アイコンは公式ロゴの青）
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "タトエバ",
    short_name: "タトエバ",
    description: "答えずに、聞き返すAI",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF8F1",
    theme_color: "#FBF8F1",
    icons: [
      { src: "/brand/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/app-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
