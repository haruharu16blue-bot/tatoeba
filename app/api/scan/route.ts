// 答案の読み取り。中身は lib/server/scan.ts（画像は保存しない）
import { ScanRequest } from "@/lib/contracts";
import { runScan } from "@/lib/server/scan";
import { aiRoute } from "@/lib/server/guards";

export const POST = aiRoute({ name: "scan", schema: ScanRequest, perMinute: 10, handle: runScan });
