// 英語（高等学校学習指導要領 平成30年告示 外国語「英語コミュニケーションⅠ」「論理・表現Ⅰ」の文法事項）と
// 地理総合（「(1) 地図や地理情報システムで捉える現代世界」の時差）。試作。
// 英語は表から文をルールで作り、誤答は「どの手順のミスか」から作る。時差はプログラムが計算する。

import { pick } from "@/lib/rng";
import { defineUnit } from "@/lib/units/math/define";
import { ri } from "@/lib/units/math/fmt";

// ── 受動態
type PassiveItem = {
  one: string; // 単数の主語
  many: string; // 複数の主語
  base: string;
  s3: string; // 三人称単数現在
  past: string;
  pp: string;
  now: string[]; // 現在の文で続ける語
  then: string[]; // 過去の文で続ける語
};
const PASSIVE: PassiveItem[] = [
  { one: "This song", many: "These songs", base: "sing", s3: "sings", past: "sang", pp: "sung", now: ["by many people"], then: ["at the festival last year"] },
  { one: "This book", many: "These books", base: "write", s3: "writes", past: "wrote", pp: "written", now: ["in easy English"], then: ["in 1905", "by a famous writer"] },
  { one: "The window", many: "The windows", base: "break", s3: "breaks", past: "broke", pp: "broken", now: ["easily"], then: ["by Ken yesterday"] },
  { one: "This temple", many: "These temples", base: "build", s3: "builds", past: "built", pp: "built", now: ["of wood"], then: ["about 400 years ago"] },
  { one: "The room", many: "The rooms", base: "clean", s3: "cleans", past: "cleaned", pp: "cleaned", now: ["every day"], then: ["this morning"] },
  { one: "This bag", many: "These bags", base: "make", s3: "makes", past: "made", pp: "made", now: ["in Italy"], then: ["by my grandmother"] },
  { one: "The letter", many: "The letters", base: "send", s3: "sends", past: "sent", pp: "sent", now: ["by email these days"], then: ["to me last week"] },
];

export const passive = defineUnit({
  id: "english-passive",
  subject: "english",
  course: "英語コミュニケーションⅠ",
  title: "受動態",
  example: "This song is sung by many people.",
  practicePrompt: "（ ）内の動詞を正しい形にして、空所に入るものを選んでください。",
  steps: [
    ["q1", "主語の数（単数・複数）と時制に合わせて be動詞を選ぶ", "verb-form", "主語が These songs で現在の文なら、be動詞は is？ are？", ["be動詞", "is", "are", "was", "were", "単数", "複数"]],
    ["q2", "動詞を過去分詞にする", "verb-form", "be動詞のあとの動詞は、過去形と過去分詞のどっち？", ["過去分詞", "分詞", "written", "sung", "形"]],
    ["q3", "主語が「される側」かを確かめて、受動態にするかを決める", "voice", "This song は「歌う」側？ 「歌われる」側？", ["される", "受け身", "受動", "能動", "by"]],
  ],
  gens: [
    (r) => {
      const it = pick(r, PASSIVE);
      const many = r() < 0.4;
      const past = r() < 0.5;
      const subj = many ? it.many : it.one;
      const be = past ? (many ? "were" : "was") : many ? "are" : "is";
      const otherBe = past ? (many ? "was" : "were") : many ? "is" : "are";
      const rest = pick(r, past ? it.then : it.now);
      // 能動のまま：現在なら主語に合わせた形、過去なら過去形
      const active = past ? it.past : many ? it.base : it.s3;
      return {
        q: `${subj} ___ (${it.base}) ${rest}.`,
        a: `${be} ${it.pp}`,
        w: [
          [`${otherBe} ${it.pp}`, "q1"],
          [`${be} ${it.past === it.pp ? it.base : it.past}`, "q2"],
          [active, "q3"],
        ],
      };
    },
  ],
});

// ── 比較
type Adj = { base: string; er: string; est: string; wrongEr: string; wrongEst: string };
const ADJ: Adj[] = [
  { base: "tall", er: "taller", est: "tallest", wrongEr: "more tall", wrongEst: "most tall" },
  { base: "big", er: "bigger", est: "biggest", wrongEr: "biger", wrongEst: "bigest" },
  { base: "easy", er: "easier", est: "easiest", wrongEr: "easyer", wrongEst: "easyest" },
  { base: "large", er: "larger", est: "largest", wrongEr: "more large", wrongEst: "most large" },
  { base: "interesting", er: "more interesting", est: "most interesting", wrongEr: "interestinger", wrongEst: "interestingest" },
  { base: "popular", er: "more popular", est: "most popular", wrongEr: "popularer", wrongEst: "popularest" },
  { base: "good", er: "better", est: "best", wrongEr: "gooder", wrongEst: "goodest" },
];
const COMP: { thing: string; adj: string[]; other: string; group: string; groupIn: boolean }[] = [
  { thing: "Ken", adj: ["tall"], other: "his brother", group: "his class", groupIn: true },
  { thing: "This box", adj: ["big", "large"], other: "that one", group: "the five", groupIn: false },
  { thing: "This question", adj: ["easy"], other: "the last one", group: "all the questions", groupIn: false },
  { thing: "This movie", adj: ["interesting", "popular", "good"], other: "that one", group: "the three", groupIn: false },
  { thing: "Soccer", adj: ["popular"], other: "baseball", group: "our school", groupIn: true },
];

export const comparison = defineUnit({
  id: "english-comparison",
  subject: "english",
  course: "論理・表現Ⅰ",
  title: "比較（比較級・最上級）",
  example: "Ken is taller than his brother.",
  practicePrompt: "（ ）内の語を正しい形にして、空所に入るものを選んでください。",
  steps: [
    ["c1", "比較級・最上級の形を作る（-er/-est、more/most、不規則な形）", "word-form", "interesting の比較級は interestinger？ more interesting？", ["-er", "more", "most", "不規則", "better", "best", "形"]],
    ["c2", "than・the 〜 of/in・as 〜 as を目印に、原級・比較級・最上級のどれを使うか決める", "signal-word", "文に than があったら、どの形を使う？", ["than", "the", "as", "目印", "比較級", "最上級", "原級"]],
    ["c3", "最上級のあとは、範囲なら in、仲間の数なら of を使う", "signal-word", "「クラスの中で」は in？ of？", ["in", "of", "範囲", "仲間", "数"]],
  ],
  gens: [
    // 比較級
    (r) => {
      const c = pick(r, COMP);
      const name = pick(r, c.adj);
      const a = ADJ.find((x) => x.base === name)!;
      return {
        q: `${c.thing} is ___ (${a.base}) than ${c.other}.`,
        a: a.er,
        w: [
          [a.wrongEr, "c1"],
          [a.est, "c2"],
          [a.base, "c2"],
        ],
      };
    },
    // 最上級
    (r) => {
      const c = pick(r, COMP);
      const name = pick(r, c.adj);
      const a = ADJ.find((x) => x.base === name)!;
      return {
        q: `${c.thing} is the ___ (${a.base}) ${c.groupIn ? "in" : "of"} ${c.group}.`,
        a: a.est,
        w: [
          [a.wrongEst, "c1"],
          [a.er, "c2"],
          [a.base, "c2"],
        ],
      };
    },
    // 最上級のあとの in / of
    (r) => {
      const c = pick(r, COMP);
      const name = pick(r, c.adj);
      const a = ADJ.find((x) => x.base === name)!;
      return {
        q: `${c.thing} is the ${a.est} ___ ${c.group}.`,
        a: c.groupIn ? "in" : "of",
        w: [
          [c.groupIn ? "of" : "in", "c3"],
          ["than", "c2"],
          ["as", "c2"],
        ],
      };
    },
  ],
});

// ── 地理総合：時差
// lon：標準時の経度（東経を＋、西経を−）。サマータイムは考えない
const CITIES = [
  { name: "ロンドン", lon: 0 },
  { name: "カイロ", lon: 30 },
  { name: "モスクワ", lon: 45 },
  { name: "バンコク", lon: 105 },
  { name: "シドニー", lon: 150 },
  { name: "ニューヨーク", lon: -75 },
  { name: "ロサンゼルス", lon: -120 },
  { name: "リオデジャネイロ", lon: -45 },
];
const TOKYO = 135;
// 経度差を「東経・西経を気にせず引き算／足し算」してしまったときの値（手順1のまちがい）
const wrongDiff = (lon: number) => (lon < 0 ? TOKYO - -lon : TOKYO + lon);
const lonText = (lon: number) => (lon === 0 ? "経度 0 度" : lon > 0 ? `東経 ${lon} 度` : `西経 ${-lon} 度`);
// 1月10日 h 時を基準に、d 時間ずらした日時
function shift(h: number, d: number): string {
  let day = 10;
  let t = h + d;
  while (t < 0) {
    t += 24;
    day--;
  }
  while (t >= 24) {
    t -= 24;
    day++;
  }
  return `1月${day}日 ${t}時`;
}

export const timeDifference = defineUnit({
  id: "social-time-difference",
  subject: "social",
  course: "地理総合",
  title: "時差の計算",
  example: "東京（東経135度）が1月10日 9時のとき、ロンドン（経度0度）は何日の何時？",
  steps: [
    ["t1", "2地点の経度差を求める（東経と西経なら足す）", "calc", "東経135度と西経75度の経度差は何度？", ["経度差", "足す", "東経", "西経", "引く"]],
    ["t2", "経度差 ÷ 15 で時差を出す（15度で1時間）", "formula", "経度が 15 度ちがうと、何時間の時差？", ["15", "割る", "1時間", "時差"]],
    ["t3", "東にある地点ほど時刻が進んでいることから、足すか引くかを決める（日付もまたぐ）", "sign", "東京から見て西の都市は、時刻が進んでいる？ 遅れている？", ["東", "西", "進ん", "遅れ", "日付"]],
  ],
  gens: [
    // 時差は何時間か
    (r) => {
      const c = pick(r, CITIES);
      const diff = Math.abs(TOKYO - c.lon);
      const wrong = Math.abs(wrongDiff(c.lon));
      return {
        q: `東京（東経 135 度）と${c.name}（${lonText(c.lon)}）の時差は何時間？（サマータイムは考えない）`,
        a: `${diff / 15}`,
        w: [
          [`${wrong / 15}`, "t1"],
          [`${diff}`, "t2"],
          [`${diff / 15 + 1}`, "t2"],
        ],
      };
    },
    // 東京の時刻から、その都市の時刻
    (r) => {
      const c = pick(r, CITIES);
      const h = ri(r, 0, 23);
      const d = (c.lon - TOKYO) / 15;
      const wrongD = (Math.sign(d) * Math.abs(wrongDiff(c.lon))) / 15;
      return {
        q: `東京（東経 135 度）が 1月10日 ${h}時のとき、${c.name}（${lonText(c.lon)}）は何日の何時？（サマータイムは考えない）`,
        a: shift(h, d),
        w: [
          [shift(h, -d), "t3"],
          [`1月10日 ${(((h + d) % 24) + 24) % 24}時`, "t3"],
          [shift(h, wrongD), "t1"],
        ],
      };
    },
  ],
});

export const ENGLISH_HS = [passive, comparison];
export const SOCIAL_HS = [timeDifference];
