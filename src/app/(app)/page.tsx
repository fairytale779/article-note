"use client";

import Link from "next/link";
import { useStore } from "@/components/Store";
import { scoreTotal, seoulDate, type Article } from "@/lib/article";

const todayLabel = () =>
  new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "long" }).format(
    new Date(),
  );

function Card({ a, lead }: { a: Article; lead?: boolean }) {
  return (
    <Link href={`/library?id=${a.id}`} className={`today-card${lead ? " lead" : ""}${a.read ? " read" : ""}`}>
      <b>{a.title}</b>
      <p className="gist">{a.gist}</p>
      <small>
        {a.minutes ? `읽는 데 ${a.minutes}분` : ""}
        {a.read ? (a.minutes ? " · 읽음" : "읽음") : ""}
      </small>
      {a.line && <span className="memo pen">{a.line}</span>}
    </Link>
  );
}

export default function TodayPage() {
  const { items, state, todayRun, reload } = useStore();
  const today = seoulDate(new Date());
  const list = items
    .filter((a) => a.origin === "delivery" && seoulDate(a.created_at) === today)
    .sort((a, b) => scoreTotal(b) - scoreTotal(a) || b.created_at.localeCompare(a.created_at));

  return (
    <main className="wrap today">
      <h1 className="today-title">
        <span className="dim">{todayLabel()}</span>
        오늘의 아티클
      </h1>

      {state === "loading" && <p className="empty">불러오는 중이에요.</p>}
      {state === "error" && (
        <div className="empty">
          <p>불러오지 못했어요.</p>
          <button type="button" onClick={reload}>
            다시 시도
          </button>
        </div>
      )}
      {state === "ready" && list.length === 0 && (
        <p className="empty">
          {todayRun && todayRun.delivered === 0 ? "오늘은 기준에 맞는 글이 없었어요." : "아직 배달 전이에요."}
        </p>
      )}
      {list.length > 0 && (
        <div className="today-cards" aria-label="오늘 배달된 글">
          {list.map((a, i) => (
            <Card key={a.id} a={a} lead={i === 0} />
          ))}
        </div>
      )}
    </main>
  );
}
