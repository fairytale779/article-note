import { host, type PublicArticle } from "@/lib/article";

/** 글 정보와 요약(주장·핵심·써먹기·고른 이유). 내 서재와 공개 서재가 같이 씀 */
export function ArticleSummary({ a, waitingText }: { a: PublicArticle; waitingText: string }) {
  const meta = [a.source || host(a.url), a.author, a.published, a.minutes ? `읽는 데 ${a.minutes}분` : ""]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      {meta && <p className="meta">{meta}</p>}
      <h2>{a.title || a.url || "제목 없음"}</h2>
      {a.tags.length > 0 && (
        <p className="tags">
          {a.tags.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </p>
      )}

      {a.status === "ready" ? (
        <>
          <p className="gist">{a.gist}</p>
          {a.points.length > 0 && (
            <>
              <h3>핵심</h3>
              <ul>
                {a.points.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </>
          )}
          {a.apply.length > 0 && (
            <>
              <h3>내 일에 써먹기</h3>
              <ul>
                {a.apply.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </>
          )}
          {a.origin === "delivery" && a.why && (
            <>
              <h3>고른 이유</h3>
              <p className="why">{a.why}</p>
            </>
          )}
        </>
      ) : (
        <p className="note">{waitingText}</p>
      )}
    </>
  );
}
