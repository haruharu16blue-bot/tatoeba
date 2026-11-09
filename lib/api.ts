// 画面からAPIを呼ぶ窓口（サーバー側のAI接続は lib/ai/）。
// APIが使えない（501＝AIキーなし）ときは null を返し、画面はオフライン版に切り替える。

import type {
  DialogueRequest,
  DialogueResponse,
  ExplainRequest,
  ExplainResponse,
  AskRequest,
  AskResponse,
  ScanRequest,
  ScanResponse,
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

type FnStatus = { provider: string; model: string; ready: boolean; priced: boolean };
export type Health = {
  functions: Record<"dialogue" | "scan" | "explain" | "explain-gen" | "question-gen", FnStatus>;
  // AI が使えないとき、生徒に簡易版を見せるか
  offlineFallback: boolean;
  units: number;
  problems: string[];
};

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
  ask: (req: AskRequest) => post<AskRequest, AskResponse>("/api/ask", req),
  scan: (req: ScanRequest) => post<ScanRequest, ScanResponse>("/api/scan", req),
};
