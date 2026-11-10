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
  { id: "formula", name: "使う公式・定理を選ぶ", alsoIn: ["物理の公式", "化学の計算"] },
  { id: "calc", name: "計算を最後まで正確にする", alsoIn: ["物理の計算", "化学の量的関係"] },
  { id: "case", name: "場合分けをする", alsoIn: ["物理の場合分け", "プログラミングの条件分岐"] },
  { id: "condition", name: "条件・範囲を確かめる", alsoIn: ["物理の単位と条件", "文章題の読み取り"] },
  { id: "graph", name: "図やグラフにして考える", alsoIn: ["物理のグラフ", "資料のグラフ読み取り"] },
  { id: "counting", name: "数え方を決める（もれ・重なりなく）", alsoIn: ["確率の文章題", "情報の場合の数"] },
  { id: "proof", name: "反例や根拠で確かめる", alsoIn: ["論理の文章題", "評論の根拠"] },
  { id: "place-value", name: "位取り（桁の重み）を使う", alsoIn: ["n進法", "データ量の計算"] },
  { id: "unit-convert", name: "単位をそろえる・換算する", alsoIn: ["物質量", "物理の計算"] },
  { id: "logic", name: "条件を論理で組み合わせる", alsoIn: ["集合と命題", "プログラミングの条件分岐"] },
  { id: "voice", name: "能動・受動を見分ける", alsoIn: ["分詞", "関係代名詞"] },
  { id: "word-form", name: "語の形を変える（比較級など）", alsoIn: ["副詞の比較", "品詞の書きかえ"] },
  { id: "signal-word", name: "目印の語から形を選ぶ", alsoIn: ["時制", "前置詞"] },
];

export const skillById = (id: string) => SKILLS.find((s) => s.id === id);
