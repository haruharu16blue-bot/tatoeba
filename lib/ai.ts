// 画面からAPIを呼ぶ窓口。
// APIが使えない（501＝AIキーなし）ときは null を返し、画面はオフライン版に切り替える。

import type {
  DialogueRequest,
  DialogueResponse,
  ExplainRequest,
  ExplainResponse,
  ScanRequest,
  ScanResponse,
  TrendRequest,
  TrendResponse,
} from "@/lib/contracts";

async function post<Req, Res>(path: string, body: Req): Promise<Res | null> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 501) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "通信に失敗しました");
  return data as Res;
}

export type Health = { ai: boolean; model: string | null; units: number; problems: string[] };

export const ai = {
  health: async (): Promise<Health | null> => {
    try {
      const res = await fetch("/api/health");
      return res.ok ? ((await res.json()) as Health) : null;
    } catch {
      return null;
    }
  },
  explain: (req: ExplainRequest) => post<ExplainRequest, ExplainResponse>("/api/explain", req),
  dialogue: (req: DialogueRequest) => post<DialogueRequest, DialogueResponse>("/api/dialogue", req),
  scan: (req: ScanRequest) => post<ScanRequest, ScanResponse>("/api/scan", req),
  trend: (req: TrendRequest) => post<TrendRequest, TrendResponse>("/api/trend", req),
};
