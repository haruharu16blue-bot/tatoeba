"use client";

// 1つの単元を進める。入口は2つ：
// ・たしかめる（習った人）：診断 → 記録 → 解説 → 演習 → 説明
// ・はじめて学ぶ（まだ習っていない人）：解き方（手順を1つずつ）→ 練習 → 説明
// 診断の「わからない」や、練習のまちがいから、はじめて学ぶ側の解き方に移れる

import { BookOpen, Check, ChevronRight, ListChecks } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { ai } from "@/lib/api";
import { stepOf, UNITS } from "@/lib/catalog";
import type { DialogueTurn, ExplainSection } from "@/lib/contracts";
import { stepReason, stepStates } from "@/lib/engine/ladder";
import { orderDiagnostic } from "@/lib/engine/predict";
import { testedSteps } from "@/lib/engine/tally";
import { cardSetup, judgeCards, showTokens } from "@/lib/answerCards";
import { type Diagnosis, diagnoseExpand, parseExpandProblem } from "@/lib/expr";
import { offlineDialogue, offlineExplain } from "@/lib/offline";
import { practiceFor } from "@/lib/practice";
import { randomSeed, seeded } from "@/lib/rng";
import { skillById } from "@/lib/skills";
import type {
  LearnEvent,
  NewLearnEvent,
  Practice,
  StepStatus,
  Unit,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { AskAI, type AskContext } from "./AskAI";
import { CardBuilder, TermReport } from "./CardBuilder";
import { Composer } from "./Composer";
import { StepExplain } from "./StepExplain";
import { ScratchPad } from "./ScratchPad";
import { ExplainHelp } from "./ExplainHelp";
import { FigureView } from "./FigureView";
import { Burst, Confetti, pop, shake } from "./fx";
import { Glossed } from "./Glossed";
import {
  BackLink,
  Bubble,
  Button,
  Card,
  fade,
  Note,
  StageTag,
  stagger,
  StatusTag,
  Typing,
} from "./ui";
import { MathText } from "./MathText";

type Stage =
  | "intro"
  | "diagnose"
  | "record"
  | "explain"
  | "learn"
  | "practice"
  | "dialogue"
  | "result";
type Mode = "check" | "learn";
type Judged = { stepId: string; status: StepStatus }[];

const STAGES: Record<Mode, { key: Stage; label: string }[]> = {
  check: [
    { key: "diagnose", label: "診断" },
    { key: "record", label: "記録" },
    { key: "explain", label: "解説" },
    { key: "practice", label: "演習" },
    { key: "dialogue", label: "説明" },
  ],
  learn: [
    { key: "learn", label: "解き方" },
    { key: "practice", label: "練習" },
    { key: "dialogue", label: "説明" },
  ],
};
const MAX_ROUNDS = 3;

const optionClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3.5 text-left text-[15px] transition-colors hover:border-primary/50 hover:bg-accent/60";

// カードで答えた結果
type CardResult = {
  built: string; // 組み立てた答え（記録・表示用）
  cards: string[]; // 組んだカード（画面に出し続ける）
  right: boolean;
  stepId: string | null; // まちがえた手順（分からなければ null → 本人に選んでもらう）
  kind: "correct" | "known" | "sign" | "unknown" | "expand";
  expand?: Diagnosis; // 式の展開の、項ごとの見分け
};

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
  // 用語の意味から、その言葉を習う単元に移る
  onOpenUnit: (unitId: string) => void;
}) {
  const {
    unit,
    events,
    focusSteps,
    aiReady,
    offlineFallback,
    onEvent,
    onOffline,
    onExit,
    onOpenUnit,
  } = props;
  // 解説の用語を押したら記録する（どの言葉でつまずきやすいかを数えるため）
  const lookup = (term: string) =>
    onEvent({ kind: "term", unitId: unit.id, term });
  const gloss = { unitId: unit.id, onLookup: lookup, onOpenUnit };
  // AI が使えず、簡易版も止めているときは、説明の判定はできない
  const dialogueBlocked = aiReady === false && !offlineFallback;
  const [stage, setStage] = useState<Stage>("intro");
  const [mode, setMode] = useState<Mode>("check");
  // はじめて学ぶ：いま見ている手順の番号と、手順ごとの解説
  const [learnIndex, setLearnIndex] = useState(0);
  const [lesson, setLesson] = useState<
    ExplainSection[] | null
  >(null);
  // 診断の途中から移ってきたか
  const [switched, setSwitched] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  // 診断で選んだ答え（選んだあとも選択肢を残し、正解・不正解を見せてから次へ進む）
  const [diagPicked, setDiagPicked] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState<string[]>([]);
  // この回、正解した問題で試された手順
  const [okSteps, setOkSteps] = useState<string[]>([]);
  const [explain, setExplain] = useState<
    ExplainSection[] | null
  >(null);
  const [practice, setPractice] = useState<Practice | null>(null);
  const [practiceNo, setPracticeNo] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  // カードで式を組み立てて答える（式の展開の試作）。読める問題のときだけ使う
  const [cardMode, setCardMode] = useState(true);
  const [cardResult, setCardResult] = useState<CardResult | null>(null);
  const [turns, setTurns] = useState<DialogueTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [judged, setJudged] = useState<Judged | null>(null);
  const [firstJudged, setFirstJudged] = useState<Judged | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const step = (id: string) => stepOf(unit, id)!;
  // 重点手順を試す問題から先に出す
  // 作り方がある単元は、開くたびにちがう数字の診断を作る
  const diagnostic = useMemo(
    () =>
      orderDiagnostic(
        unit.makeDiagnostic?.(seeded(randomSeed())) ?? unit.diagnostic,
        focusSteps,
      ),
    [unit, focusSteps],
  );
  // 単元を開いた時点の手順ごとの段階（記録が増えても、この画面の中では動かさない）
  const [before] = useState(() => stepStates(events));

  // この回の間違いを手順ごとに数える。数えるのはプログラム
  const tally = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of mistakes) counts.set(m, (counts.get(m) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [mistakes]);
  const weakSteps = [...new Set([...tally.map(([id]) => id), ...focusSteps])];
  // 問題では正しくできている手順（この回で正解した・前から解けている。この回にまちがえた手順は除く）
  // → 説明の判定で、短い説明でも「言えた」にする
  const solvedSteps = unit.steps
    .map((s) => s.id)
    .filter((id) => {
      if (mistakes.includes(id)) return false;
      const st = before.get(`${unit.id}/${id}`)?.stage;
      return okSteps.includes(id) || st === "solving" || st === "explained";
    });

  const go = (s: Stage) => {
    setStage(s);
    window.scrollTo({ top: 0 });
  };

  // 答えを記録する。問題と選んだ答えはいつも、正しい答えはまちがえたときだけ残す（マイページ・今週の一覧で見せる）
  const answer = (
    source: "診断" | "演習",
    problem: string,
    options: Practice["options"],
    picked: Practice["options"][number],
  ) => {
    const mistakeStep = picked.mistakeStep;
    if (mistakeStep) setMistakes((m) => [...m, mistakeStep]);
    else setOkSteps((s) => [...new Set([...s, ...testedSteps(options)])]);
    // 問題と答えは正解でも残す（ホームの「今週 解いた」で一覧にするため）。正しい答えはまちがえたときだけ
    const detail = {
      problem: problem.slice(0, 300),
      picked: picked.label.slice(0, 300),
      ...(mistakeStep && {
        correct: options.find((o) => o.mistakeStep === null)?.label.slice(0, 300),
      }),
    };
    onEvent({
      kind: "answer",
      unitId: unit.id,
      source,
      stepId: mistakeStep,
      tested: testedSteps(options),
      ...detail,
    });
  };

  const answerDiagnostic = (i: number) => {
    if (diagPicked !== null) return;
    const q = diagnostic[qIndex];
    setDiagPicked(i);
    answer("診断", q.prompt, q.options, q.options[i]);
  };
  const nextDiagnostic = () => {
    setDiagPicked(null);
    if (qIndex + 1 < diagnostic.length) setQIndex(qIndex + 1);
    else go("record");
  };

  const newPractice = () => {
    setPractice(practiceFor(unit, seeded(randomSeed())));
    setPracticeNo((n) => n + 1);
    setPicked(null);
    setCardResult(null);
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

  // はじめて学ぶ：例題を全手順ていねいに解説してもらう（AIが無ければ簡易版）
  const startLearn = async (at = 0, fromDiagnose = false) => {
    if (!practice) newPractice();
    setMode("learn");
    setSwitched(fromDiagnose);
    setLearnIndex(at);
    go("learn");
    if (lesson) return;
    setError(null);
    const req = { unitId: unit.id, weakSteps: [], mode: "intro" as const };
    if (aiReady === false) {
      setLesson(offlineExplain(unit, req).sections);
      return;
    }
    setLoading(true);
    try {
      const res = await ai.explain(req);
      if (!res) onOffline();
      setLesson((res ?? offlineExplain(unit, req)).sections);
    } catch (e) {
      setError((e as Error).message);
      setLesson(offlineExplain(unit, req).sections);
    } finally {
      setLoading(false);
    }
  };

  const expandProblem = useMemo(
    () => (unit.id === "math-expand" && practice ? parseExpandProblem(practice.display) : null),
    [unit.id, practice],
  );
  // カードで答えられる問題か（言葉の答えは選択式のまま）
  const setup = useMemo(() => (practice ? cardSetup(practice) : null), [practice]);
  // カードで答えた結果を記録する（手順が分からないまちがいは、本人が手順を選んでから記録する）
  const recordCard = (r: CardResult) => {
    setCardResult(r);
    if (!practice || (!r.right && !r.stepId)) return;
    answer("演習", practice.display, practice.options, { label: r.built, mistakeStep: r.right ? null : r.stepId });
  };
  const submitCards = (cards: string[]): string | null => {
    if (!practice || cardResult) return null;
    // 式の展開は、項ごとにくわしく見分ける
    if (expandProblem) {
      const d = diagnoseExpand(expandProblem, cards.join(""));
      if (!d) return "式の形になっていません。符号のあとに数や文字が来ているか見てみよう。";
      recordCard({ built: showTokens(cards), cards, right: d.correct, stepId: d.stepId, kind: "expand", expand: d });
      return null;
    }
    if (!setup) return null;
    const j = judgeCards(unit, setup, cards);
    const built = showTokens([...setup.prefix, ...cards]) + setup.suffix;
    recordCard({
      built,
      cards,
      right: j.kind === "correct",
      stepId: j.kind === "known" || j.kind === "sign" ? j.stepId : null,
      kind: j.kind,
    });
    return null;
  };
  // 見分けられなかったまちがい：本人が選んだ手順で記録する
  const chooseMissStep = (stepId: string) => {
    if (!cardResult || cardResult.right || cardResult.stepId) return;
    recordCard({ ...cardResult, stepId });
  };

  const pickPractice = (i: number) => {
    if (!practice || picked !== null) return;
    setPicked(i);
    answer("演習", practice.display, practice.options, practice.options[i]);
  };

  const send = async () => {
    if (!practice || !draft.trim() || loading || dialogueBlocked) return;
    const prevTurns = turns;
    const nextTurns: DialogueTurn[] = [...turns, { student: draft.trim() }];
    setTurns(nextTurns);
    setDraft("");
    setLoading(true);
    setError(null);
    const req = {
      unitId: unit.id,
      problem: practice.display,
      answer: practice.answer,
      turns: nextTurns,
      prev: judged,
      solved: solvedSteps,
    };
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
      setTurns(
        nextTurns.map((x, i) =>
          i === nextTurns.length - 1 ? { ...x, question } : x,
        ),
      );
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
    onEvent(
      (judged ?? []).map((s) => ({
        kind: "explain" as const,
        unitId: unit.id,
        stepId: s.stepId,
        status: s.status,
      })),
    );
    go("result");
  };

  const allSaid = judged?.every((s) => s.status === "said") ?? false;
  const rounds = turns.filter((t) => t.question).length;
  const dialogueDone = allSaid || rounds >= MAX_ROUNDS;
  const stages = STAGES[mode];
  const stageIndex = stages.findIndex((s) => s.key === stage);
  const lessonStep = lesson?.[learnIndex];
  const canCards = expandProblem !== null || setup !== null;
  const useCards = cardMode && canCards;
  // 答えたか・正解か・まちがえた手順（選んで答えた／カードで答えた のどちらでも）
  const answered = picked !== null || cardResult !== null;
  const missStep = cardResult
    ? cardResult.stepId
    : practice && picked !== null
      ? practice.options[picked].mistakeStep
      : null;
  const pickedRight = cardResult ? cardResult.right : answered && missStep === null;

  // 今回いちばん間違えた手順と、同じ力を使う他の単元
  const topSkill = tally[0] ? skillById(step(tally[0][0]).skill) : undefined;
  const sameSkillUnits = topSkill
    ? UNITS.filter(
        (u) =>
          u.id !== unit.id &&
          u.ready &&
          u.steps.some((s) => s.skill === topSkill.id),
      ).map((u) => u.title)
    : [];

  // 質問AIに渡す「いま画面に出ている内容」。解いている途中の問題は、答えを漏らさない検査に使う
  const stepsText = unit.steps
    .map((s, i) => `手順${i + 1} ${s.text}`)
    .join("\n");
  const askContext: AskContext =
    stage === "diagnose"
      ? {
          screen: diagnostic[qIndex].prompt,
          problem: diagnostic[qIndex].prompt,
          answer: diagnostic[qIndex].options.find((o) => o.mistakeStep === null)
            ?.label,
        }
      : (stage === "practice" || stage === "dialogue") && practice
        ? {
            screen: `$<MathText text={practice.display} />\n${stepsText}`,
            problem: practice.display,
            answer: practice.answer,
          }
        : stage === "learn" && lessonStep
          ? {
              screen: `例題：${unit.example}\n手順${learnIndex + 1} ${step(lessonStep.stepId).text}\n${lessonStep.text}\n${step(lessonStep.stepId).fallbackQuestion}`,
            }
          : stage === "explain" && explain
            ? {
                screen: `例題：${unit.example}\n${explain.map((s, i) => `手順${i + 1} ${s.text}`).join("\n")}`,
              }
            : { screen: `例題：${unit.example}\n${stepsText}` };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start lg:gap-10">
      <div className="min-w-0">
        <BackLink onClick={onExit} label="ホーム" />
        <AskAI unitId={unit.id} context={askContext} aiReady={aiReady} />
        {/* 問題を解いている間（診断・練習・説明）に書けるメモ */}
        <ScratchPad show={stage === "diagnose" || stage === "practice" || stage === "dialogue"} />

        {stageIndex >= 0 && (
          <div className="mb-8 lg:hidden">
            <div className="mb-2 flex justify-between text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                {mode === "learn" ? "はじめて学ぶ" : "たしかめる"}・
                {stages[stageIndex].label}
              </span>
              <span>
                {stageIndex + 1} / {stages.length}
              </span>
            </div>
            <div className="flex gap-1">
              {stages.map((s, i) => (
                <span
                  key={s.key}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    i <= stageIndex ? "bg-primary" : "bg-muted",
                  )}
                />
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="mb-6 rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">
            {error}
          </p>
        )}

        <AnimatePresence mode="wait">
          {stage === "intro" && (
            <motion.section key="intro" {...fade} className="space-y-6">
              <h1 className="text-2xl font-bold tracking-tight">
                {unit.title}
              </h1>
              {focusSteps.length > 0 && (
                <Note>
                  <p className="text-sm leading-relaxed">
                    {focusSteps.map((id) => `「${step(id).text}」`).join("")}
                    の問題から出します。
                  </p>
                </Note>
              )}
              <Card className="p-0">
                <ol className="divide-y divide-border">
                  {unit.steps.map((s, i) => {
                    const st = before.get(`${unit.id}/${s.id}`);
                    return (
                      <li
                        key={s.id}
                        className="flex items-center gap-3 px-5 py-3.5 text-[15px]"
                      >
                        <span className="w-4 shrink-0 text-sm text-muted-foreground tabular-nums">
                          {i + 1}
                        </span>
                        <span className="flex-1">
                          {s.text}
                          {/* なぜその段階か（例：2回まちがえ・3問続けて正解） */}
                          {st && st.stage !== "untried" && (
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {stepReason(st)}
                            </span>
                          )}
                        </span>
                        {/* まだ解いていない手順には何も付けない（静かに見せる） */}
                        {st && st.stage !== "untried" && (
                          <StageTag stage={st.stage} />
                        )}
                      </li>
                    );
                  })}
                </ol>
              </Card>
              <div className="space-y-3">
                <PathCard
                  icon={<BookOpen className="size-5" />}
                  title="はじめて学ぶ"
                  who="まだ習っていない・自信がない"
                  flow="解き方を手順ごとに見る → 練習 → 説明"
                  onClick={() => startLearn()}
                />
                <PathCard
                  icon={<ListChecks className="size-5" />}
                  title="たしかめる"
                  who="習った・解いたことがある"
                  flow={`診断${diagnostic.length}問 → まちがえた手順の解説 → 練習 → 説明`}
                  onClick={() => {
                    setMode("check");
                    go("diagnose");
                  }}
                />
              </div>
            </motion.section>
          )}

          {stage === "diagnose" && (
            <motion.section key="diagnose" {...fade} className="space-y-6">
              <p className="text-sm text-muted-foreground">
                問題 {qIndex + 1} / {diagnostic.length}
              </p>
              <AnimatePresence mode="wait">
                <motion.div key={qIndex} {...fade} className="space-y-5">
                  <h2 className="whitespace-pre-wrap text-lg leading-relaxed font-semibold">
                    <MathText text={diagnostic[qIndex].prompt} />
                  </h2>
                  {diagnostic[qIndex].figure && (
                    <FigureView
                      figure={diagnostic[qIndex].figure!}
                      className="mt-4"
                    />
                  )}
                  <motion.div
                    variants={stagger.container}
                    initial="hidden"
                    animate="show"
                    className="space-y-2"
                  >
                    {diagnostic[qIndex].options.map((o, i) => {
                      const show = diagPicked !== null;
                      const correct = o.mistakeStep === null;
                      return (
                        <motion.button
                          key={o.label}
                          variants={stagger.item}
                          animate={show ? (correct ? pop : diagPicked === i ? shake : undefined) : undefined}
                          whileTap={show ? undefined : { scale: 0.98 }}
                          onClick={() => answerDiagnostic(i)}
                          disabled={show}
                          className={cn(
                            optionClass,
                            "flex items-center justify-between gap-3 disabled:cursor-default",
                            show && correct && "border-good bg-good/5 hover:border-good hover:bg-good/5",
                            show &&
                              !correct &&
                              diagPicked === i &&
                              "border-bad/60 bg-bad/5 text-bad hover:border-bad/60 hover:bg-bad/5",
                            show && !correct && diagPicked !== i && "opacity-50 hover:border-border hover:bg-card",
                          )}
                        >
                          <MathText text={o.label} />
                          {show && correct && (
                            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-good text-white">
                              <Check className="size-3.5" strokeWidth={3} />
                            </span>
                          )}
                        </motion.button>
                      );
                    })}
                  </motion.div>
                  {diagPicked !== null ? (
                    <motion.div {...fade} className="space-y-4">
                      {diagnostic[qIndex].options[diagPicked].mistakeStep === null ? (
                        <p className="text-[15px] font-semibold text-good">正解！</p>
                      ) : (
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          <span className="font-semibold text-bad">不正解。</span>
                          まちがえたのは「{step(diagnostic[qIndex].options[diagPicked].mistakeStep!).text}」の所です。
                        </p>
                      )}
                      <Button onClick={nextDiagnostic}>
                        {qIndex + 1 < diagnostic.length ? "次の問題" : "結果を見る"}
                      </Button>
                    </motion.div>
                  ) : (
                    /* あてずっぽうで答えて、まちがった記録が付かないように */
                    <button
                      onClick={() => startLearn(0, true)}
                      className="w-full rounded-xl px-4 py-3 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      わからない → 解き方から学ぶ
                    </button>
                  )}
                </motion.div>
              </AnimatePresence>
            </motion.section>
          )}

          {stage === "record" && (
            <motion.section key="record" {...fade} className="space-y-6">
              <h1 className="text-2xl font-bold tracking-tight">診断の結果</h1>
              {tally.length === 0 ? (
                <p className="leading-relaxed text-muted-foreground">
                  全問正解です。
                </p>
              ) : (
                <>
                  <p className="text-[15px] leading-relaxed">
                    {diagnostic.length}問中
                    <span className="font-semibold text-good"> {diagnostic.length - mistakes.length}問 正解</span>、
                    <span className="font-semibold text-bad">{mistakes.length}問 まちがえ</span>
                    でした。まちがえた問題は、解き方のどの手順でまちがえたかで分けています。
                  </p>
                  <Card className="p-0">
                    <p className="border-b border-border px-5 py-2.5 text-xs font-semibold text-muted-foreground">
                      まちがえた手順
                    </p>
                    <ul className="divide-y divide-border">
                      {tally.map(([id, n]) => (
                        <li
                          key={id}
                          className="flex items-center justify-between gap-3 px-5 py-3.5"
                        >
                          <div>
                            <p className="text-[15px]">
                              <span className="mr-1.5 text-xs text-muted-foreground">
                                手順{unit.steps.findIndex((s) => s.id === id) + 1}
                              </span>
                              {step(id).text}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              使う力：{skillById(step(id).skill)?.name}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-bad/10 px-2.5 py-1 text-xs font-semibold text-bad tabular-nums">
                            {n}問まちがえ
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                  {topSkill && (
                    <Note>
                      <p className="text-sm leading-relaxed">
                        「{topSkill.name}」の力は、ほかの単元でも使います。同じ所でまちがえやすいかもしれません。
                      </p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {[...sameSkillUnits, ...topSkill.alsoIn].join("・")}
                      </p>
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
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                  例：<MathText text={unit.example ?? ""} />
                </p>
                {unit.exampleFigure && (
                  <FigureView figure={unit.exampleFigure} className="mt-3" />
                )}
              </div>
              {loading && (
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Typing />
                  AIが解説を書いています
                </div>
              )}
              {explain && (
                <motion.ol
                  variants={stagger.container}
                  initial="hidden"
                  animate="show"
                  className="space-y-3"
                >
                  {explain.map((s, i) => {
                    const weak = weakSteps.includes(s.stepId);
                    return (
                      <motion.li key={s.stepId} variants={stagger.item}>
                        <Card className={cn(weak && "border-primary/40")}>
                          <p className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="tabular-nums">{i + 1}</span>
                            <span className="font-medium text-foreground">
                              {step(s.stepId).text}
                            </span>
                            {weak && (
                              <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-primary">
                                重点
                              </span>
                            )}
                          </p>
                          <StepExplain section={s} gloss={gloss} className="mt-2" />
                        </Card>
                      </motion.li>
                    );
                  })}
                </motion.ol>
              )}
              <Button
                disabled={loading || !practice}
                onClick={() => go("practice")}
              >
                練習する
              </Button>
            </motion.section>
          )}

          {stage === "learn" && (
            <motion.section key="learn" {...fade} className="space-y-6">
              {switched && (
                <Note>
                  <p className="text-sm leading-relaxed">
                    「はじめて学ぶ」に切りかえました。この問題は記録していません。
                  </p>
                </Note>
              )}
              <div>
                <h1 className="text-2xl font-bold tracking-tight">解き方</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  例題を、手順ごとに1つずつ解いていきます。
                </p>
              </div>
              <Card className="py-5 text-center">
                <p className="text-xs text-muted-foreground">例題</p>
                <p className="mt-1 whitespace-pre-wrap text-xl leading-relaxed font-semibold">
                  <MathText text={unit.example ?? ""} />
                </p>
                {unit.exampleFigure && (
                  <FigureView figure={unit.exampleFigure} className="mt-3" />
                )}
              </Card>

              {loading && !lesson && (
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Typing />
                  AIが解説を書いています
                </div>
              )}

              {lesson && lessonStep && (
                <>
                  {/* 手順の並び（済んだ手順は色つき。押すとその手順に移れる） */}
                  <ol className="flex gap-1.5">
                    {unit.steps.map((s, i) => (
                      <li key={s.id} className="flex-1">
                        <button
                          onClick={() => setLearnIndex(i)}
                          aria-label={`手順${i + 1}`}
                          aria-current={i === learnIndex}
                          className={cn(
                            "h-8 w-full rounded-lg text-xs font-medium tabular-nums transition-colors",
                            i === learnIndex
                              ? "bg-primary text-primary-foreground"
                              : i < learnIndex
                                ? "bg-accent text-primary"
                                : "bg-muted text-muted-foreground",
                          )}
                        >
                          {i + 1}
                        </button>
                      </li>
                    ))}
                  </ol>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={learnIndex}
                      {...fade}
                      className="space-y-4"
                    >
                      <Card>
                        <p className="text-xs text-muted-foreground">
                          手順 {learnIndex + 1} / {unit.steps.length}
                        </p>
                        <Glossed
                          {...gloss}
                          text={step(lessonStep.stepId).text}
                          className="mt-1 text-lg leading-snug font-semibold"
                        />
                        <StepExplain
                          section={lessonStep}
                          gloss={gloss}
                          hideDo={step(lessonStep.stepId).text}
                          className="mt-3"
                        />
                      </Card>
                      <Bubble who="app">
                        {step(lessonStep.stepId).fallbackQuestion}
                      </Bubble>
                      <p className="text-xs text-muted-foreground">
                        答えは書かなくて大丈夫。頭の中で考えてから次へ進んでください。
                      </p>
                    </motion.div>
                  </AnimatePresence>
                  <div className="grid grid-cols-[1fr_2fr] gap-2">
                    <Button
                      tone="plain"
                      disabled={learnIndex === 0}
                      onClick={() => setLearnIndex(learnIndex - 1)}
                    >
                      前へ
                    </Button>
                    {learnIndex + 1 < unit.steps.length ? (
                      <Button onClick={() => setLearnIndex(learnIndex + 1)}>
                        次の手順
                      </Button>
                    ) : (
                      <Button
                        disabled={!practice}
                        onClick={() => go("practice")}
                      >
                        練習する
                      </Button>
                    )}
                  </div>
                </>
              )}
            </motion.section>
          )}

          {stage === "practice" && practice && (
            <motion.section key="practice" {...fade} className="space-y-6">
              <p className="text-sm text-muted-foreground">
                {unit.practicePrompt}
              </p>
              <AnimatePresence mode="wait">
                <motion.div key={practiceNo} {...fade} className="space-y-5">
                  <Card className="py-7 text-center">
                    <p className="whitespace-pre-wrap text-xl leading-relaxed font-semibold">
                      <MathText text={practice.display} />
                    </p>
                    {practice.figure && (
                      <FigureView figure={practice.figure} className="mt-4" />
                    )}
                  </Card>
                  {useCards ? (
                    <CardBuilder
                      keys={expandProblem ? ["x", "y", "^", "+", "−"] : setup!.keys}
                      prefix={expandProblem ? [] : setup!.prefix}
                      suffix={expandProblem ? "" : setup!.suffix}
                      onSubmit={submitCards}
                      answered={cardResult?.cards}
                      status={!cardResult ? "input" : cardResult.right ? "right" : "wrong"}
                      report={
                        cardResult?.expand && !cardResult.right ? (
                          <TermReport d={cardResult.expand} />
                        ) : cardResult?.kind === "known" ? (
                          <p className="rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed">
                            この答えは、よくあるまちがいと同じ形です。
                          </p>
                        ) : cardResult?.kind === "sign" ? (
                          <p className="rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed">
                            数や文字は合っていて、<span className="font-semibold text-bad">符号だけ</span>ちがいます。
                          </p>
                        ) : null
                      }
                    />
                  ) : (
                  <motion.div
                    variants={stagger.container}
                    initial="hidden"
                    animate="show"
                    className="space-y-2"
                  >
                    {practice.options.map((o, i) => {
                      const show = picked !== null;
                      const correct = o.mistakeStep === null;
                      return (
                        <motion.button
                          key={o.label}
                          variants={stagger.item}
                          // 選んだ答えがまちがいなら揺れ、正解の選択肢は弾む
                          animate={
                            show
                              ? correct
                                ? pop
                                : picked === i
                                  ? shake
                                  : undefined
                              : undefined
                          }
                          whileTap={show ? undefined : { scale: 0.98 }}
                          onClick={() => pickPractice(i)}
                          disabled={show}
                          className={cn(
                            optionClass,
                            "relative flex items-center justify-between gap-3 disabled:cursor-default",
                            show &&
                              correct &&
                              "border-good bg-good/5 hover:border-good hover:bg-good/5",
                            show &&
                              !correct &&
                              picked === i &&
                              "border-bad/60 bg-bad/5 text-bad hover:border-bad/60 hover:bg-bad/5",
                            show &&
                              !correct &&
                              picked !== i &&
                              "opacity-50 hover:border-border hover:bg-card",
                          )}
                        >
                          <MathText text={o.label} />
                          {show && correct && (
                            <motion.span
                              initial={{ scale: 0, rotate: -45 }}
                              animate={{ scale: 1, rotate: 0 }}
                              transition={{
                                type: "spring",
                                stiffness: 500,
                                damping: 15,
                              }}
                              className="relative grid size-6 shrink-0 place-items-center rounded-full bg-good text-white"
                            >
                              <Check className="size-3.5" strokeWidth={3} />
                              {picked === i && <Burst trigger={practiceNo} />}
                            </motion.span>
                          )}
                        </motion.button>
                      );
                    })}
                  </motion.div>
                  )}
                  {canCards && !answered && (
                    <button
                      type="button"
                      onClick={() => setCardMode((m) => !m)}
                      className="w-full text-center text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      {cardMode ? "選択肢から選んで答える" : "カードで答えを組み立てて答える"}
                    </button>
                  )}
                </motion.div>
              </AnimatePresence>
              {answered && (
                <motion.div {...fade} className="space-y-4">
                  {pickedRight ? (
                    <motion.p
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 14,
                      }}
                      className="origin-left text-xl font-bold text-good"
                    >
                      正解！
                    </motion.p>
                  ) : (
                    <div className="space-y-1">
                      <p className="text-[15px] font-semibold text-bad">
                        不正解
                      </p>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        正しい答えは{" "}
                        <span className="font-semibold text-foreground">
                          <MathText text={practice.answer} />
                        </span>
                        。
                        {missStep && <>まちがえたのは「{step(missStep).text}」の所です。</>}
                      </p>
                      {!missStep && (
                        <div className="space-y-2 pt-2">
                          <p className="text-sm font-semibold">どの手順でまちがえたと思う？</p>
                          <div className="grid gap-2">
                            {unit.steps.map((st, k) => (
                              <button
                                key={st.id}
                                onClick={() => chooseMissStep(st.id)}
                                className="rounded-xl border border-border bg-card px-4 py-2.5 text-left text-sm hover:border-primary/40 hover:bg-accent/60"
                              >
                                <span className="mr-1.5 text-xs text-muted-foreground">手順{k + 1}</span>
                                {st.text}
                              </button>
                            ))}
                          </div>
                          <p className="text-xs text-muted-foreground">選ぶと、その手順のまちがいとして記録します。</p>
                        </div>
                      )}
                    </div>
                  )}
                  {!pickedRight && missStep && (
                    <button
                      onClick={() =>
                        startLearn(
                          Math.max(
                            0,
                            unit.steps.findIndex(
                              (s) =>
                                s.id === missStep,
                            ),
                          ),
                        )
                      }
                      className="flex w-full items-center justify-between rounded-xl bg-accent px-4 py-3 text-left text-sm font-medium text-primary"
                    >
                      この手順の解き方を見直す
                      <ChevronRight className="size-4" />
                    </button>
                  )}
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
                <p className="whitespace-pre-wrap leading-relaxed font-semibold">
                  <MathText text={practice.display} />
                </p>
                {practice.figure && (
                  <FigureView
                    figure={practice.figure}
                    className="mt-3 max-w-[240px]"
                  />
                )}
              </Card>
              <div className="space-y-4">
                <Bubble who="app">
                  さっきの問題の解き方を、友達に教えるつもりで説明してみて。答えの数字より、何をどの順番でするかが大事。
                </Bubble>
                {turns.length === 0 && !dialogueBlocked && (
                  <ExplainHelp
                    unitId={unit.id}
                    example={unit.example}
                    answer={practice.answer}
                    aiReady={aiReady}
                    stepCount={unit.steps.length}
                  />
                )}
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
                      <li
                        key={s.stepId}
                        className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                      >
                        <span
                          className={cn(
                            s.status === "said" && "text-muted-foreground",
                          )}
                        >
                          {step(s.stepId).text}
                        </span>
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
                <Composer
                  // 英語・国語は数式の記号を出さない
                  extraKeys={unit.subject === "english" || unit.subject === "japanese" ? undefined : (setup?.keys ?? [])}
                  value={draft}
                  onChange={setDraft}
                  onSend={send}
                  sending={loading}
                  remaining={MAX_ROUNDS - rounds}
                  placeholder={
                    turns.length === 0
                      ? "例：まず、〜する。次に、〜。最後に、〜。"
                      : "質問に答えてみよう"
                  }
                />
              )}
            </motion.section>
          )}

          {stage === "result" && practice && judged && (
            <motion.section key="result" {...fade} className="space-y-6">
              {/* 全部の手順を自分の言葉で説明できたら、紙吹雪とバッジ */}
              <Confetti show={allSaid} />
              {allSaid && (
                <motion.div
                  initial={{ scale: 0.4, rotate: -12, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{
                    type: "spring",
                    stiffness: 260,
                    damping: 12,
                    delay: 0.15,
                  }}
                  className="relative overflow-hidden rounded-3xl bg-primary px-5 py-6 text-center text-primary-foreground"
                >
                  <motion.div
                    aria-hidden
                    className="absolute inset-0 bg-[conic-gradient(from_0deg,transparent,rgba(255,255,255,0.18),transparent_30%)]"
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 6,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                  />
                  <motion.p
                    className="relative text-4xl"
                    animate={{ y: [0, -6, 0] }}
                    transition={{
                      duration: 1.4,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  >
                    🎓
                  </motion.p>
                  <p className="relative mt-2 text-lg font-bold">
                    人に教えられるレベル！
                  </p>
                  <p className="relative mt-1 text-sm opacity-85">
                    「{unit.title}」の手順を全部、自分の言葉で説明できました。
                  </p>
                </motion.div>
              )}
              <div>
                <h1 className="text-2xl font-bold tracking-tight">結果</h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {judged.length}手順のうち
                  {judged.filter((s) => s.status === "said").length}
                  手順を説明できました。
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
                      const first =
                        firstJudged?.find((f) => f.stepId === s.stepId)
                          ?.status ?? "missing";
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
                <p className="mt-1.5 whitespace-pre-wrap text-xl font-semibold">
                  <MathText text={practice.answer} />
                </p>
              </Card>
              <Button tone="plain" onClick={onExit}>
                ホームへ
              </Button>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
      {/* 広い画面だけ：右に、この単元の手順・いまどこか・例題を出しておく */}
      <aside className="sticky top-24 hidden space-y-4 lg:block">
        <Card className="space-y-3">
          <p className="text-xs text-muted-foreground">
            {unit.course ?? "単元"}
          </p>
          <p className="font-bold leading-snug">{unit.title}</p>
          {stageIndex >= 0 && (
            <ol className="flex gap-1">
              {stages.map((s, i) => (
                <li
                  key={s.key}
                  className={cn(
                    "flex-1 rounded-md py-1 text-center text-[11px]",
                    i === stageIndex
                      ? "bg-primary font-semibold text-primary-foreground"
                      : i < stageIndex
                        ? "bg-accent text-primary"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {s.label}
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card className="p-0">
          <p className="px-4 pt-3.5 text-xs font-semibold text-muted-foreground">
            この単元の手順
          </p>
          <ol className="mt-1 divide-y divide-border">
            {unit.steps.map((s, i) => {
              const st = before.get(`${unit.id}/${s.id}`);
              const here = stage === "learn" && i === learnIndex;
              return (
                <li
                  key={s.id}
                  className={cn(
                    "flex items-start gap-2.5 px-4 py-2.5 text-sm",
                    here && "bg-accent/60",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 w-4 shrink-0 text-xs tabular-nums",
                      here ? "font-bold text-primary" : "text-muted-foreground",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">{s.text}</span>
                  {st && st.stage !== "untried" && (
                    <StageTag stage={st.stage} />
                  )}
                </li>
              );
            })}
          </ol>
        </Card>
        {unit.example && (
          <Card>
            <p className="text-xs font-semibold text-muted-foreground">例題</p>
            <p className="mt-1 whitespace-pre-wrap text-sm font-medium">
              <MathText text={unit.example ?? ""} />
            </p>
            {unit.exampleFigure && (
              <FigureView
                figure={unit.exampleFigure}
                className="mt-2 max-w-[220px]"
              />
            )}
          </Card>
        )}
      </aside>
    </div>
  );
}

// 入口の選択肢（はじめて学ぶ／たしかめる）
function PathCard(props: {
  icon: React.ReactNode;
  title: string;
  who: string;
  flow: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={props.onClick}
      className="flex w-full items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4 text-left transition-colors hover:border-primary/50 hover:bg-accent/60"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
        {props.icon}
      </span>
      <span className="flex-1">
        <span className="block text-[15px] font-semibold">{props.title}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {props.who}
        </span>
        <span className="mt-1.5 block text-xs text-muted-foreground">
          {props.flow}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}
