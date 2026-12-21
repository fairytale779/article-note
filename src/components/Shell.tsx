"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { IconLibrary, IconPlus, IconToday } from "./Icons";
import { useStore } from "./Store";

/** 아이폰 키보드 높이를 CSS 변수 --kb로 알려줌. 고정된 한 줄 입력칸이 키보드 위로 올라가게 함 */
function useKeyboardInset() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const update = () => {
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      root.style.setProperty("--kb", `${Math.round(kb)}px`);
      root.classList.toggle("kb-open", kb > 80);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
}

async function signOut() {
  await supabaseBrowser().auth.signOut();
  window.location.replace("/login");
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  useKeyboardInset();

  const isToday = path === "/";
  const isLibrary = path.startsWith("/library");
  const openAdd = () => sheet.current?.showModal();

  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-in">
          <Link href="/" className="brand">
            한 줄 서재
          </Link>
          <nav className="pc-nav" aria-label="주 메뉴">
            <Link href="/" aria-current={isToday ? "page" : undefined}>
              오늘
            </Link>
            <Link href="/library" aria-current={isLibrary ? "page" : undefined}>
              서재
            </Link>
            <button type="button" className="ghost" onClick={openAdd}>
              링크 추가
            </button>
          </nav>
          <a href="/shelf" className="link-btn" title="방문자에게 보이는 화면">
            공개 서재
          </a>
          <button type="button" className="link-btn" onClick={signOut}>
            로그아웃
          </button>
        </div>
      </header>

      {children}

      <nav className="tabbar" aria-label="주 메뉴">
        <Link href="/" aria-current={isToday ? "page" : undefined}>
          <IconToday />
          <span>오늘</span>
        </Link>
        <button type="button" className="tabbar-add" onClick={openAdd} aria-label="링크 추가">
          <IconPlus />
        </button>
        <Link href="/library" aria-current={isLibrary ? "page" : undefined}>
          <IconLibrary />
          <span>서재</span>
        </Link>
      </nav>

      <AddSheet sheet={sheet} />
    </>
  );
}

/** 링크 추가 창: 링크(와 본문)를 넣으면 먼저 저장하고, 요약은 뒤에서 진행 */
function AddSheet({ sheet }: { sheet: React.RefObject<HTMLDialogElement | null> }) {
  const { add } = useStore();
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => sheet.current?.close();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || (!url.trim() && !body.trim())) return;
    setBusy(true);
    const id = await add(url, body);
    setBusy(false);
    if (!id) return;
    setUrl("");
    setBody("");
    close();
    router.push(`/library?id=${id}`);
  }

  return (
    <dialog
      ref={sheet}
      className="sheet"
      aria-labelledby="sheet-title"
      onClick={(e) => e.target === sheet.current && close()}
    >
      <form className="sheet-in" onSubmit={submit}>
        <div className="sheet-grip" aria-hidden />
        <h2 id="sheet-title">링크 추가</h2>
        <p className="note">저장하면 바로 서재에 들어가고, 요약은 뒤에서 진행돼요.</p>
        <input
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="아티클 링크 붙여넣기"
          aria-label="아티클 링크"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <textarea
          rows={3}
          placeholder="본문도 붙여넣기 (유료·로그인 글은 이렇게)"
          aria-label="아티클 본문"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div className="sheet-acts">
          <button type="button" onClick={close}>
            닫기
          </button>
          <button type="submit" className="main" disabled={busy || (!url.trim() && !body.trim())}>
            {busy ? "저장하는 중" : "저장"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
