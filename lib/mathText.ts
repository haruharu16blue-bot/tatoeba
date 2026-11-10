// 文の中の分数（3/4、(1 ± √5)/2、4√3/3、(x² − 4)/(x − 2) など）を見つけて、分子と分母に分ける。
// 画面はこれを縦の分数で描く（app/components/MathText.tsx）。
// ・分子・分母がかっこでくくってあれば、かっこの中身を使う（縦にすれば、かっこはいらない）
// ・「(1/3)x」のように分数だけをくくったかっこも外す
// ・前の符号（−3/2 の −）は分数の外に残す

export type MathPiece = string | { num: string; den: string };

const ATOM = "0-9A-Za-zα-ωπ√.¹²³⁰-⁹₀-₉∞";
const ATOM_END = new RegExp(`[${ATOM}]+$`);
const ATOM_START = new RegExp(`^[${ATOM}]+`);
const UNIT_DEN = new Set(["s", "s²", "h", "mol", "L", "kg", "g", "m", "K", "m²", "m³"]);

// s[open] が「(」のとき、対応する「)」の位置
function closeOf(s: string, open: number): number {
  let d = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "(") d++;
    if (s[i] === ")" && --d === 0) return i;
  }
  return -1;
}
// s[close] が「)」のとき、対応する「(」の位置
function openOf(s: string, close: number): number {
  let d = 0;
  for (let i = close; i >= 0; i--) {
    if (s[i] === ")") d++;
    if (s[i] === "(" && --d === 0) return i;
  }
  return -1;
}

export function splitFractions(text: string): MathPiece[] {
  const out: MathPiece[] = [];
  let rest = text;
  for (;;) {
    const found = findFraction(rest);
    if (!found) break;
    const { start, end, num, den } = found;
    let before = rest.slice(0, start);
    let after = rest.slice(end);
    // 分数だけをくくったかっこ「(1/3)」は外す
    if (before.endsWith("(") && after.startsWith(")")) {
      before = before.slice(0, -1);
      after = after.slice(1);
    }
    if (before) out.push(before);
    out.push({ num, den });
    rest = after;
  }
  if (rest) out.push(rest);
  return out;
}

function findFraction(s: string): { start: number; end: number; num: string; den: string } | null {
  for (let i = s.indexOf("/"); i >= 0; i = s.indexOf("/", i + 1)) {
    // 分子：「/」の前（空白は飛ばす）
    let l = i - 1;
    while (l >= 0 && s[l] === " ") l--;
    let start: number;
    let num: string;
    if (s[l] === ")") {
      start = openOf(s, l);
      if (start < 0) continue;
      num = s.slice(start + 1, l);
    } else {
      const m = ATOM_END.exec(s.slice(0, l + 1));
      if (!m) continue;
      start = l + 1 - m[0].length;
      num = m[0];
    }
    // 分母：「/」の後
    let r = i + 1;
    while (r < s.length && s[r] === " ") r++;
    let end: number;
    let den: string;
    if (s[r] === "(") {
      const c = closeOf(s, r);
      if (c < 0) continue;
      den = s.slice(r + 1, c);
      end = c + 1;
    } else {
      const m = ATOM_START.exec(s.slice(r));
      if (!m) continue;
      den = m[0];
      end = r + m[0].length;
    }
    if (!num.trim() || !den.trim()) continue;
    // m/s・g/mol などの単位は分数にしない
    if (/^[A-Za-zΩ]+$/.test(num.trim()) && UNIT_DEN.has(den.trim())) continue;
    return { start, end, num: num.trim(), den: den.trim() };
  }
  return null;
}
