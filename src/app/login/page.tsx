"use client";

import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { requestCode } from "./actions";

export default function LoginPage() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const r = await requestCode(email);
      if (r.ok) {
        setStep("code");
        setMsg("메일로 받은 코드를 넣어주세요.");
      } else setMsg(r.message);
    } catch {
      setMsg("코드를 보내지 못했어요. 잠시 뒤에 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const { error } = await supabaseBrowser().auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: "email",
    });
    if (error) {
      setBusy(false);
      setMsg("코드가 맞지 않거나 시간이 지났어요. 다시 확인해주세요.");
      return;
    }
    // 쿠키가 저장된 뒤 처음부터 다시 엶
    window.location.replace("/");
  }

  return (
    <main className="login">
      <h1>한 줄 서재</h1>
      <p className="dim">매일 아티클을 짧게 읽고, 나만의 한 줄로 남기는 서재</p>

      {step === "email" ? (
        <form onSubmit={sendCode} className="login-form">
          <label htmlFor="email">이메일</label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button className="main" disabled={busy}>
            {busy ? "보내는 중" : "로그인 코드 받기"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="login-form">
          <label htmlFor="code">로그인 코드</label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={10}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          />
          <button className="main" disabled={busy || code.length < 6}>
            {busy ? "확인하는 중" : "들어가기"}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setMsg("");
            }}
          >
            이메일 다시 입력
          </button>
        </form>
      )}
      <p role="status" className="login-msg">
        {msg}
      </p>
    </main>
  );
}
