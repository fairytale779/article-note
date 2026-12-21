"use server";

import { isAllowedEmail, supabaseServer } from "@/lib/supabase/server";

export type CodeResult = { ok: true } | { ok: false; message: string };

/** 허용한 이메일에만 로그인 코드를 보냄 */
export async function requestCode(email: string): Promise<CodeResult> {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return { ok: false, message: "이메일 주소를 확인해주세요." };
  }
  if (!isAllowedEmail(clean)) {
    return { ok: false, message: "이 이메일로는 들어올 수 없어요." };
  }
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email: clean,
    options: { shouldCreateUser: false },
  });
  if (error) {
    const limited = error.status === 429 || /rate|limit/i.test(error.message);
    return {
      ok: false,
      message: limited
        ? "코드를 너무 자주 요청했어요. 잠시 뒤에 다시 시도해주세요."
        : "코드를 보내지 못했어요. 잠시 뒤에 다시 시도해주세요.",
    };
  }
  return { ok: true };
}
