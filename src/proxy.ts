import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * 모든 화면 요청 앞에서 로그인 상태를 확인함.
 * - 로그인 안 됨 → /login
 * - 허용하지 않은 이메일 → 로그아웃 후 /login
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
  const allowed = (process.env.ALLOWED_EMAIL ?? "").trim().toLowerCase();
  const ok = !!user && !!allowed && (user.email ?? "").toLowerCase() === allowed;

  const go = (to: string) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = "";
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (user && !ok) {
    await supabase.auth.signOut();
    return onLogin ? response : go("/login");
  }
  if (!ok && !onLogin) return go("/login");
  if (ok && onLogin) return go("/");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico|webmanifest)$).*)"],
};
