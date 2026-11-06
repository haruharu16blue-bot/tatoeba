// 社会「歴史の出来事の因果」（試作）。演習は用意済みの問題から選ぶ。

import type { Unit } from "@/lib/types";
import { fromBank, practice } from "./bank";

export const historyCause: Unit = {
  id: "social-cause-effect",
  subject: "social",
  title: "歴史の出来事の因果",
  ready: true,
  draft: true,
  example: "開国（1854年）→ 生糸の輸出が増える → 国内の品不足 → 物価が上がる",
  practicePrompt: "最も適切なものを選んでください。",
  steps: [
    {
      id: "h1",
      text: "出来事が起きた順番（年代）を押さえる",
      skill: "order",
      fallbackQuestion: "その出来事は、聞かれている出来事より前？ 後？ 後なら原因になれる？",
      keywords: ["順番", "年代", "前", "後", "先に", "年"],
    },
    {
      id: "h2",
      text: "原因と結果を矢印でつなぐ",
      skill: "cause-effect",
      fallbackQuestion: "「AだからBになった」と言うとき、A と B はどっちが原因？",
      keywords: ["原因", "結果", "だから", "ため", "つながり", "矢印", "因果"],
    },
    {
      id: "h3",
      text: "資料（数字・史料）を根拠にして説明する",
      skill: "evidence",
      fallbackQuestion: "その説明が正しいと、どの資料を見れば確かめられる？",
      keywords: ["資料", "根拠", "数字", "グラフ", "表", "史料", "データ"],
    },
  ],
  diagnostic: [
    {
      prompt: "次の出来事を古い順に並べたものは？ A：ペリー来航　B：日米和親条約　C：大政奉還",
      options: [
        { label: "A → B → C", mistakeStep: null },
        { label: "B → A → C", mistakeStep: "h1" },
        { label: "A → C → B", mistakeStep: "h1" },
        { label: "C → A → B", mistakeStep: "h1" },
      ],
    },
    {
      prompt: "開国後、国内の物価が急に上がった主な原因は？",
      options: [
        { label: "貿易が始まり、生糸などが大量に輸出されて品不足になったから", mistakeStep: null },
        { label: "大政奉還が行われたから", mistakeStep: "h1" },
        { label: "鎖国が始まったから", mistakeStep: "h2" },
        { label: "米が豊作だったから", mistakeStep: "h2" },
      ],
    },
    {
      prompt: "産業革命で工場が増えた「結果」として最も適切なものは？",
      options: [
        { label: "農村から都市へ人が移り、都市の人口が増えた", mistakeStep: null },
        { label: "蒸気機関が改良された", mistakeStep: "h2" },
        { label: "工場で働く人が減った", mistakeStep: "h2" },
        { label: "農業を始める人が急に増えた", mistakeStep: "h2" },
      ],
    },
    {
      prompt: "「開国後、生糸の輸出が増えた」と説明するとき、根拠として最も適切な資料は？",
      options: [
        { label: "開国前後の、品目別の輸出量の表", mistakeStep: null },
        { label: "当時の人物の肖像画", mistakeStep: "h3" },
        { label: "現在の日本の貿易額のグラフ", mistakeStep: "h3" },
        { label: "江戸城の写真", mistakeStep: "h3" },
      ],
    },
  ],
  makePractice: fromBank([
    practice("元寇（モンゴルの襲来）のあと、御家人が幕府に不満をもった主な理由は？", [
      { label: "戦っても新しい領地が得られず、十分な恩賞がもらえなかったから", mistakeStep: null },
      { label: "モンゴルが日本を支配したから", mistakeStep: "h2" },
      { label: "御家人が戦いに参加しなかったから", mistakeStep: "h2" },
      { label: "鎌倉幕府がまだ開かれていなかったから", mistakeStep: "h1" },
    ]),
    practice("第一次世界大戦中、日本が好景気になった主な理由は？", [
      { label: "ヨーロッパからの輸出が減り、日本の製品がアジアなどで多く売れたから", mistakeStep: null },
      { label: "関東大震災で復興の仕事が増えたから", mistakeStep: "h1" },
      { label: "日本が主な戦場になったから", mistakeStep: "h2" },
      { label: "世界恐慌が起きたから", mistakeStep: "h1" },
    ]),
    practice("1973年の石油危機の「結果」として最も適切なものは？", [
      { label: "物価が急に上がり、高度経済成長が終わった", mistakeStep: null },
      { label: "高度経済成長が始まった", mistakeStep: "h1" },
      { label: "石油の値段が大きく下がった", mistakeStep: "h2" },
      { label: "東京オリンピックが開かれた", mistakeStep: "h1" },
    ]),
  ]),
};
