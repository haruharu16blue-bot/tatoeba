"use client";

// 1つの単元を 診断 → 記録 → 解説 → 演習 → 対話 の順に進める

import { Check, Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { ai } from "@/lib/api";
import { stepOf, UNITS } from "@/lib/catalog";
import type { DialogueTurn } from "@/lib/contracts";
import { scoreSteps } from "@/lib/engine/mastery";
import { orderDiagnostic } from "@/lib/engine/predict";
import { testedSteps } from "@/lib/engine/tally";
import { offlineDialogue, offlineExplain } from "@/lib/offline";
import { practiceFor } from "@/lib/practice";
import { randomSeed, seeded } from "@/lib/rng";
import { skillById } from "@/lib/skills";
import type { LearnEvent, NewLearnEvent, Practice, StepStatus, Unit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BackLink, Bubble, Button, Card, fade, LevelTag, Note, stagger, StatusTag, Typing } from "./ui";

type Stage = "intro" | "diagnose" | "record" | "explain" | "practice" | "dialogue" | "result";
type Judged = { stepId: string; status: StepStatus }[];

const STAGES: { key: Stage; label: string }[] = [
  { key: "diagnose", label: "診断" },
  { key: "record", label: "記録" },
  { key: "explain", label: "解説" },
  { key: "practice", label: "演習" },
  { key: "dialogue", label: "説明" },
];
const MAX_ROUNDS = 3;

const optionClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3.5 text-left text-[15px] transition-colors hover:border-primary/50 hover:bg-accent/60";

export function UnitFlow(props: {
  unit: Unit;
  events: LearnEvent[];
  focusSteps: string[];
  aiReady: boolean | null;
  // AI が使えないとき、簡易版（キーワード判定）で対話を続けるか
  offlineFallback: boolean;
  onEvent: (e: NewLearnEvent | NewLearnEvent[]) => void;
  onOffline: () => void;
  onExit: () => void;
}) {
  const { unit, events, focusSteps, aiReady, offlineFallback, onEvent, onOffline, onExit } = props;
  // AI が使えず、簡易版も止めているときは、説明の判定はできない
  const dialogueBlocked = aiReady === false && !offlineFallback;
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
    window.scrollTo({ top: 0 });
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
    setPractice(practiceFor(unit, seeded(randomSeed())));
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
    if (!practice || !draft.trim() || loading || dialogueBlocked) return;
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
        // 簡易版（AIなし）はすぐ返るので、考えている間を少しだけ見せる
        await new Promise((r) => setTimeout(r, 600));
        res = offlineDialogue(unit, req);
      }
      setJudged(res.steps);
      if (!firstJudged) setFirstJudged(res.steps);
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

  // 最後の判定を記録に残す。言えた手順は「できた」、言えなかった手順は苦手として戻る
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
      <BackLink onClick={onExit} label="ホーム" />

      {stageIndex >= 0 && (
        <div className="mb-8">
          <div className="mb-2 flex justify-between text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{STAGES[stageIndex].label}</span>
            <span>
              {stageIndex + 1} / {STAGES.length}
            </span>
          </div>
          <div className="flex gap-1">
            {STAGES.map((s, i) => (
              <span key={s.key} className={cn("h-1 flex-1 rounded-full transition-colors", i <= stageIndex ? "bg-primary" : "bg-muted")} />
            ))}
          </div>
        </div>
      )}

      {error && <p className="mb-6 rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">{error}</p>}

      <AnimatePresence mode="wait">
        {stage === "intro" && (
          <motion.section key="intro" {...fade} className="space-y-6">
            <h1 className="text-2xl font-bold tracking-tight">{unit.title}</h1>
            {focusSteps.length > 0 && (
              <Note>
                <p className="text-sm leading-relaxed">
                  {focusSteps.map((id) => `「${step(id).text}」`).join("")}の問題から出します。
                </p>
              </Note>
            )}
            <Card className="p-0">
              <ol className="divide-y divide-border">
                {unit.steps.map((s, i) => {
                  const level = before.get(`${unit.id}/${s.id}`)?.level ?? "untried";
                  return (
                    <li key={s.id} className="flex items-center gap-3 px-5 py-3.5 text-[15px]">
                      <span className="w-4 shrink-0 text-sm text-muted-foreground tabular-nums">{i + 1}</span>
                      <span className="flex-1">{s.text}</span>
                      {/* まだ解いていない手順には何も付けない（静かに見せる） */}
                      {level !== "untried" && <LevelTag level={level} />}
                    </li>
                  );
                })}
              </ol>
            </Card>
            <p className="text-sm leading-relaxed text-muted-foreground">
              診断（{diagnostic.length}問）→ 解説 → 練習 → 説明 の順に進みます。
            </p>
            <Button onClick={() => go("diagnose")}>はじめる</Button>
          </motion.section>
        )}

        {stage === "diagnose" && (
          <motion.section key="diagnose" {...fade} className="space-y-6">
            <p className="text-sm text-muted-foreground">
              問題 {qIndex + 1} / {diagnostic.length}
            </p>
            <AnimatePresence mode="wait">
              <motion.div key={qIndex} {...fade} className="space-y-5">
                <h2 className="whitespace-pre-wrap text-lg leading-relaxed font-semibold">{diagnostic[qIndex].prompt}</h2>
                <motion.div variants={stagger.container} initial="hidden" animate="show" className="space-y-2">
                  {diagnostic[qIndex].options.map((o) => (
                    <motion.button key={o.label} variants={stagger.item} onClick={() => answerDiagnostic(o.mistakeStep)} className={optionClass}>
                      {o.label}
                    </motion.button>
                  ))}
                </motion.div>
              </motion.div>
            </AnimatePresence>
          </motion.section>
        )}

        {stage === "record" && (
          <motion.section key="record" {...fade} className="space-y-6">
            <h1 className="text-2xl font-bold tracking-tight">診断の結果</h1>
            {tally.length === 0 ? (
              <p className="leading-relaxed text-muted-foreground">全問正解です。</p>
            ) : (
              <>
                <Card className="p-0">
                  <ul className="divide-y divide-border">
                    {tally.map(([id, n]) => (
                      <li key={id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                        <div>
                          <p className="text-[15px]">{step(id).text}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{skillById(step(id).skill)?.name}</p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-bad tabular-nums">×{n}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
                {topSkill && (
                  <Note>
                    <p className="text-sm leading-relaxed">「{topSkill.name}」を使う単元</p>
                    <p className="mt-2 text-sm text-muted-foreground">{[...sameSkillUnits, ...topSkill.alsoIn].join("・")}</p>
                  </Note>
                )}
              </>
            )}
            <Button onClick={goExplain}>解説を見る</Button>
          </motion.section>
        )}

        {stage === "explain" && (
          <motion.section key="explain" {...fade} className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">解き方</h1>
              <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">例：{unit.example}</p>
            </div>
            {loading && (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Typing />
                AIが解説を書いています
              </div>
            )}
            {explain && (
              <motion.ol variants={stagger.container} initial="hidden" animate="show" className="space-y-3">
                {explain.map((s, i) => {
                  const weak = weakSteps.includes(s.stepId);
                  return (
                    <motion.li key={s.stepId} variants={stagger.item}>
                      <Card className={cn(weak && "border-primary/40")}>
                        <p className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="tabular-nums">{i + 1}</span>
                          <span className="font-medium text-foreground">{step(s.stepId).text}</span>
                          {weak && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-primary">重点</span>}
                        </p>
                        <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed">{s.text}</p>
                      </Card>
                    </motion.li>
                  );
                })}
              </motion.ol>
            )}
            <Button disabled={loading || !practice} onClick={() => go("practice")}>
              練習する
            </Button>
          </motion.section>
        )}

        {stage === "practice" && practice && (
          <motion.section key="practice" {...fade} className="space-y-6">
            <p className="text-sm text-muted-foreground">{unit.practicePrompt}</p>
            <AnimatePresence mode="wait">
              <motion.div key={practiceNo} {...fade} className="space-y-5">
                <Card className="py-7 text-center">
                  <p className="whitespace-pre-wrap text-xl leading-relaxed font-semibold">{practice.display}</p>
                </Card>
                <motion.div variants={stagger.container} initial="hidden" animate="show" className="space-y-2">
                  {practice.options.map((o, i) => {
                    const show = picked !== null;
                    const correct = o.mistakeStep === null;
                    return (
                      <motion.button
                        key={o.label}
                        variants={stagger.item}
                        onClick={() => pickPractice(i)}
                        disabled={show}
                        className={cn(
                          optionClass,
                          "flex items-center justify-between gap-3 disabled:cursor-default",
                          show && correct && "border-good bg-good/5 hover:border-good hover:bg-good/5",
                          show && !correct && picked === i && "border-bad/60 bg-bad/5 text-bad hover:border-bad/60 hover:bg-bad/5",
                          show && !correct && picked !== i && "opacity-50 hover:border-border hover:bg-card",
                        )}
                      >
                        {o.label}
                        {show && correct && <Check className="size-4 shrink-0 text-good" />}
                      </motion.button>
                    );
                  })}
                </motion.div>
              </motion.div>
            </AnimatePresence>
            {picked !== null && (
              <motion.div {...fade} className="space-y-4">
                <p className="text-[15px] leading-relaxed">
                  {pickedRight
                    ? "正解"
                    : `不正解（つまずいた手順：${step(practice.options[picked].mistakeStep!).text}）`}
                </p>
                <div className="grid grid-cols-[1fr_2fr] gap-2">
                  <Button tone="plain" onClick={newPractice}>
                    別の問題
                  </Button>
                  <Button onClick={() => go("dialogue")}>説明する</Button>
                </div>
              </motion.div>
            )}
          </motion.section>
        )}

        {stage === "dialogue" && practice && (
          <motion.section key="dialogue" {...fade} className="space-y-6">
            <Card className="py-4 text-center">
              <p className="whitespace-pre-wrap leading-relaxed font-semibold">{practice.display}</p>
            </Card>
            <div className="space-y-4">
              <Bubble who="app">さっきの解き方を、友達に教えるつもりで説明してみて。</Bubble>
              {turns.map((t, i) => (
                <div key={i} className="space-y-4">
                  <Bubble who="me">{t.student}</Bubble>
                  {t.question && <Bubble who="app">{t.question}</Bubble>}
                </div>
              ))}
              {loading && (
                <Bubble who="app">
                  <Typing />
                </Bubble>
              )}
            </div>

            {judged && (
              <Card className="p-0">
                <ul className="divide-y divide-border">
                  {judged.map((s) => (
                    <li key={s.stepId} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                      <span className={cn(s.status === "said" && "text-muted-foreground")}>{step(s.stepId).text}</span>
                      <StatusTag status={s.status} />
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {dialogueBlocked ? (
              <div className="space-y-3">
                <p className="rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed">
                  今はAIにつながっていないため、説明を判定できません。時間をおいてから試してください。
                </p>
                <Button tone="plain" onClick={onExit}>
                  ホームへ
                </Button>
              </div>
            ) : dialogueDone ? (
              <Button onClick={finishDialogue}>結果を見る</Button>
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
                  placeholder="自分の言葉で書いてみよう"
                  className="min-h-24 rounded-xl bg-card text-[15px] leading-relaxed"
                />
                <Button onClick={send} disabled={loading || !draft.trim()}>
                  <Send className="size-4" />
                  送る
                  <span className="text-xs font-normal opacity-70">あと{MAX_ROUNDS - rounds}回</span>
                </Button>
              </div>
            )}
          </motion.section>
        )}

        {stage === "result" && practice && judged && (
          <motion.section key="result" {...fade} className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">結果</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {judged.length}手順のうち{judged.filter((s) => s.status === "said").length}手順を説明できました。
                {!allSaid && "説明できなかった手順は記録に残ります。"}
              </p>
            </div>
            <Card className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">手順</th>
                    <th className="px-2 py-3 font-medium">最初</th>
                    <th className="px-5 py-3 font-medium">最後</th>
                  </tr>
                </thead>
                <tbody>
                  {judged.map((s) => {
                    const first = firstJudged?.find((f) => f.stepId === s.stepId)?.status ?? "missing";
                    return (
                      <tr key={s.stepId} className="border-t border-border">
                        <td className="px-5 py-3">{step(s.stepId).text}</td>
                        <td className="px-2 py-3">
                          <StatusTag status={first} />
                        </td>
                        <td className="px-5 py-3">
                          <StatusTag status={s.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
            <Card>
              <p className="text-xs text-muted-foreground">答え</p>
              <p className="mt-1.5 whitespace-pre-wrap text-xl font-semibold">{practice.answer}</p>
            </Card>
            <Button tone="plain" onClick={onExit}>
              ホームへ
            </Button>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
