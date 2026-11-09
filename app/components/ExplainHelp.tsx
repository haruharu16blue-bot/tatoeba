"use client";

// 説明を書くときの手がかり。白紙で「説明して」と言われても、何をどんな形で書けばいいか分からないので、
// ・何を書くか（何をするか・なぜか。答えの数字だけではない）
// ・書き方の見本：その単元の例題で、AIが書いたもの（いま解いた練習とは数字がちがう）。
//   AIが使えない・練習の答えが入ってしまったときは、別の単元の用意済みの見本を出す
// を出す。会話の中に小さなリンクとして置き、押すと開く。書き出しのことばは Composer にある。

import { ChevronDown, Lightbulb } from "lucide-react";
import { useState } from "react";
import { ai } from "@/lib/api";
import { checkLeak } from "@/lib/guard";
import { cn } from "@/lib/utils";
import { Typing } from "./ui";

// AIが使えないときの見本。いま学んでいる単元とは別の単元のものを出す
const SAMPLES = [
  {
    unitId: "math-linear-equation",
    problem: "2x + 3 = 7 を解く",
    text: "まず、3 を右辺に移項する。移項すると符号が変わるから −3 になって、2x = 4。次に、両辺を x の係数の 2 で割る。最後に x = 2 になる。",
  },
  {
    unitId: "math-expand",
    problem: "(x + 2)(x + 4) を展開する",
    text: "まず、前のかっこの x と 2 を、後ろのかっこの x と 4 にそれぞれかける。かけ忘れがないように4つ全部書く。次に、x の項どうしをまとめる。最後に x² + 6x + 8 になる。",
  },
];

type Sample = { problem: string; text: string; own: boolean };

export function ExplainHelp(props: {
  unitId: string;
  example?: string;
  stepCount: number;
  // いま説明する練習問題の答え。見本にこれが入っていたら使わない
  answer: string;
  aiReady: boolean | null;
}) {
  const [open, setOpen] = useState(false);
  const [sample, setSample] = useState<Sample | null>(null);
  const [loading, setLoading] = useState(false);

  const fallback = (): Sample => {
    const s = SAMPLES.find((x) => x.unitId !== props.unitId)!;
    return { problem: s.problem, text: s.text, own: false };
  };

  // 初めて開いたときに、その単元の見本を取りに行く
  const toggle = async () => {
    setOpen(!open);
    if (sample || loading) return;
    if (props.aiReady === false || !props.example) return setSample(fallback());
    setLoading(true);
    try {
      const res = await ai.explain({ unitId: props.unitId, weakSteps: [], mode: "sample" });
      const text = res?.sections[0]?.text;
      setSample(text && !checkLeak(text, props.answer, []).leaked ? { problem: props.example, text, own: true } : fallback());
    } catch {
      setSample(fallback());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pl-[42px]">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full px-1 py-0.5 text-sm text-primary underline-offset-4 hover:underline"
      >
        <Lightbulb className="size-4" />
        何を書けばいい？
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-2 space-y-3 rounded-2xl bg-muted/70 px-4 py-3.5 text-sm leading-relaxed">
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>
              式や答えだけでなく、<b className="text-foreground">何をするか</b>を順番に（手順は{props.stepCount}つくらい）
            </li>
            <li>「なぜそうするか」「気をつけること」もあるとよい</li>
            <li>きれいな文でなくて大丈夫。足りない所はあとで聞かれます</li>
          </ul>
          <div className="rounded-xl bg-card px-3.5 py-3">
            {sample ? (
              <>
                <p className="text-xs text-muted-foreground">
                  見本（{sample.own ? "例題" : "別の単元の問題"}：{sample.problem}）
                </p>
                <p className="mt-1 whitespace-pre-wrap">{sample.text}</p>
              </>
            ) : (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Typing />
                見本を用意しています
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
