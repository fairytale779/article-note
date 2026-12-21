"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArticleDetail } from "@/components/ArticleDetail";
import { useStore } from "@/components/Store";
import { cardMeta, dayLabel, matches, TABS, type Article, type TabKey } from "@/lib/article";

const MOBILE = "(max-width: 820px)";
/** 지금 읽는 글을 앱 안에서 열었는지 (뒤로 가기를 앱 안에서 처리할 수 있는지) */
let openedInApp = false;

function Library() {
  const { items, state, reload } = useStore();
  const params = useSearchParams();
  const openId = params.get("id");
  useEffect(() => {
    if (!openId) openedInApp = false; // 휴대폰 뒤로 가기 제스처로 목록에 돌아온 경우
  }, [openId]);
  const [tab, setTab] = useState<TabKey>("all");
  const [q, setQ] = useState("");
  const [pcSel, setPcSel] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const m = window.matchMedia(MOBILE);
    const on = () => setMobile(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);

  const shown = useMemo(() => {
    const t = TABS.find((x) => x.key === tab)!;
    return items.filter((a) => t.test(a) && matches(a, q));
  }, [items, tab, q]);

  // PC: 주소에 id가 있으면 그 글, 없으면 직접 고른 글, 그것도 없으면 맨 위 글
  // 모바일: 주소에 id가 있을 때만 읽기 화면
  const selId = openId ?? (mobile ? null : pcSel ?? shown[0]?.id ?? null);
  const selected = items.find((a) => a.id === selId) ?? null;
  const reading = mobile && !!selected;

  // 읽기 화면에서는 하단 메뉴를 숨기고 한 줄 입력칸을 아래에 고정
  useEffect(() => {
    document.body.classList.toggle("reading", reading);
    return () => document.body.classList.remove("reading");
  }, [reading]);

  // 글 고르기는 서버를 거치지 않고 주소만 바꿈 (빠르게 열리고, 뒤로 가기도 동작함)
  function open(id: string) {
    if (mobile) {
      window.history.pushState(null, "", `/library?id=${id}`);
      openedInApp = true;
      window.scrollTo(0, 0);
    } else {
      setPcSel(id);
      if (openId) window.history.replaceState(null, "", "/library");
    }
  }

  // 앱 안에서 연 글이면 뒤로 가기, 주소로 바로 연 글이면 앱 밖으로 나가지 않고 목록으로
  function back() {
    if (openedInApp) {
      openedInApp = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", "/library");
    }
  }

  function afterRemove(removed: Article) {
    if (mobile) return back();
    const i = shown.findIndex((a) => a.id === removed.id);
    const next = shown[i + 1] ?? shown[i - 1] ?? null;
    setPcSel(next?.id ?? null);
    if (openId) window.history.replaceState(null, "", "/library");
  }

  // 날짜별로 묶음 (목록은 이미 최신순)
  const groups: { day: string; list: Article[] }[] = [];
  for (const a of shown) {
    const d = dayLabel(a.created_at);
    const last = groups[groups.length - 1];
    if (last && last.day === d) last.list.push(a);
    else groups.push({ day: d, list: [a] });
  }

  return (
    <main className={`wrap library${reading ? " is-reading" : ""}`}>
      <section className="side" aria-label="아티클 목록">
        <div className="tools">
          <div className="tabs" role="group" aria-label="글 고르기">
            {TABS.map((t) => (
              <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
                {t.label} <span className="num">{items.filter(t.test).length}</span>
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label="검색"
            placeholder="제목, 매체, 태그, 요약, 내 한 줄 검색"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div className="list">
          {state === "loading" && <p className="empty">불러오는 중이에요.</p>}
          {state === "error" && (
            <div className="empty">
              <p>불러오지 못했어요.</p>
              <button type="button" onClick={reload}>
                다시 시도
              </button>
            </div>
          )}
          {state === "ready" && groups.length === 0 && (
            <p className="empty">{items.length ? "여기에 맞는 글이 없어요." : "아직 글이 없어요."}</p>
          )}
          {groups.map((g) => (
            <div key={g.day}>
              <h2>{g.day}</h2>
              {g.list.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`card${a.read ? " read" : ""}`}
                  aria-current={a.id === selId ? "true" : undefined}
                  onClick={() => open(a.id)}
                >
                  <b>{a.title || a.url || "제목 없음"}</b>
                  <small>
                    {!a.read && <span className="dot" aria-label="안 읽음" />}
                    {cardMeta(a)}
                  </small>
                  {a.line && <span className="memo pen">{a.line}</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>

      <div className="detail-col">
        {selected ? (
          <ArticleDetail article={selected} onBack={back} onRemoved={() => afterRemove(selected)} />
        ) : (
          state === "ready" &&
          openId && <p className="empty">글을 찾지 못했어요. 지운 글일 수 있어요.</p>
        )}
      </div>
    </main>
  );
}

export default function LibraryPage() {
  return (
    <Suspense fallback={<p className="empty wrap">불러오는 중이에요.</p>}>
      <Library />
    </Suspense>
  );
}
