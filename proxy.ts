// 公開URLを知っている人だけが見られるようにする門番。
// 共有するURLは https://<ドメイン>/?k=<合い言葉>。一度開くとクッキーに残り、以後は ?k なしで見られる。
// 合い言葉（TATOEBA_ACCESS_KEY）を設定していないとき（手元の開発など）は誰でも見られる。
// あわせて、端末ごとの番号（tatoeba_uid）を付ける。AIの「1人あたりの回数上限」に使う（名前などの個人情報ではない）。

import { NextResponse, type NextRequest } from "next/server";

const COOKIE = "tatoeba_access";
const USER_COOKIE = "tatoeba_uid";

// 端末ごとの番号が無ければ付ける
function withUser(req: NextRequest, res: NextResponse) {
  if (!req.cookies.get(USER_COOKIE)) {
    res.cookies.set(USER_COOKIE, crypto.randomUUID(), {
      httpOnly: true,
      secure: req.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return res;
}

// 長さが同じなら最後まで比べる（途中で抜けて、どこまで合っていたかが時間で分からないように）
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function proxy(req: NextRequest) {
  const key = process.env.TATOEBA_ACCESS_KEY;
  if (!key) return withUser(req, NextResponse.next());

  // 検索エンジンに載せない
  const noindex = (res: NextResponse) => {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  };

  const given = req.nextUrl.searchParams.get("k");
  if (given !== null && same(given, key)) {
    // 合い言葉をURLから消してから開く（画面のURLに残さない）
    const url = req.nextUrl.clone();
    url.searchParams.delete("k");
    const res = NextResponse.redirect(url);
    res.cookies.set(COOKIE, key, {
      httpOnly: true,
      secure: req.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });
    return noindex(withUser(req, res));
  }

  const cookie = req.cookies.get(COOKIE)?.value;
  if (cookie && same(cookie, key)) return noindex(withUser(req, NextResponse.next()));

  // 知らない人には、ここに何があるかも見せない
  return noindex(new NextResponse("Not Found", { status: 404, headers: { "Content-Type": "text/plain" } }));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
