"use client";

import { useEffect, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { dayLabel, host, isHttpUrl, type PublicArticle } from "@/lib/article";
import { ArticleSummary } from "./ArticleSummary";

const MOBILE = "(max-width: 820px)";
let openedInApp = false;

/** 검색 대상: 제목, 매체, 태그, 요약, 한 줄 */
const hit = (a: PublicArticle, q: string) => {
  const query = q.trim().toLowerCase();
  if (!query) return true;
  return [a.title, a.source, a.gist, a.line, ...a.tags, ...a.points, ...a.apply].join(" ").toLowerCase().includes(query);
};

/** F7 공개 서재: 한 줄을 남긴 글만, 읽기 전용 */
export function Shelf({ items }: { items: PublicArticle[] | null }) {
  // 주소의 ?id= 는 브라우저에서만 읽음 (서버에서는 목록을 미리 그려두기 위해)
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    const sync = () => setOpenId(new URLSearchParams(window.location.search).get("id"));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const setUrl = (id: string | null, push: boolean) => {
    const url = id ? `?id=${id}` : window.location.pathname;
    if (push) window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
    setOpenId(id);
  };
  const [pcSel, setPcSel] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [owner, setOwner] = useState(false);

  useEffect(() => {
    const m = window.matchMedia(MOBILE);
    const on = () => setMobile(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);

  // 본인이 로그인한 상태면 "내 서재" 링크를 보여줌
  useEffect(() => {
    supabaseBrowser()
      .auth.getSession()
      .then(({ data }) => setOwner(!!data.session))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!openId) openedInApp = false;
  }, [openId]);

  const list = useMemo(() => (items ?? []).filter((a) => hit(a, q)), [items, q]);
  const selId = openId ?? (mobile ? null : pcSel ?? list[0]?.id ?? null);
  const selected = (items ?? []).find((a) => a.id === selId) ?? null;
  const reading = mobile && !!selected;

  function open(id: string) {
    if (mobile) {
      setUrl(id, true);
      openedInApp = true;
      window.scrollTo(0, 0);
    } else {
      setPcSel(id);
      if (openId) setUrl(null, false);
    }
  }
  function back() {
    if (openedInApp) {
      openedInApp = false;
      window.history.back();
    } else {
      setUrl(null, false);
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-in">
          <a href="/" className="brand">
            한 줄 서재
          </a>
          {owner ? (
            <a href="/library" className="link-btn">
              내 서재
            </a>
          ) : (
            <a href="/login" className="link-btn">
              로그인
            </a>
          )}
        </div>
      </header>

      {!reading && (
        <section className="wrap shelf-intro">
          <h1>읽고 남긴 한 줄</h1>
          <p>
            매일 아티클을 짧게 읽고, 나만의 한 줄로 남기는 개인 서재예요.
            {items && items.length > 0 && <span className="dim"> 지금까지 {items.length}편.</span>}
          </p>
        </section>
      )}

      <main className={`wrap library shelf${reading ? " is-reading" : ""}`}>
        <section className="side" aria-label="한 줄을 남긴 글 목록">
          <div className="tools">
            <input
              type="search"
              aria-label="검색"
              placeholder="제목, 태그, 요약, 한 줄 검색"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="list">
            {items === null && <p className="empty">불러오지 못했어요. 잠시 뒤에 다시 열어주세요.</p>}
            {items && items.length === 0 && <p className="empty">아직 남긴 한 줄이 없어요.</p>}
            {items && items.length > 0 && list.length === 0 && <p className="empty">여기에 맞는 글이 없어요.</p>}
            {list.map((a) => (
              <button
                key={a.id}
                type="button"
                className="card shelf-card"
                aria-current={a.id === selId ? "true" : undefined}
                onClick={() => open(a.id)}
              >
                <span className="memo pen">{a.line}</span>
                <b>{a.title || a.url || "제목 없음"}</b>
                <small>
                  {[a.source || host(a.url), dayLabel(a.line_at ?? a.created_at)].filter(Boolean).join(" · ")}
                </small>
              </button>
            ))}
          </div>
        </section>

        <div className="detail-col">
          {selected && (
            <article className="detail" aria-label="아티클 요약">
              <button type="button" className="back" onClick={back}>
                목록으로
              </button>
              <ArticleSummary a={selected} waitingText="이 글은 아직 요약이 없어요. 원문에서 확인해주세요." />
              <figure className="shelf-memo memo">
                <figcaption>나만의 한 줄</figcaption>
                <p className="pen">{selected.line}</p>
              </figure>
              {isHttpUrl(selected.url) && (
                <div className="acts">
                  <a href={selected.url} target="_blank" rel="noopener noreferrer">
                    원문 보기
                  </a>
                </div>
              )}
            </article>
          )}
        </div>
      </main>
    </>
  );
}
