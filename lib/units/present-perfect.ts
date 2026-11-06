// 英語「現在完了形」（試作）。演習は主語・動詞・時を表す語の表から、ルールで作る。
// 誤答は「どの手順のミスか」から作る：have/has の取り違え（p1）、動詞の形（p2）、時を表す語と時制（p3）。

import { pick, shuffle } from "@/lib/rng";
import type { Practice, Rng, Unit } from "@/lib/types";

type Subject = { en: string; third: boolean };
type Verb = {
  base: string;
  past: string;
  pp: string;
  // 「動詞の形」をまちがえたときの形（過去分詞のつもりで書いてしまう形）
  wrongForm: string;
  // 続いていることを言える目的語・場所
  rest: string[];
};

export const SUBJECTS: Subject[] = [
  { en: "I", third: false },
  { en: "You", third: false },
  { en: "We", third: false },
  { en: "They", third: false },
  { en: "He", third: true },
  { en: "She", third: true },
  { en: "Ken", third: true },
  { en: "My sister", third: true },
];

export const VERBS: Verb[] = [
  { base: "live", past: "lived", pp: "lived", wrongForm: "live", rest: ["in Osaka", "in this town"] },
  { base: "know", past: "knew", pp: "known", wrongForm: "knew", rest: ["Ms. Sato", "this song"] },
  { base: "study", past: "studied", pp: "studied", wrongForm: "study", rest: ["English", "the guitar"] },
  { base: "play", past: "played", pp: "played", wrongForm: "play", rest: ["tennis", "the piano"] },
  { base: "have", past: "had", pp: "had", wrongForm: "have", rest: ["this bike", "a dog"] },
  { base: "be", past: "was", pp: "been", wrongForm: "be", rest: ["in the brass band", "busy"] },
  { base: "want", past: "wanted", pp: "wanted", wrongForm: "want", rest: ["a new phone", "to visit Kyoto"] },
];

// 続いている期間（現在完了）と、終わった時（過去形）
const SINCE_FOR = ["since 2020", "since last April", "for three years", "for a long time", "since I was ten"];
const AGO = ["two years ago", "last week", "yesterday", "in 2019"];

const pastOf = (v: Verb, s: Subject) => (v.base === "be" ? (s.en === "You" || s.en === "We" || s.en === "They" ? "were" : "was") : v.past);

// 1問ぶんの正解と誤答を作る
export function perfectChoices(s: Subject, v: Verb, rest: string, time: string, continuing: boolean) {
  const aux = s.third ? "has" : "have";
  const otherAux = s.third ? "have" : "has";
  const display = `${s.en} ___ (${v.base}) ${rest} ${time}.`;
  if (continuing) {
    const answer = `${aux} ${v.pp}`;
    return {
      display,
      answer,
      options: [
        { label: answer, mistakeStep: null },
        { label: `${otherAux} ${v.pp}`, mistakeStep: "p1" },
        { label: `${aux} ${v.wrongForm}`, mistakeStep: "p2" },
        { label: pastOf(v, s), mistakeStep: "p3" },
      ],
    };
  }
  // 「〜前に」「昨日」など終わった時を表す語があるときは過去形
  const answer = pastOf(v, s);
  return {
    display,
    answer,
    options: [
      { label: answer, mistakeStep: null },
      { label: `${aux} ${v.pp}`, mistakeStep: "p3" },
      { label: `${otherAux} ${v.pp}`, mistakeStep: "p3" },
      { label: v.base === "be" ? "be" : v.base, mistakeStep: "p2" },
    ],
  };
}

function makePractice(rng: Rng): Practice {
  for (;;) {
    const s = pick(rng, SUBJECTS);
    const v = pick(rng, VERBS);
    // 「She has lived ... since I was ten」は主語と I がずれて不自然なので、since I was ten は主語が I のときだけ
    const continuing = rng() < 0.7;
    const time = pick(rng, continuing ? SINCE_FOR : AGO);
    if (time === "since I was ten" && s.en !== "I") continue;
    const made = perfectChoices(s, v, pick(rng, v.rest), time, continuing);
    if (new Set(made.options.map((o) => o.label)).size < 4) continue;
    return { display: made.display, answer: made.answer, options: shuffle(rng, made.options) };
  }
}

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
  makePractice,
};
