import type { Metadata, Viewport } from "next";
import { Klee_One, Zen_Maru_Gothic } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// 本文は丸ゴシック、手書きっぽい所（AIの吹き出し・見出し）は教科書体
const maru = Zen_Maru_Gothic({
  variable: "--font-maru",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const klee = Klee_One({
  variable: "--font-klee",
  weight: ["400", "600"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "タトエバ",
  description: "答えずに、聞き返すAI（デモ）",
  applicationName: "タトエバ",
  appleWebApp: { title: "タトエバ", statusBarStyle: "default" },
  // URLを知っている人だけに見せるので、検索エンジンには載せない
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#fbf8f1",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${maru.variable} ${klee.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
