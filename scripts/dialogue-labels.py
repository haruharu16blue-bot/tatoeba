# 対話判定の「人の判定」を、班のメンバーが付けるための表。
#   python scripts/dialogue-labels.py make     … data/eval/dialogue.json から data/eval/dialogue-labels.xlsx を作る
#   python scripts/dialogue-labels.py import   … 付け終わった表を読み、dialogue.json の labels を置き換える
# 判定A・判定B は別々の人が、相手の判定を見ずに付ける。2人の判定がちがった所は一覧に出すので、話し合って判定Aを直す。
# 開発者の仮の判定は表に出さない（引きずられないように）。
import json, os, sys
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSON = os.path.join(ROOT, "data", "eval", "dialogue.json")
XLSX = os.path.join(ROOT, "data", "eval", "dialogue-labels.xlsx")
JA = {"said": "言えた", "vague": "あいまい", "missing": "言えていない"}
EN = {v: k for k, v in JA.items()}

def steps_of():
  # 手順の文は単元の定義から取る（node で読む）
  import subprocess
  code = 'import { UNITS } from "@/lib/catalog"; console.log(JSON.stringify(Object.fromEntries(UNITS.map(u => [u.id, { title: u.title, steps: u.steps.map(s => [s.id, s.text]) }]))));'
  tmp = os.path.join(ROOT, "scripts", "_steps-dump.ts")
  open(tmp, "w", encoding="utf-8").write(code)
  try:
    out = subprocess.run("npx tsx --conditions=react-server scripts/_steps-dump.ts", cwd=ROOT, shell=True, capture_output=True, text=True, encoding="utf-8", check=True).stdout
  finally:
    os.remove(tmp)
  return json.loads(out.strip().splitlines()[-1])

def make():
  cases = json.load(open(JSON, encoding="utf-8"))["cases"]
  units = steps_of()
  wb = Workbook()
  how = wb.active
  how.title = "付け方"
  for r in [
    ["対話の判定の「正解」を付ける表"],
    [],
    ["1. 「判定」シートの各行は、生徒の説明1つ × 手順1つです。"],
    ["2. その説明で、その手順が言えているかを、判定A（または判定B）の欄で選びます。"],
    ["   言えた：自分の言葉で正しく言えている（言い方がちがっても中身が合っていればOK）"],
    ["   あいまい：触れているが不正確・あいまい。答えの数字だけで、何をしたかが書かれていない"],
    ["   言えていない：触れていない"],
    ["3. 中学で習う基本（正負のかけ算・分配法則・移項など）は、きまりや気をつける所が言えれば「言えた」。なぜ成り立つかまでは求めない。"],
    ["4. 「2回目」が○の行は、生徒がこの単元の問題を正しく解けている場面。短く触れているだけでも「言えた」にしてよい。ただし触れていなければ「言えていない」。"],
    ["5. 判定Aと判定Bは別の人が付けます。相手の判定は見ないでください。"],
  ]:
    how.append(r)
  how["A1"].font = Font(bold=True, size=14)
  how.column_dimensions["A"].width = 120

  ws = wb.create_sheet("判定")
  head = ["番号", "単元", "問題", "生徒の説明", "2回目", "手順", "判定A", "判定B", "メモ"]
  ws.append(head)
  for c in cases:
    u = units[c["unitId"]]
    for sid, text in u["steps"]:
      ws.append([c["id"], u["title"], c["problem"], c["student"], "○" if sid in (c.get("solved") or []) else "", f"{sid}: {text}", "", "", ""])
  dv = DataValidation(type="list", formula1='"言えた,あいまい,言えていない"', allow_blank=True)
  ws.add_data_validation(dv)
  dv.add(f"G2:H{ws.max_row}")
  widths = [16, 16, 26, 60, 7, 36, 12, 12, 24]
  for i, w in enumerate(widths):
    ws.column_dimensions[chr(65 + i)].width = w
  fill = PatternFill("solid", fgColor="FFF4E5")
  for cell in ws[1]:
    cell.font = Font(bold=True)
    cell.fill = PatternFill("solid", fgColor="DCE6F5")
  for row in ws.iter_rows(min_row=2):
    for cell in row:
      cell.alignment = Alignment(wrap_text=True, vertical="top")
    row[6].fill = fill
    row[7].fill = fill
  ws.freeze_panes = "G2"
  wb.save(XLSX)
  print(f"作成：{XLSX}（{ws.max_row - 1}行・説明 {len(cases)}件）")

def kappa(pairs):
  n = len(pairs)
  if n == 0: return 0.0
  po = sum(a == b for a, b in pairs) / n
  cats = set(JA)
  pe = sum((sum(a == k for a, _ in pairs) / n) * (sum(b == k for _, b in pairs) / n) for k in cats)
  return 1.0 if pe == 1 else (po - pe) / (1 - pe)

def do_import():
  data = json.load(open(JSON, encoding="utf-8"))
  by_id = {c["id"]: c for c in data["cases"]}
  ws = load_workbook(XLSX)["判定"]
  got, pairs, diff, blank = {}, [], [], 0
  for row in ws.iter_rows(min_row=2, values_only=True):
    cid, step, a, b = row[0], str(row[5]).split(":")[0], row[6], row[7]
    if cid not in by_id: continue
    if a not in EN:
      blank += 1
      continue
    got.setdefault(cid, {})[step] = EN[a]
    if b in EN:
      pairs.append((EN[a], EN[b]))
      if a != b: diff.append(f"  {cid} {step}：A={a} / B={b}")
  done = [cid for cid, labs in got.items() if set(labs) == set(by_id[cid]["labels"])]
  for cid in done:
    by_id[cid]["labels"] = got[cid]
    by_id[cid]["labeledBy"] = "human"
  json.dump(data, open(JSON, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
  print(f"取り込み：{len(done)} / {len(by_id)} 件（判定Aが空の行 {blank}）")
  if pairs:
    agree = sum(a == b for a, b in pairs) / len(pairs)
    print(f"人どうしの一致：{agree:.0%}（{len(pairs)}行）  κ {kappa(pairs):.2f}  ← AIに求める目安の上限")
  if diff:
    print("判定A・Bがちがった所（話し合って判定Aを直し、もう一度取り込む）：")
    print("\n".join(diff))

{"make": make, "import": do_import}[sys.argv[1] if len(sys.argv) > 1 else "make"]()
