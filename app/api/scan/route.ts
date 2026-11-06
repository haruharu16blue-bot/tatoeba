// 答案の読み取り。中身は lib/server/scan.ts（画像は保存しない）
import { ScanRequest } from "@/lib/contracts";
import { aiRoute } from "@/lib/server/guards";
import { runScan } from "@/lib/server/scan";

export const POST = aiRoute({ name: "scan", fn: "scan", schema: ScanRequest, perMinute: 10, handle: runScan });
