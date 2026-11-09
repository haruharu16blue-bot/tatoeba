// いつでも質問できるAI。中身は lib/server/ask.ts（解説と同じAI・同じ回数上限を使う）
import { AskRequest } from "@/lib/contracts";
import { runAsk } from "@/lib/server/ask";
import { aiRoute } from "@/lib/server/guards";

export const POST = aiRoute({ name: "ask", fn: "explain", schema: AskRequest, perMinute: 10, handle: runAsk });
