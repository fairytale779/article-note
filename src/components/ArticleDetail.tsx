"use client";

import { copyText, host, isHttpUrl, type Article } from "@/lib/article";
import { LineForm } from "./LineForm";
import { useStore } from "./Store";

export function ArticleDetail({
  article: a,
  onBack,
  onRemoved,
}: {
  article: Article;
  onBack: () => void;
  onRemoved: () => void;
}) {
  const { toggleRead, remove, toast } = useStore();
  const meta = [a.source || host(a.url), a.author, a.published, a.minutes ? `읽는 데 ${a.minutes}분` : ""]
    .filter(Boolean)
    .join(" · ");

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyText(a));
      toast("복사했어요.");
    } catch {
      toast("복사가 막혀 있어요.");
    }
  }

  return (
    <article className="detail" aria-label="아티클 요약">
      <button type="button" className="back" onClick={onBack}>
        목록으로
      </button>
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
        <p className="note">아직 본문을 못 읽었어요. 본문을 붙여넣으면 바로 요약돼요.</p>
      )}

      <LineForm key={a.id} article={a} />

      <div className="acts">
        {isHttpUrl(a.url) && (
          <a href={a.url} target="_blank" rel="noopener noreferrer">
            원문 보기
          </a>
        )}
        <button type="button" onClick={copy}>
          요약 복사
        </button>
        <button type="button" onClick={() => toggleRead(a.id)}>
          {a.read ? "안 읽음으로" : "읽음으로"}
        </button>
        <button
          type="button"
          className="danger"
          onClick={async () => {
            if (await remove(a.id)) onRemoved();
          }}
        >
          지우기
        </button>
      </div>
    </article>
  );
}
