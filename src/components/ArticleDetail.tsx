"use client";

import { copyText, isHttpUrl, type Article } from "@/lib/article";
import { ArticleSummary } from "./ArticleSummary";
import { LineForm } from "./LineForm";
import { useStore } from "./Store";

/** 내 서재의 글 화면: 요약 + 한 줄 쓰기 + 동작(복사·읽음·지우기) */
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
      <ArticleSummary a={a} waitingText="아직 본문을 못 읽었어요. 본문을 붙여넣으면 바로 요약돼요." />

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
