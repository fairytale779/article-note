"use client";

import { useState } from "react";
import { copyText, isHttpUrl, isStuck, statusText, type Article } from "@/lib/article";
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
      <ArticleSummary a={a} waitingText={statusText(a)} />
      {a.status !== "ready" && <Pending key={`pending-${a.id}`} article={a} />}

      <LineForm key={a.id} article={a} />

      <div className="acts">
        {isHttpUrl(a.url) && (
          <a href={a.url} target="_blank" rel="noopener noreferrer">
            원문 보기
          </a>
        )}
        {a.status === "ready" && (
          <button type="button" onClick={copy}>
            요약 복사
          </button>
        )}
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

/** 요약이 안 된 글: 다시 요약 + 본문 붙여넣기 */
function Pending({ article: a }: { article: Article }) {
  const { resummarize } = useStore();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const working = a.status === "summarizing" && !isStuck(a);

  async function run(withBody: boolean) {
    setBusy(true);
    const ok = await resummarize(a.id, withBody ? body : undefined);
    setBusy(false);
    if (ok && withBody) setBody("");
  }

  if (working) {
    return (
      <p className="meta" role="status">
        <span className="spin" aria-hidden />
        보통 30초 안팎 걸려요
      </p>
    );
  }

  return (
    <div className="pending">
      <textarea
        rows={4}
        placeholder="원문 본문을 복사해 붙여넣기"
        aria-label="아티클 본문 붙여넣기"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="pending-acts">
        <button type="button" className="main" disabled={busy || !body.trim()} onClick={() => run(true)}>
          붙여넣은 본문으로 요약
        </button>
        {isHttpUrl(a.url) && (
          <button type="button" className="ghost" disabled={busy} onClick={() => run(false)}>
            다시 요약
          </button>
        )}
      </div>
    </div>
  );
}
