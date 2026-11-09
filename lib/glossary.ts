// 数学の用語の一覧。解説の中でこの言葉が出たら下線を引き、押すと意味が出る。
// ・meaning：1〜2文。答えを言うためではなく、解説を読むための材料
// ・example：小さな例（無くてもよい）
// ・unit：その言葉を習う単元。いま開いている単元と違えば「その単元を学ぶ」に飛べる
// ・aka：同じ意味の別の書き方（例：「判別式D」）
// 下書き：先生・班の確認がまだ。確認したら reviewed を true にする。

export type Term = { term: string; aka?: string[]; meaning: string; example?: string; unit?: string };

export const GLOSSARY_REVIEWED = false;

export const GLOSSARY: Term[] = [
  // ── 式の基本
  { term: "項", meaning: "式の中で、+ や − で区切られた1つ1つのかたまり。", example: "x² + 3x − 4 の項は x²、3x、−4 の3つ" },
  { term: "方程式", meaning: "文字に特定の値を入れたときだけ成り立つ等式。成り立たせる値をその方程式の解という。", example: "2x + 1 = 7 は x = 3 のとき成り立つ" },
  { term: "等式", meaning: "等号 = で2つの式が等しいことを表した式。" },
  { term: "累乗", meaning: "同じ数や文字を何回かかけたもの。", example: "2³ = 2×2×2 = 8" },
  { term: "自然数", meaning: "1, 2, 3, … と続く正の整数。" },
  { term: "整数", meaning: "…, −2, −1, 0, 1, 2, … のように、小数や分数の部分がない数。" },
  { term: "実数", meaning: "有理数と無理数をあわせた数。数直線上の点で表せる数。" },
  { term: "座標", meaning: "平面上の点の位置を (x, y) の2つの数で表したもの。", example: "原点から右に2、上に3の点は (2, 3)" },
  { term: "原点", meaning: "x 軸と y 軸が交わる点 (0, 0)。" },
  { term: "比例", meaning: "y = ax のように、x が2倍・3倍になると y も2倍・3倍になる関係。" },
  { term: "単項式", meaning: "数や文字のかけ算だけでできた式。", example: "3x²、−5ab、7" },
  { term: "多項式", meaning: "単項式を + や − でつないだ式。", example: "x² + 3x − 4" },
  { term: "同類項", meaning: "文字の部分（文字の種類と次数）が同じ項。係数をたしひきして1つにまとめられる。", example: "5x と −3x は同類項で、まとめると 2x" },
  { term: "係数", meaning: "項の中で、文字にかかっている数の部分。", example: "−5x² の係数は −5" },
  { term: "定数項", meaning: "文字をふくまない、数だけの項。", example: "x² + 3x − 4 の定数項は −4" },
  { term: "次数", meaning: "項でかけ合わされている文字の個数。多項式では、いちばん大きい項の次数をその式の次数という。", example: "3x²y の次数は 3、x³ + x の次数は 3" },
  { term: "分配法則", meaning: "かっこの外の数や式を、かっこの中の各項にそれぞれかけてよいというきまり。", example: "a(b + c) = ab + ac" },
  { term: "展開", aka: ["展開する"], meaning: "かっこのついた積を、かけ算を実行して多項式の形に直すこと。", example: "(x + 2)(x + 3) = x² + 5x + 6", unit: "math-expand" },
  { term: "因数分解", meaning: "多項式を、いくつかの式の積の形に直すこと。展開の逆。", example: "x² + 5x + 6 = (x + 2)(x + 3)", unit: "math-factorize" },
  { term: "因数", meaning: "積の形にしたときの、1つ1つの式や数。", example: "(x + 2)(x + 3) の因数は x + 2 と x + 3" },
  { term: "共通因数", meaning: "すべての項に共通してふくまれている因数。かっこの外にくくり出せる。", example: "2x² − 8x の共通因数は 2x", unit: "math-factorize" },
  { term: "移項", meaning: "等式や不等式で、項の符号を変えて反対側の辺に移すこと。", example: "x + 3 = 5 → x = 5 − 3", unit: "math-linear-equation" },
  { term: "左辺", meaning: "等号や不等号の左側にある式。" },
  { term: "右辺", meaning: "等号や不等号の右側にある式。" },
  { term: "両辺", meaning: "等号や不等号の左右の式の両方。両辺に同じことをしても等式は成り立つ。" },
  { term: "符号", meaning: "数の前の + や −。正の数か負の数かを表す。" },
  { term: "絶対値", meaning: "数直線上で、その数と 0 との距離。いつも 0 以上になる。複素数では、複素数平面で原点からの距離。", example: "|−3| = 3、|3| = 3", unit: "math-absolute-value" },
  { term: "逆数", meaning: "かけると 1 になる数。分数なら分子と分母を入れかえた数。", example: "2/3 の逆数は 3/2" },
  { term: "通分", meaning: "分母がちがう分数を、分母がそろうように直すこと。", example: "1/2 + 1/3 = 3/6 + 2/6" },
  { term: "約分", meaning: "分数の分子と分母を同じ数でわって、簡単にすること。", example: "6/8 = 3/4" },
  { term: "代入", meaning: "式の文字に、数や別の式を当てはめること。", example: "x = 2 を x² + 1 に代入すると 5" },

  // ── 根号・方程式・不等式
  { term: "根号", meaning: "平方根を表す記号 √。", unit: "math-radical" },
  { term: "平方根", meaning: "2乗すると a になる数。正の数 a の平方根は √a と −√a の2つ。", example: "9 の平方根は 3 と −3", unit: "math-radical" },
  { term: "有理化", aka: ["分母の有理化"], meaning: "分母に √ がふくまれる分数を、分母に √ がない形に直すこと。", example: "1/√2 = √2/2", unit: "math-radical" },
  { term: "有理数", meaning: "整数 / 整数（分母は 0 以外）の分数で表せる数。", example: "3、−1/2、0.25" },
  { term: "無理数", meaning: "分数で表せない数。小数にすると、くり返さずに無限に続く。", example: "√2、π" },
  { term: "一次方程式", meaning: "文字の次数が 1 の方程式。", example: "2x + 3 = 7", unit: "math-linear-equation" },
  { term: "二次方程式", meaning: "移項して整理すると ax² + bx + c = 0（a ≠ 0）の形になる方程式。", unit: "math-quadratic" },
  { term: "解の公式", meaning: "ax² + bx + c = 0 の解を x = (−b ± √(b² − 4ac)) / 2a で求める公式。", unit: "math-quadratic" },
  { term: "判別式", aka: ["判別式D"], meaning: "二次方程式 ax² + bx + c = 0 の D = b² − 4ac。D の正・0・負で、実数解が2個・1個・0個とわかる。", unit: "math-quadratic" },
  { term: "重解", meaning: "二次方程式の2つの解が同じ値になったもの。判別式 D = 0 のとき。", example: "(x − 2)² = 0 の解 x = 2" },
  { term: "実数解", meaning: "方程式の解のうち、実数であるもの。" },
  { term: "不等式", meaning: "2つの式の大小を <、>、≦、≧ で表した式。", unit: "math-linear-inequality" },
  { term: "不等号の向き", meaning: "不等式の両辺に負の数をかけたりわったりすると、不等号の向きが逆になる。", example: "−2x < 6 → x > −3", unit: "math-linear-inequality" },
  { term: "連立方程式", meaning: "2つ以上の方程式を同時に成り立たせる文字の値を求めるもの。" },

  // ── 集合と命題
  { term: "集合", meaning: "はっきり区別できるものの集まり。", unit: "math-set-logic" },
  { term: "要素", meaning: "集合にふくまれる1つ1つのもの。" },
  { term: "部分集合", meaning: "集合 A のすべての要素が集合 B にもふくまれるとき、A は B の部分集合という。" },
  { term: "補集合", meaning: "全体の中で、その集合にふくまれない要素の集まり。" },
  { term: "共通部分", meaning: "2つの集合の両方にふくまれる要素の集まり。A ∩ B。" },
  { term: "和集合", meaning: "2つの集合の少なくとも一方にふくまれる要素の集まり。A ∪ B。" },
  { term: "命題", meaning: "正しいか正しくないか（真か偽か）がはっきり決まる文や式。", unit: "math-set-logic" },
  { term: "反例", meaning: "「p ならば q」が偽であることを示す例。p は満たすが q は満たさないもの。", example: "「x² = 1 ならば x = 1」の反例は x = −1" },
  { term: "必要条件", meaning: "「p ならば q」が真のとき、q は p であるための必要条件。", unit: "math-set-logic" },
  { term: "十分条件", meaning: "「p ならば q」が真のとき、p は q であるための十分条件。", unit: "math-set-logic" },
  { term: "必要十分条件", meaning: "「p ならば q」と「q ならば p」がどちらも真のとき。p と q は同じ意味になる。" },
  { term: "対偶", meaning: "「p ならば q」に対して「q でないならば p でない」。もとの命題と真偽が一致する。" },

  // ── 関数・グラフ
  { term: "関数", meaning: "x の値を1つ決めると、y の値がただ1つ決まる関係。" },
  { term: "傾き", meaning: "直線で、x が 1 増えたときの y の増え方。y = ax + b の a。", unit: "math-linear-function" },
  { term: "切片", meaning: "グラフが y 軸と交わる点の y 座標。y = ax + b の b。", unit: "math-linear-function" },
  { term: "変化の割合", meaning: "(y の増加量) / (x の増加量)。一次関数では傾きと等しい。", unit: "math-linear-function" },
  { term: "平方完成", meaning: "ax² + bx + c を a(x − p)² + q の形に直すこと。グラフの頂点がわかる。", unit: "math-quad-graph" },
  { term: "頂点", meaning: "図形のかどの点。放物線では折り返しの点で、y = a(x − p)² + q の頂点は (p, q)。", unit: "math-quad-graph" },
  { term: "放物線", meaning: "二次関数のグラフの形。左右対称で、対称の線を軸という。", unit: "math-quad-graph" },
  { term: "定義域", meaning: "関数で、x がとってよい値の範囲。", unit: "math-quad-maxmin" },
  { term: "値域", meaning: "定義域の x に対して、y がとる値の範囲。" },
  { term: "最大値", meaning: "その範囲で y がとるいちばん大きい値。", unit: "math-quad-maxmin" },
  { term: "最小値", meaning: "その範囲で y がとるいちばん小さい値。", unit: "math-quad-maxmin" },
  { term: "上に凸", meaning: "グラフが山の形にふくらんでいること。y = ax² で a < 0 のとき。" },
  { term: "下に凸", meaning: "グラフが谷の形にへこんでいること。y = ax² で a > 0 のとき。" },
  { term: "共有点", meaning: "2つのグラフが交わったり接したりしている点。" },

  // ── 図形と計量
  { term: "三角比", meaning: "直角三角形の辺の比 sin・cos・tan のこと。", unit: "math-trig-ratio" },
  { term: "正弦定理", meaning: "三角形で a / sin A = b / sin B = c / sin C = 2R（R は外接円の半径）。", unit: "math-sine-cosine" },
  { term: "余弦定理", meaning: "三角形で a² = b² + c² − 2bc cos A。2辺とその間の角から残りの辺を求められる。", unit: "math-sine-cosine" },
  { term: "外接円", meaning: "三角形の3つの頂点をすべて通る円。" },
  { term: "内角", meaning: "多角形の内側にある角。三角形の内角の和は 180°。" },

  // ── データの分析・統計
  { term: "平均値", meaning: "データの値をすべてたして、データの個数でわった値。", unit: "math-data-analysis" },
  { term: "中央値", meaning: "データを小さい順に並べたとき、真ん中にくる値。個数が偶数なら真ん中2つの平均。", unit: "math-data-analysis" },
  { term: "最頻値", meaning: "データの中でいちばん多く出てくる値。" },
  { term: "偏差", meaning: "1つ1つのデータの値から平均値をひいたもの。" },
  { term: "分散", meaning: "偏差の2乗の平均。データの散らばりの大きさを表す。", unit: "math-data-analysis" },
  { term: "標準偏差", meaning: "分散の正の平方根。データと同じ単位で散らばりを表す。", unit: "math-data-analysis" },
  { term: "四分位数", meaning: "データを小さい順に並べて4等分する位置の値。第1・第2（中央値）・第3四分位数。" },
  { term: "相関係数", meaning: "2つのデータの直線的な関係の強さを表す −1 から 1 までの値。" },
  { term: "確率変数", meaning: "とる値ごとに確率が決まっている変数。", unit: "math-stat-inference" },
  { term: "期待値", meaning: "確率変数の値に、その確率をかけてすべてたしたもの。平均的にとる値。", unit: "math-stat-inference" },
  { term: "二項分布", meaning: "確率 p で起こることを n 回くり返したとき、起こる回数の分布。B(n, p)。", unit: "math-stat-inference" },
  { term: "正規分布", meaning: "平均を中心に左右対称の山の形をした分布。" },
  { term: "標準化", meaning: "Z = (X − 平均) / 標準偏差 として、平均 0・標準偏差 1 にそろえること。" },
  { term: "信頼区間", meaning: "母集団の平均などがふくまれると、ある確からしさ（例：95%）で言える範囲。", unit: "math-stat-inference" },
  { term: "母平均", meaning: "調べたい集団全体（母集団）の平均。" },
  { term: "標本", meaning: "母集団から取り出して実際に調べた一部。" },

  // ── 場合の数と確率
  { term: "順列", meaning: "いくつかのものから選んで、順番をつけて並べる並べ方。nPr。", unit: "math-perm-comb" },
  { term: "組合せ", meaning: "いくつかのものから、順番を考えずに選ぶ選び方。nCr。", unit: "math-perm-comb" },
  { term: "階乗", meaning: "1 から n までの整数をすべてかけた数。n!。", example: "4! = 4×3×2×1 = 24" },
  { term: "樹形図", meaning: "起こり方を木の枝のように書き出した図。数えもれを防げる。" },
  { term: "余事象", meaning: "「その事柄が起こらない」という事象。確率は 1 からひいて求められる。", unit: "math-probability" },
  { term: "排反", meaning: "2つの事象が同時には起こらないこと。" },
  { term: "独立", meaning: "一方が起こるかどうかが、もう一方の起こりやすさに影響しないこと。" },
  { term: "反復試行", meaning: "同じ条件の試行を何回もくり返すこと。" },
  { term: "条件付き確率", meaning: "A が起こったとわかっているときに B が起こる確率。P(B | A) = P(A ∩ B) / P(A)。", unit: "math-cond-prob" },

  // ── 図形の性質・整数
  { term: "角の二等分線", meaning: "角をちょうど半分に分ける直線。三角形では、向かいの辺を両側の辺の比に分ける。", unit: "math-angle-bisector" },
  { term: "方べきの定理", meaning: "円と交わる2本の直線について、交点までの長さの積が等しくなる定理。PA·PB = PC·PD。", unit: "math-power-of-point" },
  { term: "接線", meaning: "曲線や円にただ1点で接する直線。", unit: "math-derivative" },
  { term: "最大公約数", meaning: "2つ以上の整数に共通する約数のうち、いちばん大きいもの。", unit: "math-euclid" },
  { term: "最小公倍数", meaning: "2つ以上の整数に共通する倍数のうち、いちばん小さい正の数。" },
  { term: "互除法", aka: ["ユークリッドの互除法"], meaning: "わり算の余りでわっていくことをくり返して、最大公約数を求める方法。", unit: "math-euclid" },
  { term: "互いに素", meaning: "2つの整数の最大公約数が 1 であること。" },
  { term: "n進法", meaning: "n ごとに位が1つ上がる数の表し方。2進法なら 0 と 1 だけで表す。", unit: "math-base-n" },

  // ── 数学II
  { term: "二項定理", meaning: "(a + b)ⁿ を展開したときの各項の係数が nCr になるという定理。", unit: "math-binomial" },
  { term: "虚数単位", meaning: "2乗すると −1 になる数 i。", unit: "math-complex-calc" },
  { term: "複素数", meaning: "a + bi（a, b は実数、i は虚数単位）の形の数。", unit: "math-complex-calc" },
  { term: "実部", meaning: "複素数 a + bi の a の部分。" },
  { term: "虚部", meaning: "複素数 a + bi の b の部分（i はつけない）。" },
  { term: "共役複素数", aka: ["共役な複素数"], meaning: "a + bi に対する a − bi。かけると実数になる。", unit: "math-complex-calc" },
  { term: "解と係数の関係", meaning: "ax² + bx + c = 0 の2つの解 α, β について、α + β = −b/a、αβ = c/a。", unit: "math-vieta" },
  { term: "剰余の定理", meaning: "整式 P(x) を x − a でわった余りは P(a) に等しい。", unit: "math-factor-theorem" },
  { term: "因数定理", meaning: "P(a) = 0 ならば、整式 P(x) は x − a でわり切れる。", unit: "math-factor-theorem" },
  { term: "組立除法", meaning: "整式を x − a でわる計算を、係数だけで速く行う方法。" },
  { term: "加法定理", meaning: "sin(α + β) = sin α cos β + cos α sin β のように、角の和や差の三角関数を表す公式。", unit: "math-addition-formula" },
  { term: "弧度法", meaning: "角の大きさを、半径 1 の円の弧の長さで表す方法。180° = π。" },
  { term: "単位円", meaning: "原点を中心とする半径 1 の円。三角関数の値を座標で読める。" },
  { term: "指数", meaning: "aⁿ で、何回かけるかを表す右上の数 n。", unit: "math-exp-log" },
  { term: "指数法則", meaning: "aᵐ × aⁿ = aᵐ⁺ⁿ、(aᵐ)ⁿ = aᵐⁿ など、指数の計算のきまり。", unit: "math-exp-log" },
  { term: "対数", meaning: "a を何乗すると M になるかを表す数。logₐ M。", example: "log₂ 8 = 3", unit: "math-exp-log" },
  { term: "真数", meaning: "対数 logₐ M の M。正の数でなければならない。" },
  { term: "導関数", meaning: "関数 f(x) の各点での傾きを表す関数 f′(x)。", unit: "math-derivative" },
  { term: "微分", aka: ["微分する"], meaning: "関数から導関数を求めること。グラフの各点での傾きがわかる。", unit: "math-derivative" },
  { term: "微分係数", meaning: "x = a での導関数の値 f′(a)。その点での接線の傾き。", unit: "math-derivative" },
  { term: "増減表", meaning: "f′(x) の符号と f(x) の増加・減少をまとめた表。極値を求めるのに使う。", unit: "math-derivative" },
  { term: "極大値", meaning: "増加から減少に変わる点での関数の値。", unit: "math-derivative" },
  { term: "極小値", meaning: "減少から増加に変わる点での関数の値。", unit: "math-derivative" },
  { term: "極値", meaning: "極大値と極小値をまとめた呼び方。", unit: "math-derivative" },
  { term: "不定積分", meaning: "微分すると f(x) になる関数 F(x) + C を求めること。", unit: "math-integral-area" },
  { term: "原始関数", meaning: "微分すると f(x) になる関数 F(x)。" },
  { term: "積分定数", meaning: "不定積分につける定数 C。微分すると消えるので、何でもよい。" },
  { term: "定積分", meaning: "F(b) − F(a) で求める値。グラフと x 軸で囲まれた面積の計算に使う。", unit: "math-integral-area" },

  // ── 数学B
  { term: "数列", meaning: "数を一列に並べたもの。", unit: "math-sequence" },
  { term: "初項", meaning: "数列の最初の項。", unit: "math-sequence" },
  { term: "一般項", meaning: "どの項にも当てはまる形で表した項。数列では第 n 項を n の式で表したもの。", unit: "math-sequence" },
  { term: "公差", meaning: "等差数列で、となりの項との差。", unit: "math-sequence" },
  { term: "公比", meaning: "等比数列で、となりの項との比。", unit: "math-sequence" },
  { term: "等差数列", meaning: "となりの項との差がいつも同じ数列。", example: "2, 5, 8, 11, …", unit: "math-sequence" },
  { term: "等比数列", meaning: "となりの項との比がいつも同じ数列。", example: "3, 6, 12, 24, …", unit: "math-sequence" },
  { term: "階差数列", meaning: "となりの項の差を並べてできる数列。" },
  { term: "漸化式", meaning: "前の項から次の項を決める式。", example: "aₙ₊₁ = 2aₙ + 1", unit: "math-recurrence" },
  { term: "特性方程式", meaning: "aₙ₊₁ = paₙ + q の形の漸化式を解くときに使う α = pα + q。", unit: "math-recurrence" },

  // ── 数学C
  { term: "ベクトル", meaning: "向きと大きさをもつ量。矢印で表す。", unit: "math-vector-dot" },
  { term: "内積", meaning: "2つのベクトルの a⃗·b⃗ = |a⃗||b⃗| cos θ。成分なら x どうし、y どうしの積の和。", unit: "math-vector-dot" },
  { term: "成分", meaning: "ベクトルを (x, y) のように座標で表したときの数。" },
  { term: "なす角", meaning: "2つのベクトルや直線がつくる角。" },
  { term: "極形式", meaning: "複素数を r(cos θ + i sin θ) の形で表したもの。", unit: "math-complex-plane" },
  { term: "偏角", meaning: "複素数平面で、原点からその点への向きが実軸の正の向きとなす角 θ。", unit: "math-complex-plane" },
  { term: "ド・モアブルの定理", meaning: "(cos θ + i sin θ)ⁿ = cos nθ + i sin nθ。", unit: "math-complex-plane" },
  { term: "焦点", meaning: "楕円・双曲線・放物線を決めるもとになる点。", unit: "math-conic" },
  { term: "楕円", meaning: "2つの焦点からの距離の和が一定の点の集まり。", unit: "math-conic" },
  { term: "双曲線", meaning: "2つの焦点からの距離の差が一定の点の集まり。", unit: "math-conic" },
  { term: "漸近線", meaning: "曲線が限りなく近づいていく直線。" },
  { term: "準線", meaning: "放物線で、焦点とともに形を決める直線。放物線上の点は焦点と準線から等距離。" },

  // ── 数学III
  { term: "極限", meaning: "x を限りなく近づけたときに、式の値が限りなく近づいていく値。lim で表す。", unit: "math-limit" },
  { term: "収束", meaning: "限りなくある値に近づくこと。", unit: "math-limit" },
  { term: "発散", meaning: "ある値に近づかないこと。∞ や −∞ に向かうものや振動するものがある。", unit: "math-limit" },
  { term: "不定形", meaning: "∞/∞ や 0/0 のように、そのままでは極限が決まらない形。式を変形してから求める。", unit: "math-limit" },
  { term: "合成関数", meaning: "関数の中に関数が入ったもの。f(g(x))。", unit: "math-diff-rules" },
  { term: "置換積分", meaning: "式の一部を別の文字におきかえて積分する方法。", unit: "math-integral-methods" },
  { term: "部分積分", meaning: "積の形の積分を ∫f g′ dx = fg − ∫f′g dx で計算する方法。", unit: "math-integral-methods" },
];

// 言葉 → 用語。長い言葉から先に照らす（「因数分解」を「因数」より先に）
const ENTRIES = GLOSSARY.flatMap((t) => [t.term, ...(t.aka ?? [])].map((w) => ({ word: w, term: t })));
ENTRIES.sort((a, b) => b.word.length - a.word.length);
const PATTERN = new RegExp(ENTRIES.map((e) => e.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");
const BY_WORD = new Map(ENTRIES.map((e) => [e.word, e.term]));

export const termByName = (name: string) => GLOSSARY.find((t) => t.term === name);

export type Piece = string | { word: string; term: Term };

// 文を「ふつうの文字」と「用語」に分ける。同じ用語は1つの文の中で最初の1回だけ印を付ける（下線だらけにしない）
export function splitTerms(text: string): Piece[] {
  const out: Piece[] = [];
  const seen = new Set<string>();
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    const term = BY_WORD.get(m[0])!;
    if (seen.has(term.term)) continue;
    seen.add(term.term);
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ word: m[0], term });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

// AIへの指示に足す：一覧の言葉は言いかえずにそのまま使う（下線が引けるように）
export const TERM_RULE = "用語は教科書どおりの言い方（例：同類項・係数・平方完成・判別式）で書き、自分で言いかえません。";
