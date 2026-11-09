"use client";

// いつでも質問できるAI。単元の画面の右上（ヘッダー）にボタンを置き、押すと下から質問の画面が開く。
// 言葉の意味や考え方には答えるが、いま解いている問題の答えは言わない（サーバーで検査する）。
// AIが使えないときは、用語一覧に載っている言葉だけ答える。

import { MessageCircleQuestion, Mic, Send, Square, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ai } from "@/lib/api";
import { offlineAsk } from "@/lib/ask";
import { splitTerms } from "@/lib/glossary";
import { appendSpoken, useSpeech } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { Bubble, Typing } from "./ui";

export type AskContext = { screen: string; problem?: string; answer?: string };
type Turn = { q: string; a: string };

export function AskAI(props: {
  unitId: string;
  context: AskContext;
  aiReady: boolean | null;
}) {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  // 声で質問する（話した言葉が入力欄に入る。送るのは自分で）
  const speech = useSpeech((t) => setDraft((d) => appendSpoken(d, t)));

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns, pending, open]);

  // 画面に出ている用語から、聞けそうな質問を3つまで出す
  const suggestions = [
    ...new Set(
      splitTerms(props.context.screen).flatMap((p) =>
        typeof p === "string" ? [] : [p.term.term],
      ),
    ),
  ]
    .slice(0, 3)
    .map((t) => `「${t}」ってどういう意味？`);

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || pending) return;
    setDraft("");
    setPending(q);
    let a: string;
    try {
      const res =
        props.aiReady === false
          ? null
          : await ai.ask({
              unitId: props.unitId,
              question: q,
              screen: props.context.screen.slice(0, 3000),
              problem: props.context.problem,
              answer: props.context.answer,
              history: turns.slice(-6),
            });
      a = res?.answer ?? offlineAsk(q);
    } catch (e) {
      a = (e as Error).message;
    }
    setTurns((t) => [...t, { q, a }]);
    setPending(null);
  };

  return (
    <>
      {/* ヘッダーの右上に重ねて置く（下に置くと、送るボタンなどに重なるため）。ヘッダーは上に固定なので、いつでも押せる */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30">
        <div className="mx-auto flex h-14 max-w-xl items-center justify-end px-5 lg:mt-4 lg:max-w-none lg:pr-10 lg:pl-60">
          <button
            type="button"
            hidden={open}
            onClick={() => setOpen(true)}
            aria-label="質問する"
            className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-transform hover:scale-[1.03]"
          >
            <MessageCircleQuestion className="size-4" />
            質問する
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-foreground/20"
            />
            <motion.div
              role="dialog"
              aria-label="質問する"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[80vh] max-w-xl flex-col rounded-t-3xl border border-border bg-background pb-[env(safe-area-inset-bottom)] shadow-2xl lg:inset-x-auto lg:right-8 lg:bottom-8 lg:w-[420px] lg:max-h-[72vh] lg:rounded-3xl"
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-3">
                <div>
                  <p className="font-semibold">質問する</p>
                  <p className="text-xs text-muted-foreground">
                    言葉の意味や考え方に答えます。いま解いている問題の答えは言いません。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="閉じる"
                  className="-mr-1 p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-5" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                {turns.length === 0 && !pending && (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    わからない言葉や、「なんでこうするの？」と思ったところを聞いてください。
                  </p>
                )}
                {turns.map((t, i) => (
                  <div key={i} className="space-y-3">
                    <Bubble who="me">{t.q}</Bubble>
                    <Bubble who="app">{t.a}</Bubble>
                  </div>
                ))}
                {pending && (
                  <div className="space-y-3">
                    <Bubble who="me">{pending}</Bubble>
                    <Typing />
                  </div>
                )}
                <div ref={end} />
              </div>

              {speech.error && (
                <p className="px-5 pb-2 text-xs text-bad">{speech.error}</p>
              )}
              {suggestions.length > 0 && !pending && (
                <div className="flex gap-2 overflow-x-auto px-5 pb-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="shrink-0 rounded-full bg-accent px-3 py-1.5 text-xs text-primary hover:bg-accent/70"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(draft);
                }}
                className="flex items-center gap-2 border-t border-border px-4 py-3"
              >
                {speech.supported && (
                  <button
                    type="button"
                    onClick={speech.toggle}
                    aria-pressed={speech.listening}
                    aria-label={
                      speech.listening ? "音声入力を止める" : "声で入力する"
                    }
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-xl border transition-colors",
                      speech.listening
                        ? "animate-pulse border-bad/40 bg-bad/10 text-bad"
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {speech.listening ? (
                      <Square className="size-3.5 fill-current" />
                    ) : (
                      <Mic className="size-4" />
                    )}
                  </button>
                )}
                <input
                  readOnly={speech.listening}
                  value={
                    speech.listening && speech.interim
                      ? appendSpoken(draft, speech.interim)
                      : draft
                  }
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={300}
                  placeholder="例：「項」ってなに？"
                  className="h-11 flex-1 rounded-xl border border-border bg-card px-3 text-[15px] outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || !!pending}
                  aria-label="送る"
                  className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground disabled:opacity-40"
                >
                  <Send className="size-4" />
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
