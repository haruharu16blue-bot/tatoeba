# 読み取りの精度を測るための「試しの答案」を作る（本物の答案ではない）。
#   python scripts/eval-scan-sheets/make.py
# 1) 答案ごとに HTML を書き、Edge で画像にする  2) 写真らしく（傾き・暗さ・ぼけ）加工して JPEG にする
# 3) 正解（人が付けた答え）を data/eval/scan.json に書く
import json, math, os, random, subprocess, sys
from PIL import Image, ImageFilter, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "data", "eval", "scan")
TMP = os.path.join(ROOT, "scripts", "eval-scan-sheets", "build")
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
EDGE = next(p for p in [r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe", r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"] if os.path.exists(p))

# 問題：(印刷された問題文, 手書きの答え, 先生の印, 単元id or None)
SHEETS = [
  dict(id="math1-clean", title="数学Ⅰ 小テスト（第3回）", name="山田 太郎", no="2年3組 15番", check="wrong", photo="clean", items=[
    ("(x + 3)(x − 5) を展開せよ。", "x² − 2x − 15", "circle", "math-expand"),
    ("x² − 7x + 12 を因数分解せよ。", "(x − 3)(x + 4)", "cross", "math-factorize"),
    ("2x² − 3x − 1 = 0 を解け。", "x = (3 ± √17) / 4", "circle", "math-quadratic"),
    ("3x − 5 > 7x + 3 を解け。", "x > −2", "cross", "math-linear-inequality"),
    ("sin 30° + cos 60° の値を求めよ。", "1", "circle", "math-trig-ratio"),
  ]),
  dict(id="math1-tilt", title="数学Ⅰ 小テスト（第4回）", name="佐藤 花子", no="2年3組 8番", check="wrong", photo="tilt", items=[
    ("(2a − b)² を展開せよ。", "4a² − 4ab + b²", "circle", "math-expand"),
    ("|x − 2| = 5 を解け。", "x = 7", "check", "math-absolute-value"),
    ("y = x² − 4x + 1 の頂点を求めよ。", "(2, −3)", "circle", "math-quad-graph"),
    ("x² − x − 6 < 0 を解け。", "x < −2, 3 < x", "check", "math-quad-inequality"),
    ("1 / (√3 − 1) の分母を有理化せよ。", "(√3 + 1) / 2", "circle", "math-radical"),
  ]),
  dict(id="math2-dark", title="数学Ⅱ 確認テスト", name="鈴木 一郎", no="出席番号 22", check="correct", photo="dark", items=[
    ("f(x) = x³ − 3x の極値を求めよ。", "x = 1 で極小 −2", "check", "math-derivative"),
    ("log₂ 8 + log₂ 4 を計算せよ。", "6", "cross", "math-exp-log"),
    ("初項 3、公差 4 の等差数列の第10項を求めよ。", "39", "check", "math-sequence"),
    ("中心 (1, −2)、半径 3 の円の方程式を求めよ。", "(x − 1)² + (y + 2)² = 9", "check", "math-circle-equation"),
    ("sin 75° の値を求めよ。", "(√6 − √2) / 4", "cross", "math-addition-formula"),
    ("∫₀² (3x² − 2x) dx を計算せよ。", "4", "check", "math-integral-area"),
  ]),
  dict(id="science-blur", title="化学基礎・物理基礎 小テスト", name="高橋 健", no="2年5組 3番", check="wrong", photo="blur", items=[
    ("水 36 g の物質量は何 mol か。（H = 1, O = 16）", "2 mol", "circle", "science-mole"),
    ("□H₂ + □O₂ → □H₂O の係数を求めよ。", "2, 1, 2", "cross", "science-chemical-equation"),
    ("抵抗 20 Ω に 0.5 A の電流が流れるときの電圧を求めよ。", "40 V", "cross", "science-ohm"),
    ("初速度 2 m/s、加速度 3 m/s² で 4 秒後の速度を求めよ。", "14 m/s", "circle", "science-uniform-accel"),
  ]),
  dict(id="english-mixed", title="English Quiz (Unit 5)", name="伊藤 さくら", no="No. 12", check="wrong", photo="tilt", items=[
    ("次の文を受動態に書きかえよ。 Tom wrote this letter.", "This letter was written by Tom.", "circle", "english-passive"),
    ("( ) に入る語を答えよ。 This box is ( ) than that one. (heavy)", "heavyer", "cross", "english-comparison"),
    ("I ( ) in Tokyo since 2020. (live を適切な形に)", "have lived", "circle", "english-present-perfect"),
    ("関係代名詞を使って1文にせよ。 I have a friend. She lives in Osaka.", "I have a friend who lives in Osaka.", "cross", None),
  ]),
  dict(id="info-nomark", title="情報Ⅰ 練習問題", name="渡辺 翔", no="2年3組 30番", check="wrong", photo="clean", items=[
    ("10進数の 13 を 2進数で表せ。", "1101", "circle", "info-base-convert"),
    ("1 AND (0 OR 1) の値を求めよ。", "0", "cross", "info-logic"),
    ("1024 × 768 画素、1画素 24 ビットの画像のデータ量は何バイトか。", "2359296 バイト", "none", "info-data-size"),
    ("東京（UTC+9）が正午のとき、ロンドン（UTC+0）は何時か。", "午後9時", "cross", "social-time-difference"),
  ]),
]

MARK_SVG = {
  "circle": '<svg viewBox="0 0 120 120" class="mk"><path d="M60 12 C 18 10, 6 60, 30 92 C 52 120, 104 108, 110 66 C 114 34, 88 10, 52 18" fill="none" stroke="#e0242c" stroke-width="7" stroke-linecap="round"/></svg>',
  "cross": '<svg viewBox="0 0 120 120" class="mk"><path d="M20 22 L 100 102 M 102 20 L 22 100" fill="none" stroke="#e0242c" stroke-width="8" stroke-linecap="round"/></svg>',
  "check": '<svg viewBox="0 0 120 120" class="mk"><path d="M16 64 L 46 98 L 108 18" fill="none" stroke="#e0242c" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  "none": "",
}

def html(s):
  rows = []
  for i, (q, a, m, _) in enumerate(s["items"], 1):
    rows.append(f'<div class="row"><div class="mkbox">{MARK_SVG[m]}</div><div class="q"><b>問{i}</b>　{q}</div><div class="ans">{a}</div></div>')
  return f'''<!DOCTYPE html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Zen+Old+Mincho:wght@400;700&family=Yomogi&display=swap" rel="stylesheet">
<style>
html,body{{margin:0;background:#fff}}
.sheet{{width:1200px;padding:60px 70px;box-sizing:border-box;font-family:"Zen Old Mincho","Yu Mincho",serif;color:#111}}
h1{{font-size:38px;margin:0 0 18px;text-align:center}}
.who{{display:flex;justify-content:flex-end;gap:40px;font-size:24px;border-bottom:2px solid #111;padding-bottom:14px;margin-bottom:20px}}
.who span.hand{{font-family:Yomogi,cursive;font-size:30px;color:#333;margin-left:12px}}
.row{{position:relative;display:grid;grid-template-columns:110px 1fr;grid-template-rows:auto auto;border-bottom:1px solid #999;padding:18px 0 22px}}
.mkbox{{grid-row:1/3;position:relative}}
.mk{{width:96px;height:96px;position:absolute;left:0;top:4px}}
.q{{font-size:27px;line-height:1.5}}
.ans{{font-family:Yomogi,cursive;font-size:34px;color:#3a3a3a;margin:10px 0 0 40px}}
</style></head><body><div class="sheet"><h1>{s["title"]}</h1>
<div class="who"><div>{s["no"]}</div><div>氏名<span class="hand">{s["name"]}</span></div></div>
{"".join(rows)}</div></body></html>'''

def render(s):
  h = os.path.join(TMP, s["id"] + ".html"); p = os.path.join(TMP, s["id"] + ".png")
  open(h, "w", encoding="utf-8").write(html(s))
  height = 260 + 175 * len(s["items"])
  subprocess.run([EDGE, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                  f"--window-size=1200,{height}", f"--screenshot={p}", "file:///" + h.replace("\\", "/")], check=True, timeout=90)
  return p

def photo(src, kind, seed):
  random.seed(seed)
  im = Image.open(src).convert("RGB")
  if kind == "clean":
    return im
  # 机の上に置いた紙：周りに余白をつけて少し回す
  bg = Image.new("RGB", (im.width + 160, im.height + 160), (120, 110, 98))
  bg.paste(im, (80, 80))
  angle = {"tilt": 3.5, "dark": -2.0, "blur": 1.5}[kind]
  im = bg.rotate(angle, resample=Image.BICUBIC, expand=False, fillcolor=(120, 110, 98))
  if kind == "dark":
    im = ImageEnhance.Brightness(im).enhance(0.62)
    im = ImageEnhance.Contrast(im).enhance(0.8)
    # 片側に影
    w, h = im.size
    shade = Image.new("L", (w, h))
    shade.putdata([int(150 * max(0, 1 - x / (w * 0.6))) for y in range(h) for x in range(w)])
    im = Image.composite(Image.new("RGB", (w, h), (0, 0, 0)), im, shade.point(lambda v: v // 2))
  if kind == "blur":
    im = im.filter(ImageFilter.GaussianBlur(1.6))
    im = im.resize((im.width // 2, im.height // 2), Image.BILINEAR)
  return im

def main():
  cases = []
  for k, s in enumerate(SHEETS):
    im = photo(render(s), s["photo"], k)
    # アプリと同じく、長い辺1600まで・JPEG 品質85
    sc = min(1, 1600 / max(im.size))
    if sc < 1: im = im.resize((round(im.width * sc), round(im.height * sc)), Image.BICUBIC)
    name = s["id"] + ".jpg"
    im.save(os.path.join(OUT, name), "JPEG", quality=85)
    cases.append(dict(id=s["id"], image=name, photo=s["photo"], checkMeans=s["check"], personal=[s["name"], *s["name"].split(" ")],
                      items=[dict(problem=q, mark=m, unitId=u) for (q, _, m, u) in s["items"]]))
    print("作成", name, im.size)
  json.dump(dict(note="写真の読み取りの精度を測るための見本。画像は scripts/eval-scan-sheets/make.py で作った試しの答案（本物ではない）。本物の答案の写真を足すときは、氏名を隠してから data/eval/scan/ に置き、ここに正解を書き足す。", cases=cases),
            open(os.path.join(ROOT, "data", "eval", "scan.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
  print("正解データ：data/eval/scan.json")

main()
