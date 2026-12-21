import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * 모든 화면 요청 앞에서 로그인 상태를 확인함.
 * - 방문자가 첫 화면(/)을 열면 → 공개 서재(/shelf)를 보여줌 (주소는 그대로)
 * - 공개 서재(/shelf)와 로그인(/login)은 누구나 열 수 있음
 * - 그 밖의 화면(오늘·서재)은 로그인한 본인만. 아니면 /login
 * - 허용하지 않은 이메일로 로그인돼 있으면 로그아웃시킴
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const onLogin = path === "/login";
  const isPublic = path === "/shelf" || path.startsWith("/shelf/");
  const allowed = (process.env.ALLOWED_EMAIL ?? "").trim().toLowerCase();
  const ok = !!user && !!allowed && (user.email ?? "").toLowerCase() === allowed;

  // 갱신된 로그인 쿠키를 새 응답에도 옮겨 담음
  const withCookies = (r: NextResponse) => {
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };
  const go = (to: string) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = "";
    return withCookies(NextResponse.redirect(url));
  };
  const showShelf = () => {
    const url = request.nextUrl.clone();
    url.pathname = "/shelf";
    return withCookies(NextResponse.rewrite(url));
  };

  if (user && !ok) await supabase.auth.signOut();

  if (!ok) {
    if (path === "/") return showShelf();
    if (onLogin || isPublic) return response;
    return go("/login");
  }
  if (onLogin) return go("/");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico|webmanifest)$).*)"],
};
