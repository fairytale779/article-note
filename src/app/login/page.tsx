"use client";

import { useState } from "react";
import { login } from "./actions";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const r = await login(email, password);
      if (r.ok) {
        // 쿠키가 저장된 뒤 처음부터 다시 엶
        window.location.replace("/");
        return;
      }
      setMsg(r.message);
    } catch {
      setMsg("로그인하지 못했어요. 잠시 뒤에 다시 시도해주세요.");
    }
    setBusy(false);
  }

  return (
    <main className="login">
      <h1>한 줄 서재</h1>
      <p className="dim">매일 아티클을 짧게 읽고, 나만의 한 줄로 남기는 서재</p>

      <form onSubmit={submit} className="login-form">
        <label htmlFor="email">이메일</label>
        <input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="off"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="password">비밀번호</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="main" disabled={busy}>
          {busy ? "확인하는 중" : "들어가기"}
        </button>
      </form>
      <p role="status" className="login-msg">
        {msg}
      </p>
      <a href="/" className="link-btn login-back">
        공개 서재 둘러보기
      </a>
    </main>
  );
}
