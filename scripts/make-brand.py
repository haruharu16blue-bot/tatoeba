# 公式ロゴ（7b 確定版）の PDF から、アプリで使うマークとアイコンを作る。
#   python scripts/make-brand.py
# PDF の中のマークは「うしろの付箋2枚＝画像」「かぎかっこ＋青い点＝図形」でできている。
# 付箋の画像は輪郭をなぞって図形（ベクター）に直し、どの大きさでもくっきり出るようにする。
# かぎかっこ・点・色・太さは PDF の数値をそのまま使う（ロゴの決まり：変形・色の入れ替えをしない）。

import io
import json
import re
from pathlib import Path

import cv2
import fitz
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "scripts" / "タトエバ学習アプリロゴ.pdf"

INK = "#2B2A33"
BLUE = "#2F5D9E"
YELLOW = "#FFE45C"
PAPER = "#FBF8F1"
WHITE = "#FFFFFF"

# PDF の数値（単位 pt）
NOTES_IMAGE = (180.96, 252.96, 288.48, 360.48)  # 付箋画像の置き場所
BRACKET_W = 16.393745
BRACKETS = "M254.48 247.6H228.25V300.06M263.22 317.55H289.45V265.09"
DOT = (258.852, 282.577, 11.476)
# 前の付箋（かぎかっこ）のまわりは、うしろの付箋を切り抜く。描画結果から測った範囲
KNOCKOUT = (218.05, 237.4, 299.65, 327.75)


def notes_path() -> str:
    doc = fitz.open(PDF)
    page = doc[0]
    xref, smask = page.get_images(full=True)[0][:2]
    pix = fitz.Pixmap(fitz.Pixmap(doc, xref), fitz.Pixmap(doc, smask))
    rgba = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 4)
    alpha = rgba[:, :, 3].astype(np.float32)

    # 切り抜き
    x0, y0, x1, y1 = NOTES_IMAGE
    s = pix.width / (x1 - x0)
    k = KNOCKOUT
    alpha[max(0, int((k[1] - y0) * s)) : int((k[3] - y0) * s), max(0, int((k[0] - x0) * s)) : int((k[2] - x0) * s)] = 0

    # 4倍になめらかに拡大してから輪郭をとる（ギザギザを減らす）
    up = 4
    big = cv2.resize(alpha, None, fx=up, fy=up, interpolation=cv2.INTER_CUBIC)
    mask = (big >= 128).astype(np.uint8)
    contours, _ = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)

    parts = []
    for c in contours:
        if cv2.contourArea(c) < 40:
            continue
        c = cv2.approxPolyDP(c, 1.2, True).reshape(-1, 2)
        pts = [(x0 + (px + 0.5) / up / s, y0 + (py + 0.5) / up / s) for px, py in c]
        parts.append("M" + "L".join(f"{x:.2f} {y:.2f}" for x, y in pts) + "Z")
    return "".join(parts)


NOTES = notes_path()

# マーク全体の範囲（付箋・かっこの外側まで）
VIEW = (180.5, 239.0, 298.2, 361.0)
VB = f"{VIEW[0]} {VIEW[1]} {VIEW[2] - VIEW[0]:.1f} {VIEW[3] - VIEW[1]:.1f}"


def mark_body(line: str, dot: str, simple: bool = False) -> str:
    notes = "" if simple else f'<path d="{NOTES}" fill="{line}" fill-rule="evenodd"/>'
    return (
        notes
        + f'<path d="{BRACKETS}" fill="none" stroke="{line}" stroke-width="{BRACKET_W}" stroke-linecap="butt" stroke-linejoin="miter"/>'
        + f'<circle cx="{DOT[0]}" cy="{DOT[1]}" r="{DOT[2]}" fill="{dot}"/>'
    )


def mark_svg(line: str, dot: str, simple: bool = False) -> str:
    vb = "220 239 78.2 87.2" if simple else VB
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{mark_body(line, dot, simple)}</svg>'


def icon_svg(bg: str, line: str, dot: str, size: int = 1024, scale: float = 0.48, radius: float = 0, simple: bool = False) -> str:
    # マークを正方形の中央に置く。scale はマークが正方形に占める割合（確定版のアイコンは約48%）
    vx, vy, vw, vh = (220, 239, 78.2, 87.2) if simple else (VIEW[0], VIEW[1], VIEW[2] - VIEW[0], VIEW[3] - VIEW[1])
    k = size * scale / max(vw, vh)
    tx = (size - vw * k) / 2 - vx * k
    ty = (size - vh * k) / 2 - vy * k
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
        f'<rect width="{size}" height="{size}" rx="{radius}" fill="{bg}"/>'
        f'<g transform="translate({tx:.2f} {ty:.2f}) scale({k:.4f})">{mark_body(line, dot, simple)}</g></svg>'
    )


def wordmarks() -> dict:
    # ロゴの文字は、PDF の中の字形をそのまま図形（アウトライン）にして使う。
    # フォントを読み込まないので、表示がずれず、フォントの取得に失敗することもない（ロゴの決まり：文字はアウトライン化）
    page = fitz.open(PDF)[0]
    svg = page.get_svg_image(text_as_path=True)
    defs = dict(re.findall(r'<path id="(font_[^"]+)" d="([^"]+)"', svg))
    uses = re.findall(
        r'<use data-text="[^"]+" xlink:href="#(font_[^"]+)" transform="matrix\(([-\d.]+),0,0,-[-\d.]+,([-\d.]+),([-\d.]+)\)"', svg
    )
    groups: dict[str, list[tuple[str, float]]] = {}
    for ref, size, x, _y in uses:
        groups.setdefault(size, []).append((defs[ref], float(x)))

    out = {}
    for key, size in (("ja", max(groups, key=float)), ("en", min(groups, key=float))):
        items = groups[size]
        x0 = items[0][1]
        # 文字の位置は「文字の大きさ＝1」の単位で持つ
        glyphs = [{"d": d, "x": round((x - x0) / float(size), 5)} for d, x in items]
        # 実際の線の範囲を測る（SVG を描いて、図形の外枠を取る）
        body = "".join(f'<path d="{g["d"]}" transform="matrix(1000 0 0 -1000 {g["x"] * 1000 + 500} 2000)"/>' for g in glyphs)
        probe = fitz.open(stream=f'<svg xmlns="http://www.w3.org/2000/svg" width="20000" height="4000">{body}</svg>'.encode(), filetype="svg")
        r = fitz.Rect()
        for dr in probe[0].get_drawings():
            r |= dr["rect"]
        vb = [(r.x0 - 500) / 1000, (r.y0 - 2000) / 1000, r.width / 1000, r.height / 1000]
        out[key] = {"viewBox": " ".join(f"{v:.4f}" for v in vb), "glyphs": glyphs}
    return out


def png(svg: str, px: int) -> Image.Image:
    doc = fitz.open(stream=svg.encode(), filetype="svg")
    page = doc[0]
    pix = page.get_pixmap(matrix=fitz.Matrix(px / page.rect.width, px / page.rect.width), alpha=True)
    return Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGBA").resize((px, px), Image.LANCZOS)


def main() -> None:
    brand = ROOT / "public" / "brand"
    brand.mkdir(parents=True, exist_ok=True)
    files = {
        "mark-color.svg": mark_svg(INK, BLUE),
        "mark-ink.svg": mark_svg(INK, INK),
        "mark-white.svg": mark_svg(WHITE, YELLOW),
        "app-icon-1024.svg": icon_svg(BLUE, WHITE, YELLOW, radius=0),
        "app-icon-1024-light.svg": icon_svg(PAPER, INK, BLUE, radius=0),
    }
    for name, svg in files.items():
        (brand / name).write_text(svg, encoding="utf-8")

    # ホーム画面用（青が基本）。iOS・Android は角を自分で丸めるので、四角のまま
    png(files["app-icon-1024.svg"], 180).save(ROOT / "app" / "apple-icon.png")
    for px in (192, 512):
        png(files["app-icon-1024.svg"], px).save(brand / f"app-icon-{px}.png")

    # ファビコン：生成りの角丸に墨。16px はかっこと点だけの専用版（ロゴの決まり）
    fav16 = png(icon_svg(PAPER, INK, BLUE, size=16, scale=0.8, radius=3, simple=True), 16)
    fav32 = png(icon_svg(PAPER, INK, BLUE, size=32, scale=0.74, radius=6), 32)
    fav48 = png(icon_svg(PAPER, INK, BLUE, size=48, scale=0.74, radius=9), 48)
    fav48.save(ROOT / "app" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=[fav16, fav32])

    # 画面の部品（components/brand/Logo.tsx）が読む図形データ
    data = {"viewBox": VB, "notes": NOTES, "brackets": BRACKETS, "bracketWidth": BRACKET_W, "dot": DOT, "wordmark": wordmarks()}
    (ROOT / "components" / "brand").mkdir(parents=True, exist_ok=True)
    (ROOT / "components" / "brand" / "mark.json").write_text(json.dumps(data), encoding="utf-8")
    print("public/brand・app/apple-icon.png・app/favicon.ico・components/brand/mark.json を書き出しました")


if __name__ == "__main__":
    main()
