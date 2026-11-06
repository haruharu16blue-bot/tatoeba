// 国語「評論の要旨をつかむ」（試作）。文章はこのアプリ用に書いた短いもの。

import type { Unit } from "@/lib/types";
import { fromBank, practice } from "./bank";

const TOOLS =
  "便利な道具は私たちの時間を増やしたように見える。洗濯機も電子レンジも、家事の時間を大きく減らした。しかし、空いた時間はすぐに別の用事で埋まり、人々は以前より忙しいと感じている。道具が時間を生むのではなく、時間の使い方を決めるのは私たち自身なのだ。";
const FAILURE =
  "失敗は避けるべきものだと考えられがちだ。だが、発明の歴史を見ると、多くの発見は予定外の結果から生まれている。失敗を恐れて挑戦をやめれば、その偶然に出会う機会も失う。失敗は、新しいものを生む入口でもある。";

export const essayGist: Unit = {
  id: "japanese-argument",
  subject: "japanese",
  title: "評論の要旨をつかむ",
  ready: true,
  draft: true,
  example: TOOLS,
  practicePrompt: "文章を読んで、筆者の主張に最も近いものを選んでください。",
  steps: [
    {
      id: "j1",
      text: "「しかし」「〜なのだ」などを手がかりに、主張の文を見つける",
      skill: "main-claim",
      fallbackQuestion: "文章の中で、筆者がいちばん言いたそうな文はどこ？ 何を手がかりに探した？",
      keywords: ["しかし", "だが", "なのだ", "最後", "主張", "言いたい", "結論"],
    },
    {
      id: "j2",
      text: "主張と、根拠・具体例を区別する",
      skill: "evidence",
      fallbackQuestion: "「洗濯機も電子レンジも」の文は、主張そのもの？ それとも主張を支える材料？",
      keywords: ["具体例", "例", "根拠", "理由", "材料", "区別"],
    },
    {
      id: "j3",
      text: "言い過ぎず・足りなすぎず、主張を短くまとめる",
      skill: "main-claim",
      fallbackQuestion: "「〜すべきだ」と言い切った選択肢は、本文の言い方より強すぎない？",
      keywords: ["まとめ", "短く", "言い過ぎ", "強すぎ", "一文", "要約"],
    },
  ],
  diagnostic: [
    {
      prompt: `${TOOLS}\n\n筆者の主張に最も近いものは？`,
      options: [
        { label: "時間の使い方を決めるのは、道具ではなく私たち自身だ", mistakeStep: null },
        { label: "洗濯機や電子レンジは家事の時間を減らした", mistakeStep: "j2" },
        { label: "現代の人々は以前より忙しいと感じている", mistakeStep: "j2" },
        { label: "便利な道具は私たちの時間を増やした", mistakeStep: "j1" },
      ],
    },
    {
      prompt: `${TOOLS}\n\n次のうち「具体例」にあたる部分は？`,
      options: [
        { label: "洗濯機も電子レンジも", mistakeStep: null },
        { label: "時間の使い方を決めるのは私たち自身なのだ", mistakeStep: "j2" },
        { label: "人々は以前より忙しいと感じている", mistakeStep: "j2" },
        { label: "便利な道具は私たちの時間を増やしたように見える", mistakeStep: "j2" },
      ],
    },
    {
      prompt: `${FAILURE}\n\nこの文章を一文でまとめると？`,
      options: [
        { label: "失敗は、新しいものを生む入口にもなる", mistakeStep: null },
        { label: "失敗は必ず成功につながるので、どんどん失敗すべきだ", mistakeStep: "j3" },
        { label: "多くの発見は予定外の結果から生まれた", mistakeStep: "j2" },
        { label: "失敗は避けるべきものだ", mistakeStep: "j1" },
      ],
    },
  ],
  makePractice: fromBank([
    practice(
      "地図アプリがあれば、知らない町でも迷わずに目的地に着ける。だが、画面の矢印だけを追っていると、町の景色はほとんど記憶に残らない。迷いながら歩いた道ほど、後でよく覚えているものだ。便利さは、私たちから町を知る機会を少しずつ奪っている。",
      [
        { label: "便利さは、町を知る機会を少しずつ奪っている", mistakeStep: null },
        { label: "地図アプリがあれば迷わずに目的地に着ける", mistakeStep: "j1" },
        { label: "迷いながら歩いた道は、後でよく覚えている", mistakeStep: "j2" },
        { label: "地図アプリは使うべきではない", mistakeStep: "j3" },
      ],
    ),
    practice(
      "読書の価値は、知識が増えることだけではない。物語の登場人物の立場で考えると、自分とは違う考え方に出会う。そうした経験を重ねるうちに、現実の他人の気持ちも想像しやすくなる。読書は、他者を理解する力を育てる練習なのだ。",
      [
        { label: "読書は、他者を理解する力を育てる練習だ", mistakeStep: null },
        { label: "読書をすると知識が増える", mistakeStep: "j1" },
        { label: "登場人物の立場で考えると、違う考え方に出会う", mistakeStep: "j2" },
        { label: "本をたくさん読む人は、必ず優しい人になる", mistakeStep: "j3" },
      ],
    ),
    practice(
      "雨の日の通学は面倒だと思われがちだ。しかし、傘に当たる雨音や、ぬれた道のにおいは、晴れの日には気づかないものだ。いつもと違う天気は、見慣れた道を新しく見せてくれる。面倒に思える変化の中にも、発見の種はある。",
      [
        { label: "面倒に思える変化の中にも、発見の種はある", mistakeStep: null },
        { label: "雨の日の通学は面倒だ", mistakeStep: "j1" },
        { label: "雨の日には、雨音や道のにおいに気づく", mistakeStep: "j2" },
        { label: "雨の日の方が晴れの日よりも良い", mistakeStep: "j3" },
      ],
    ),
  ]),
};
