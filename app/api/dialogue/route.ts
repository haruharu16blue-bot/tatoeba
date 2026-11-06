// 対話。中身は lib/server/dialogue.ts（答え漏れ検査つき）
import { DialogueRequest } from "@/lib/contracts";
import { runDialogue } from "@/lib/server/dialogue";
import { aiRoute } from "@/lib/server/guards";

export const POST = aiRoute({ name: "dialogue", fn: "dialogue", schema: DialogueRequest, perMinute: 30, handle: runDialogue });
