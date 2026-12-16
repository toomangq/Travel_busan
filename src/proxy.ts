import { NextResponse, type NextRequest } from "next/server";
import { isLang, LANG_COOKIE } from "@/i18n/config";

/** "/" 로 들어오면: 전에 고른 언어가 있으면 그 언어 지도로, 없으면 언어 고르는 화면 */
export function proxy(request: NextRequest) {
  const lang = request.cookies.get(LANG_COOKIE)?.value;
  if (!isLang(lang)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/${lang}`;
  const res = NextResponse.redirect(url);
  res.headers.set("Cache-Control", "no-store"); // 언어를 바꾼 뒤에도 옛 주소로 가지 않게
  return res;
}

export const config = { matcher: "/" };
