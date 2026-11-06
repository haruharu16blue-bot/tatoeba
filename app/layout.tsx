import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// 文字は端末の標準の日本語ゴシック（外部フォントを読み込まないので速く、ビルドも安定する）

export const metadata: Metadata = {
  title: "タトエバ",
  description: "答えずに、聞き返すAI",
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
    <html lang="ja" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
