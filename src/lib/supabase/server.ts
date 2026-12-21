import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/** 서버에서 쓰는 Supabase 연결. 로그인 정보는 쿠키에서 읽음 */
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // 서버 컴포넌트에서는 쿠키를 쓸 수 없음. proxy가 세션을 갱신하므로 무시해도 됨
          }
        },
      },
    },
  );
}

/** 허용한 이메일인지 확인. 대소문자와 앞뒤 공백은 무시함 */
export function isAllowedEmail(email: string | null | undefined): boolean {
  const allowed = (process.env.ALLOWED_EMAIL ?? "").trim().toLowerCase();
  return !!allowed && (email ?? "").trim().toLowerCase() === allowed;
}
