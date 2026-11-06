// 英語「現在完了形」（試作）。演習は用意済みの問題から選ぶ。

import type { Unit } from "@/lib/types";
import { fromBank, practice } from "./bank";

export const presentPerfect: Unit = {
  id: "english-present-perfect",
  subject: "english",
  title: "現在完了形",
  ready: true,
  draft: true,
  example: "She has lived in Tokyo since 2020.",
  practicePrompt: "（ ）内の動詞を正しい形にして、空所に入るものを選んでください。",
  steps: [
    {
      id: "p1",
      text: "主語に合わせて have / has を選ぶ",
      skill: "verb-form",
      fallbackQuestion: "主語が She のとき、have と has のどっちを使う？",
      keywords: ["has", "have", "主語", "三人称", "単数"],
    },
    {
      id: "p2",
      text: "動詞を過去分詞にする",
      skill: "verb-form",
      fallbackQuestion: "have のあとの動詞は、原形・過去形・過去分詞のどれ？",
      keywords: ["過去分詞", "分詞", "seen", "been", "known", "形を変え"],
      giveaways: ["過去分詞にする"],
    },
    {
      id: "p3",
      text: "for / since / ago など時を表す語から時制を決める",
      skill: "time-signal",
      fallbackQuestion: "文に「two hours ago」があったら、それはもう終わった話？ 今まで続いている話？",
      keywords: ["since", "for", "ago", "時を表す", "時制", "続いて", "終わった"],
    },
  ],
  diagnostic: [
    {
      prompt: "She ___ in Tokyo since 2020.",
      options: [
        { label: "has lived", mistakeStep: null },
        { label: "have lived", mistakeStep: "p1" },
        { label: "has live", mistakeStep: "p2" },
        { label: "lived", mistakeStep: "p3" },
      ],
    },
    {
      prompt: "I ___ my homework two hours ago.",
      options: [
        { label: "finished", mistakeStep: null },
        { label: "have finished", mistakeStep: "p3" },
        { label: "have finish", mistakeStep: "p2" },
        { label: "has finished", mistakeStep: "p3" },
      ],
    },
    {
      prompt: "We have ___ this movie three times.",
      options: [
        { label: "seen", mistakeStep: null },
        { label: "saw", mistakeStep: "p2" },
        { label: "see", mistakeStep: "p2" },
        { label: "seeing", mistakeStep: "p2" },
      ],
    },
    {
      prompt: "He has been sick ___ last Monday.",
      options: [
        { label: "since", mistakeStep: null },
        { label: "for", mistakeStep: "p3" },
        { label: "ago", mistakeStep: "p3" },
        { label: "from", mistakeStep: "p3" },
      ],
    },
  ],
  makePractice: fromBank([
    practice("They ___ (know) each other for ten years.", [
      { label: "have known", mistakeStep: null },
      { label: "has known", mistakeStep: "p1" },
      { label: "have knew", mistakeStep: "p2" },
      { label: "knew", mistakeStep: "p3" },
    ]),
    practice("My brother ___ (lose) his key, so he can't open the door.", [
      { label: "has lost", mistakeStep: null },
      { label: "have lost", mistakeStep: "p1" },
      { label: "has losed", mistakeStep: "p2" },
      { label: "lost last year", mistakeStep: "p3" },
    ]),
    practice("I ___ (be) to Kyoto twice.", [
      { label: "have been", mistakeStep: null },
      { label: "has been", mistakeStep: "p1" },
      { label: "have be", mistakeStep: "p2" },
      { label: "went", mistakeStep: "p3" },
    ]),
  ]),
};
