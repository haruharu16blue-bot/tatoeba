// 単元をまたいで共通するスキルの一覧。
// 手順はどれか1つのスキルに属する。同じスキルを持つ単元どうしが「先回り出題」でつながる。

import type { Skill } from "@/lib/types";

export const SKILLS: Skill[] = [
  { id: "rearrange", name: "式を整理する（移項・=0の形）", alsoIn: ["連立方程式", "不等式"] },
  { id: "sign", name: "符号を正しく扱う", alsoIn: ["二次関数のグラフ", "ベクトルの成分"] },
  { id: "precompute", name: "部分を先に計算しておく", alsoIn: ["二次不等式", "二次関数とx軸の共有点"] },
  { id: "substitute", name: "公式や式に代入する", alsoIn: ["三角比", "数列の一般項"] },
  { id: "simplify", name: "約分・最も簡単な形にする", alsoIn: ["平方根の計算", "比の計算"] },
  { id: "rate", name: "変化の割合（傾き）を求める", alsoIn: ["速さ・時間・道のり", "微分の入口"] },
  { id: "count", name: "数を数えて両辺を比べる", alsoIn: ["物質量の計算", "イオン反応式"] },
  { id: "notation", name: "決まった書き方で表す（記号・化学式）", alsoIn: ["イオン式", "集合の記号"] },
  { id: "verb-form", name: "動詞の形を作る（過去分詞など）", alsoIn: ["受動態", "過去完了形"] },
  { id: "time-signal", name: "時を表す語から形を選ぶ", alsoIn: ["過去進行形", "未来の表現"] },
  { id: "main-claim", name: "筆者・資料の主張を見つける", alsoIn: ["小論文", "資料読解"] },
  { id: "evidence", name: "主張と根拠・具体例を区別する", alsoIn: ["小論文", "実験レポート"] },
  { id: "cause-effect", name: "原因と結果をつなぐ", alsoIn: ["地理の産業立地", "化学反応の条件"] },
  { id: "order", name: "出来事や手順の順番を押さえる", alsoIn: ["物語文の読解", "実験の手順"] },
];

export const skillById = (id: string) => SKILLS.find((s) => s.id === id);
