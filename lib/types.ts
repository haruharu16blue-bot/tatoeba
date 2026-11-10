// アプリ全体で使う型。
// 「手順」が、診断・記録・解説・演習・対話の全部をつなぐ背骨になる。
// 手順はそれぞれ「スキル」（単元をまたいで共通する力）に属し、先回り予測はスキル単位で考える。

import type { Figure } from "@/lib/figure";
export type SubjectId = "math" | "english" | "science" | "japanese" | "social" | "information";

export type Subject = { id: SubjectId; name: string };

// 単元をまたいで共通する力。例：「符号を正しく扱う」は一次方程式にも二次関数にも出てくる
export type Skill = {
  id: string;
  name: string;
  // まだアプリに無い単元で、このスキルが出てくるもの（表示用）
  alsoIn: string[];
};

export type Step = {
  id: string;
  text: string;
  skill: string;
  // AIを使えないときに出す、用意済みの問い
  fallbackQuestion: string;
  // AIを使えないときの簡易判定に使う言葉（どれか1つでも説明に出てくれば「言えた」）
  keywords: string[];
  // AIの問いにこれが入っていたら、手順をそのまま教えてしまっている（答え漏れ検査で止める）
  giveaways?: string[];
};

export type Choice = { label: string; mistakeStep: string | null };

// figure：問題の図（あれば問題文の下に描く。lib/figure.ts）
export type DiagnosticQuestion = { prompt: string; options: Choice[]; figure?: Figure };

export type Practice = {
  display: string;
  answer: string;
  options: Choice[];
  figure?: Figure;
};

// 乱数。演習を種（seed）から作れるようにして、同じ問題を再現・検査できるようにする
export type Rng = () => number;

export type Unit = {
  id: string;
  subject: SubjectId;
  title: string;
  // 科目（数学I・数学A など）。ホームで並べるときに使う
  course?: string;
  ready: boolean;
  // 仮の単元（中身が試作）なら true。画面に「試作」と出す
  draft?: boolean;
  example?: string;
  // 例題の図（あれば「はじめて学ぶ」や解説の例題の下に描く）
  exampleFigure?: Figure;
  practicePrompt?: string;
  steps: Step[];
  diagnostic: DiagnosticQuestion[];
  // 診断を毎回ちがう数字で作る（あれば diagnostic の代わりに使う。diagnostic は見本）
  makeDiagnostic?: (rng: Rng) => DiagnosticQuestion[];
  // 演習の作り方は2通り（両方あってもよい。出し方は lib/practice.ts の practiceFor）
  // ・makePractice：プログラムで作る（数学・理科・英文法。答えは計算で決まる）
  // ・bank：用意済みの問題（国語・社会など）。確認済みの追加問題（lib/units/questions）も混ぜて出す
  makePractice?: (rng: Rng) => Practice;
  bank?: Practice[];
};

// 記録の出どころ
export type Source = "診断" | "演習" | "対話" | "撮影";

export type StepStatus = "said" | "vague" | "missing";

// 答案がどのテストのものか（本人が書く。全部任意）
export type TestKind = "中間" | "期末" | "小テスト" | "模試" | "宿題" | "その他";
export type TestInfo = {
  kind: TestKind;
  name: string; // 例：1学期中間。空なら種類だけ
  date: string; // YYYY-MM-DD（テストを受けた日）
  score?: number; // 点数（書きたい人だけ）
};

// 記録は「出来事」の列として残す。数える・予測するのはすべてここから計算する
export type LearnEvent =
  | {
      id: string;
      at: number;
      kind: "answer";
      unitId: string;
      source: Exclude<Source, "対話">;
      // 間違えた手順。正解なら null
      stepId: string | null;
      // この問題で試された手順（正解したら、これらを「できた」と数える）
      tested: string[];
      // 何をまちがえたかを見せるための中身（古い記録には無い）
      problem?: string;
      picked?: string;
      correct?: string;
      // 答案から記録したとき、どのテストか（本人が書いたときだけ）
      test?: TestInfo;
    }
  | {
      id: string;
      at: number;
      kind: "explain";
      unitId: string;
      stepId: string;
      status: StepStatus;
    }
  | {
      id: string;
      at: number;
      // 解説の中の用語を押して、意味を見た
      kind: "term";
      unitId: string;
      term: string;
    };

export type NewLearnEvent = LearnEvent extends infer E ? (E extends LearnEvent ? Omit<E, "id" | "at"> : never) : never;

// 旧形式（v1）の記録。読み込み時に LearnEvent へ移す
export type MistakeRecord = {
  id: string;
  unitId: string;
  stepId: string;
  source: Source;
  at: number;
};
