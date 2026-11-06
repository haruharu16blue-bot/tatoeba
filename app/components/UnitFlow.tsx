"use client";

// 1つの単元を 診断 → 記録 → 解説 → 演習 → 対話 の順に進める

import { Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { Lottie } from "@/components/lottie/Lottie";
import { Confetti } from "@/components/ui/confetti";
import { Highlighter } from "@/components/ui/highlighter";
import { Textarea } from "@/components/ui/textarea";
import { ai } from "@/lib/ai";
import { stepOf, UNITS } from "@/lib/catalog";
import type { DialogueTurn } from "@/lib/contracts";
import { scoreSteps } from "@/lib/engine/mastery";
import { orderDiagnostic } from "@/lib/engine/predict";
import { testedSteps } from "@/lib/engine/tally";
import { offlineDialogue, offlineExplain } from "@/lib/offline";
import { randomSeed, seeded } from "@/lib/rng";
import { skillById } from "@/lib/skills";
import type { LearnEvent, NewLearnEvent, Practice, StepStatus, Unit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BackLink, Bubble, Button, LevelTag, Paper, stagger, StatusTag, Sticky } from "./ui";

type Stage = "intro" | "diagnose" | "record" | "explain" | "practice" | "dialogue" | "result";
type Judged = { stepId: string; status: StepStatus }[];

const STAGES: { key: Stage; label: string }[] = [
  { key: "diagnose", label: "診断" },
  { key: "record", label: "記録" },
  { key: "explain", label: "解説" },
  { key: "practice", label: "演習" },
  { key: "dialogue", label: "対話" },
];
const MAX_ROUNDS = 3;

const pageMotion = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.22, ease: "easeOut" as const },
};

export function UnitFlow(props: {
  unit: Unit;
  events: LearnEvent[];
  focusSteps: string[];
  aiReady: boolean | null;
  onEvent: (e: NewLearnEvent | NewLearnEvent[]) => void;
  onOffline: () => void;
  onExit: () => void;
}) {
  const { unit, events, focusSteps, aiReady, onEvent, onOffline, onExit } = props;
  const [stage, setStage] = useState<Stage>("intro");
  const [qIndex, setQIndex] = useState(0);
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [explain, setExplain] = useState<{ stepId: string; text: string }[] | null>(null);
  const [practice, setPractice] = useState<Practice | null>(null);
  const [practiceNo, setPracticeNo] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [turns, setTurns] = useState<DialogueTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [judged, setJudged] = useState<Judged | null>(null);
  const [firstJudged, setFirstJudged] = useState<Judged | null>(null);
  const [blocked, setBlocked] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const step = (id: string) => stepOf(unit, id)!;
  // 重点手順を試す問題から先に出す
  const diagnostic = useMemo(() => orderDiagnostic(unit.diagnostic, focusSteps), [unit, focusSteps]);
  // 単元を開いた時点の手順ごとの状態（記録が増えても、この画面の中では動かさない）
  const [before] = useState(() => scoreSteps(events));

  // この回の間違いを手順ごとに数える。数えるのはプログラム
  const tally = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of mistakes) counts.set(m, (counts.get(m) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [mistakes]);
  const weakSteps = [...new Set([...tally.map(([id]) => id), ...focusSteps])];

  const go = (s: Stage) => {
    setStage(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const answer = (source: "診断" | "演習", options: Practice["options"], mistakeStep: string | null) => {
    if (mistakeStep) setMistakes((m) => [...m, mistakeStep]);
    onEvent({ kind: "answer", unitId: unit.id, source, stepId: mistakeStep, tested: testedSteps(options) });
  };

  const answerDiagnostic = (mistakeStep: string | null) => {
    answer("診断", diagnostic[qIndex].options, mistakeStep);
    if (qIndex + 1 < diagnostic.length) setQIndex(qIndex + 1);
    else go("record");
  };

  const newPractice = () => {
    setPractice(unit.makePractice?.(seeded(randomSeed())) ?? null);
    setPracticeNo((n) => n + 1);
    setPicked(null);
  };

  const goExplain = async () => {
    if (!practice) newPractice();
    go("explain");
    setError(null);
    const req = { unitId: unit.id, weakSteps };
    if (aiReady === false) {
      setExplain(offlineExplain(unit, req).sections);
      return;
    }
    setLoading(true);
    try {
      const res = await ai.explain(req);
      if (!res) onOffline();
      setExplain((res ?? offlineExplain(unit, req)).sections);
    } catch (e) {
      setError((e as Error).message);
      setExplain(offlineExplain(unit, req).sections);
    } finally {
      setLoading(false);
    }
  };

  const pickPractice = (i: number) => {
    if (!practice || picked !== null) return;
    setPicked(i);
    answer("演習", practice.options, practice.options[i].mistakeStep);
  };

  const send = async () => {
    if (!practice || !draft.trim() || loading) return;
    const prevTurns = turns;
    const nextTurns: DialogueTurn[] = [...turns, { student: draft.trim() }];
    setTurns(nextTurns);
    setDraft("");
    setLoading(true);
    setError(null);
    const req = { unitId: unit.id, problem: practice.display, answer: practice.answer, turns: nextTurns, prev: judged };
    try {
      let res = aiReady === false ? null : await ai.dialogue(req);
      if (!res) {
        if (aiReady !== false) onOffline();
        // オフライン版はすぐ返るので、考えている間を少しだけ見せる
        await new Promise((r) => setTimeout(r, 700));
        res = offlineDialogue(unit, req);
      }
      setJudged(res.steps);
      if (!firstJudged) setFirstJudged(res.steps);
      setBlocked((b) => b + res.blocked);
      const question = res.question;
      setTurns(nextTurns.map((x, i) => (i === nextTurns.length - 1 ? { ...x, question } : x)));
    } catch (e) {
      setError((e as Error).message);
      setTurns(prevTurns);
      setDraft(nextTurns[nextTurns.length - 1].student);
    } finally {
      setLoading(false);
    }
  };

  // 対話の最終判定を記録に残す。言えた手順は「できた」、言えなかった手順は苦手として戻る
  const finishDialogue = () => {
    onEvent((judged ?? []).map((s) => ({ kind: "explain" as const, unitId: unit.id, stepId: s.stepId, status: s.status })));
    go("result");
  };

  const allSaid = judged?.every((s) => s.status === "said") ?? false;
  const rounds = turns.filter((t) => t.question).length;
  const dialogueDone = allSaid || rounds >= MAX_ROUNDS;
  const stageIndex = STAGES.findIndex((s) => s.key === stage);
  const pickedRight = practice && picked !== null && practice.options[picked].mistakeStep === null;

  // 今回いちばん間違えた手順と、同じ力を使う他の単元
  const topSkill = tally[0] ? skillById(step(tally[0][0]).skill) : undefined;
  const sameSkillUnits = topSkill
    ? UNITS.filter((u) => u.id !== unit.id && u.ready && u.steps.some((s) => s.skill === topSkill.id)).map((u) => u.title)
    : [];

  return (
    <div>
      <BackLink onClick={onExit} />

      {stage !== "intro" && stage !== "result" && (
        <ol className="mb-6 flex gap-1 text-xs">
          {STAGES.map((s, i) => (
            <li
              key={s.key}
              className={cn(
                "relative flex-1 rounded-t-lg border-b-2 py-1.5 text-center",
                i <= stageIndex ? "border-primary" : "border-input text-muted-foreground",
                i < stageIndex && "text-primary",
              )}
            >
              {i === stageIndex && (
                <motion.span
                  layoutId="stage-tab"
                  className="absolute inset-0 rounded-t-lg bg-primary"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className={cn("relative", i === stageIndex && "font-bold text-white")}>{s.label}</span>
            </li>
          ))}
        </ol>
      )}

      {error && <p className="mb-4 rounded-xl border border-pen-red/30 bg-[#fdeceb] p-3 text-sm text-pen-red">エラー: {error}</p>}

      <AnimatePresence mode="wait">
        {stage === "intro" && (
          <motion.section key="intro" {...pageMotion} className="space-y-5">
            <div>
              <h2 className="font-hand text-[1.7rem] font-semibold leading-tight">{unit.title}</h2>
              {unit.draft && <p className="mt-1 text-xs text-muted-foreground">試作の単元です。問題や手順は今後見直します。</p>}
            </div>
            {focusSteps.length > 0 && (
              <Sticky tilt={0.8}>
                <p className="text-xs font-bold">今回の重点</p>
                <p className="mt-1 text-sm">{focusSteps.map((id) => `「${step(id).text}」`).join("")}を試す問題から出します。</p>
              </Sticky>
            )}
            <Paper className="paper-lines">
              <p className="font-hand text-sm leading-8 font-semibold text-muted-foreground">この単元の手順</p>
              <motion.ol variants={stagger.container} initial="hidden" animate="show">
                {unit.steps.map((s, i) => (
                  <motion.li key={s.id} variants={stagger.item} className="flex h-8 items-center gap-3 text-sm">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-ink-blue font-hand text-xs font-semibold text-ink-blue">
                      {i + 1}
                    </span>
                    <span className="flex-1">{s.text}</span>
                    <LevelTag level={before.get(`${unit.id}/${s.id}`)?.level ?? "untried"} delay={0.3 + i * 0.08} />
                  </motion.li>
                ))}
              </motion.ol>
            </Paper>
            <p className="text-sm leading-relaxed text-muted-foreground">
              まず数問解いて、どの手順でつまずいているかを見つけます。解説・演習のあと、最後に解き方を自分の言葉で説明してもらいます。
            </p>
            <Button tone="primary" onClick={() => go("diagnose")}>
              診断をはじめる（{diagnostic.length}問）
            </Button>
          </motion.section>
        )}

        {stage === "diagnose" && (
          <motion.section key="diagnose" {...pageMotion} className="space-y-4">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>
                問題 {qIndex + 1} / {diagnostic.length}
              </span>
              <span className="flex gap-1">
                {diagnostic.map((_, i) => (
                  <span key={i} className={cn("size-2 rounded-full transition-colors", i <= qIndex ? "bg-primary" : "bg-input")} />
                ))}
              </span>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={qIndex} {...pageMotion} className="space-y-4">
                <Paper className="paper-lines">
                  <h2 className="whitespace-pre-wrap text-lg font-bold leading-8">{diagnostic[qIndex].prompt}</h2>
                </Paper>
                <motion.div variants={stagger.container} initial="hidden" animate="show" className="grid gap-2">
                  {diagnostic[qIndex].options.map((o) => (
                    <motion.button
                      key={o.label}
                      variants={stagger.item}
                      whileHover={{ x: 4 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => answerDiagnostic(o.mistakeStep)}
                      className="rounded-xl border-2 border-input bg-card px-4 py-3 text-left text-base transition-colors hover:border-primary hover:bg-accent"
                    >
                      {o.label}
                    </motion.button>
                  ))}
                </motion.div>
              </motion.div>
            </AnimatePresence>
            <p className="text-xs text-muted-foreground">選んだ答えから、どの手順でつまずいたかを記録します。</p>
          </motion.section>
        )}

        {stage === "record" && (
          <motion.section key="record" {...pageMotion} className="space-y-5">
            <h2 className="font-hand text-2xl font-semibold">診断の結果</h2>
            {tally.length === 0 ? (
              <Paper>
                <div className="flex items-center gap-3">
                  <Lottie name="check" size={56} />
                  <p>全問正解でした。解き方を説明できるかを、最後の対話で確かめましょう。</p>
                </div>
              </Paper>
            ) : (
              <>
                <motion.ul variants={stagger.container} initial="hidden" animate="show" className="space-y-2">
                  {tally.map(([id, n]) => (
                    <motion.li key={id} variants={stagger.item}>
                      <Paper className="py-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <Highlighter action="underline" color="#d9483b" strokeWidth={2} animationDuration={700} iterations={1}>
                              {step(id).text}
                            </Highlighter>
                            <p className="mt-1 text-xs text-muted-foreground">力：{skillById(step(id).skill)?.name}</p>
                          </div>
                          <span className="shrink-0 font-hand text-lg font-semibold text-pen-red">×{n}</span>
                        </div>
                      </Paper>
                    </motion.li>
                  ))}
                </motion.ul>
                {topSkill && (
                  <Sticky tilt={-0.8}>
                    <p className="text-xs font-bold">先回りの予測</p>
                    <p className="mt-1 text-sm leading-relaxed">「{topSkill.name}」は、単元をまたいで使う力です。次の単元でもつまずく可能性があります。</p>
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {[...sameSkillUnits, ...topSkill.alsoIn].map((t) => (
                        <li key={t} className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs">
                          {t}
                        </li>
                      ))}
                    </ul>
                  </Sticky>
                )}
              </>
            )}
            <Button tone="ink" onClick={goExplain}>
              解説を見る
            </Button>
          </motion.section>
        )}

        {stage === "explain" && (
          <motion.section key="explain" {...pageMotion} className="space-y-4">
            <h2 className="font-hand text-2xl font-semibold">解き方の解説</h2>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">例題：{unit.example}</p>
            {loading && (
              <div className="flex items-center gap-3 text-muted-foreground">
                <Lottie name="thinking" size={96} height={36} loop />
                <span className="font-hand">解説を書いています…</span>
              </div>
            )}
            {explain && (
              <motion.ol variants={stagger.container} initial="hidden" animate="show" className="space-y-3">
                {explain.map((s, i) => {
                  const weak = weakSteps.includes(s.stepId);
                  return (
                    <motion.li key={s.stepId} variants={stagger.item}>
                      <Paper className={cn(weak && "border-l-4 border-l-primary")}>
                        <p className="text-xs font-bold text-muted-foreground">
                          手順{i + 1}
                          {weak ? (
                            <Highlighter action="highlight" color="#ffe45c" iterations={1} animationDuration={600}>
                              <span className="text-foreground">{step(s.stepId).text}</span>
                            </Highlighter>
                          ) : (
                            step(s.stepId).text
                          )}
                          {weak && <span className="ml-2 text-primary">苦手</span>}
                        </p>
                        <p className="mt-2 whitespace-pre-wrap leading-relaxed">{s.text}</p>
                      </Paper>
                    </motion.li>
                  );
                })}
              </motion.ol>
            )}
            <Button tone="ink" disabled={loading || !practice} onClick={() => go("practice")}>
              演習へ
            </Button>
          </motion.section>
        )}

        {stage === "practice" && practice && (
          <motion.section key="practice" {...pageMotion} className="space-y-4">
            <h2 className="font-hand text-2xl font-semibold">演習</h2>
            <p className="text-sm text-muted-foreground">{unit.practicePrompt}</p>
            <AnimatePresence mode="wait">
              <motion.div key={practiceNo} {...pageMotion} className="space-y-4">
                <Paper className="paper-lines py-6 text-center [--lines-offset:1.5rem]">
                  <p className="whitespace-pre-wrap font-hand text-xl font-semibold leading-8">{practice.display}</p>
                </Paper>
                <motion.div variants={stagger.container} initial="hidden" animate="show" className="grid gap-2">
                  {practice.options.map((o, i) => {
                    const show = picked !== null;
                    const correct = o.mistakeStep === null;
                    return (
                      <motion.button
                        key={o.label}
                        variants={stagger.item}
                        whileTap={picked === null ? { scale: 0.98 } : undefined}
                        onClick={() => pickPractice(i)}
                        className={cn(
                          "rounded-xl border-2 px-4 py-3 text-left text-base transition-colors",
                          show && correct
                            ? "border-pen-green bg-[#e6f4ec]"
                            : show && picked === i
                              ? "animate-shake border-pen-red bg-[#fdeceb] text-pen-red line-through decoration-2"
                              : "border-input bg-card",
                          picked === null && "hover:border-primary hover:bg-accent",
                        )}
                      >
                        {o.label}
                      </motion.button>
                    );
                  })}
                </motion.div>
              </motion.div>
            </AnimatePresence>
            <AnimatePresence>
              {picked !== null && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                  <div className="flex items-center gap-3">
                    {pickedRight && <Lottie name="check" size={48} />}
                    <p className="text-sm">
                      {pickedRight
                        ? "正解。でも、解けることと説明できることは別です。"
                        : `「${step(practice.options[picked].mistakeStep!).text}」でつまずいたようです。記録に追加しました。`}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {unit.subject === "math" || unit.subject === "science"
                      ? "この問題と答えは、AIではなくプログラムで作っています。"
                      : "この問題は用意済みの問題から選んでいます。"}
                  </p>
                  <div className="grid grid-cols-[1fr_2fr] gap-2">
                    <Button tone="plain" onClick={newPractice}>
                      別の問題
                    </Button>
                    <Button tone="primary" onClick={() => go("dialogue")}>
                      解き方を説明してみる
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>
        )}

        {stage === "dialogue" && practice && (
          <motion.section key="dialogue" {...pageMotion} className="space-y-4">
            <Paper className="py-3 text-center">
              <p className="whitespace-pre-wrap font-hand text-base font-semibold leading-relaxed">{practice.display}</p>
            </Paper>
            <div className="space-y-3">
              <Bubble who="ai">さっきの解き方を、友達に教えるつもりで説明してみて。</Bubble>
              {turns.map((t, i) => (
                <div key={i} className="space-y-3">
                  <Bubble who="me">{t.student}</Bubble>
                  {t.question && <Bubble who="ai">{t.question}</Bubble>}
                </div>
              ))}
              {loading && (
                <Bubble who="ai">
                  <Lottie name="thinking" size={72} height={24} loop />
                </Bubble>
              )}
            </div>

            {judged && (
              <motion.div layout>
                <Paper>
                  <p className="mb-2 font-hand text-sm font-semibold text-muted-foreground">手順チェックリスト</p>
                  <ul className="space-y-2 text-sm">
                    {judged.map((s) => (
                      <li key={s.stepId} className="flex items-center justify-between gap-2">
                        <span className={cn(s.status === "said" && "text-muted-foreground line-through decoration-pen-green/60")}>
                          {step(s.stepId).text}
                        </span>
                        <StatusTag status={s.status} />
                      </li>
                    ))}
                  </ul>
                </Paper>
              </motion.div>
            )}

            {dialogueDone ? (
              <Button tone="ink" onClick={finishDialogue}>
                結果を見る
              </Button>
            ) : (
              <div className="space-y-2">
                <Textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send();
                  }}
                  rows={3}
                  maxLength={1000}
                  placeholder="自分の言葉で書いてみよう（Ctrl+Enter で送る）"
                  className="paper-lines min-h-24 rounded-xl border-2 border-input text-base leading-8 [--lines-offset:0.5rem]"
                />
                <Button tone="primary" onClick={send} disabled={loading || !draft.trim()}>
                  <Send className="size-4" />
                  送る（あと{MAX_ROUNDS - rounds}回）
                </Button>
              </div>
            )}
          </motion.section>
        )}

        {stage === "result" && practice && judged && (
          <motion.section key="result" {...pageMotion} className="space-y-5">
            {allSaid && <Confetti className="pointer-events-none fixed inset-0 z-50 size-full" options={{ particleCount: 90, spread: 80, origin: { y: 0.35 } }} />}
            <div className="flex items-center gap-4">
              {allSaid && <Lottie name="hanamaru" size={96} />}
              <div>
                <h2 className="font-hand text-2xl font-semibold">結果</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {allSaid ? "全部の手順を自分の言葉で説明できました。" : "説明できなかった手順は記録に戻しました。次は先にそこから出します。"}
                </p>
              </div>
            </div>
            <Paper className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="p-3 font-medium">手順</th>
                    <th className="p-3 font-medium">最初</th>
                    <th className="p-3 font-medium">最後</th>
                  </tr>
                </thead>
                <tbody>
                  {judged.map((s, i) => {
                    const first = firstJudged?.find((f) => f.stepId === s.stepId)?.status ?? "missing";
                    return (
                      <tr key={s.stepId} className="border-t border-border">
                        <td className="p-3">{step(s.stepId).text}</td>
                        <td className="p-3">
                          <StatusTag status={first} delay={0.2 + i * 0.1} />
                        </td>
                        <td className="p-3">
                          <StatusTag status={s.status} delay={0.5 + i * 0.12} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Paper>
            <Paper>
              <p className="text-sm text-muted-foreground">答え（ここで初めて開きます）</p>
              <p className="mt-2 whitespace-pre-wrap font-hand text-2xl font-semibold">
                <Highlighter action="box" color="#d9483b" strokeWidth={2} iterations={2} animationDuration={800} padding={6}>
                  {practice.answer}
                </Highlighter>
              </p>
            </Paper>
            <p className="text-xs text-muted-foreground">答え漏れ検査でAIの返答を止めた回数：{blocked}回</p>
            <Button tone="plain" onClick={onExit}>
              ホームへ戻る
            </Button>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
