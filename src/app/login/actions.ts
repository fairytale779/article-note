"use server";

import { isAllowedEmail, supabaseServer } from "@/lib/supabase/server";

export type LoginResult = { ok: true } | { ok: false; message: string };

/** 허용한 이메일만 비밀번호로 로그인. 성공하면 로그인 쿠키가 저장됨 */
export async function login(email: string, password: string): Promise<LoginResult> {
  const clean = email.trim().toLowerCase();
  if (!clean || !password) return { ok: false, message: "이메일과 비밀번호를 넣어주세요." };
  if (!isAllowedEmail(clean)) {
    return { ok: false, message: "이메일이나 비밀번호가 맞지 않아요." };
  }
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email: clean, password });
  if (error) {
    const limited = error.status === 429 || /rate|limit/i.test(error.message);
    return {
      ok: false,
      message: limited
        ? "너무 여러 번 시도했어요. 잠시 뒤에 다시 시도해주세요."
        : "이메일이나 비밀번호가 맞지 않아요.",
    };
  }
  return { ok: true };
}
