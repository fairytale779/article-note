export type Article = {
  id: string;
  url: string | null;
  url_key: string | null;
  title: string;
  source: string;
  author: string;
  published: string | null;
  minutes: number | null;
  gist: string;
  points: string[];
  apply: string[];
  why: string;
  tags: string[];
  origin: "delivery" | "link";
  status: "waiting" | "summarizing" | "ready" | "failed";
  /** 왜 못 읽었는지 (화면 안내용). STATUS_NOTES 참고 */
  status_note: string;
  status_at: string;
  score: Record<string, number> | null;
  read: boolean;
  line: string;
  line_at: string | null;
  created_at: string;
  deleted_at: string | null;
};

/** 화면에서 쓰는 칸만 불러옴 */
export const ARTICLE_COLUMNS =
  "id,url,url_key,title,source,author,published,minutes,gist,points,apply,why,tags,origin,status,status_note,status_at,score,read,line,line_at,created_at,deleted_at";

export const LINE_MAX = 200;

export type TabKey = "all" | "new" | "delivery" | "link" | "line";

export const TABS: { key: TabKey; label: string; test: (a: Article) => boolean }[] = [
  { key: "all", label: "전체", test: () => true },
  { key: "new", label: "안 읽음", test: (a) => !a.read },
  { key: "delivery", label: "배달", test: (a) => a.origin === "delivery" },
  { key: "link", label: "내 링크", test: (a) => a.origin === "link" },
  { key: "line", label: "내 한 줄", test: (a) => !!a.line },
];

/** 검색 대상: 제목, 매체, 태그, 요약(주장·핵심·써먹기), 내 한 줄 */
export function matches(a: Article, q: string): boolean {
  const query = q.trim().toLowerCase();
  if (!query) return true;
  return [a.title, a.source, a.gist, a.line, ...a.tags, ...a.points, ...a.apply]
    .join(" ")
    .toLowerCase()
    .includes(query);
}

export function host(url: string | null): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function isHttpUrl(url: string | null): url is string {
  return !!url && /^https?:\/\//i.test(url);
}

const SEOUL = "Asia/Seoul";
const ymd = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: SEOUL, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** 서울 기준 날짜(YYYY-MM-DD) */
export function seoulDate(iso: string | Date): string {
  return ymd(typeof iso === "string" ? new Date(iso) : iso);
}

/** 목록 묶음 제목: 오늘 / 12월 20일 / 2025년 3월 2일 */
export function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (isNaN(+d)) return "";
  const key = ymd(d);
  const today = ymd(new Date());
  if (key === today) return "오늘";
  const [y, m, day] = key.split("-").map(Number);
  const sameYear = key.slice(0, 4) === today.slice(0, 4);
  return `${sameYear ? "" : y + "년 "}${m}월 ${day}일`;
}

export function scoreTotal(a: Article): number {
  if (!a.score) return 0;
  return Object.values(a.score).reduce((s, v) => s + (Number(v) || 0), 0);
}

/** 요약 복사 내용: 제목, 링크, 주장, 핵심, 나만의 한 줄 */
export function copyText(a: Article): string {
  return [
    a.title,
    a.url ?? "",
    "",
    a.gist,
    ...a.points.map((p) => "* " + p),
    a.line ? "\n나만의 한 줄: " + a.line : "",
  ]
    .join("\n")
    .trim();
}

/** 요약이 이 시간보다 오래 '요약 중'이면 멈춘 것으로 보고 다시 요약을 보여줌 */
export const STUCK_MS = 3 * 60 * 1000;
export const isStuck = (a: Pick<Article, "status" | "status_at">) =>
  a.status === "summarizing" && Date.now() - new Date(a.status_at).getTime() > STUCK_MS;

/** 하루 요약 상한 (서버와 화면이 같이 씀) */
export const LIMIT_NOTE = "limit";

/** 요약이 안 된 글의 안내 문구 */
export function statusText(a: Pick<Article, "status" | "status_note" | "status_at">): string {
  if (a.status === "summarizing" && !isStuck(a)) return "요약하는 중이에요. 다른 글을 봐도 괜찮아요.";
  if (a.status === "summarizing") return "요약이 멈췄어요. 다시 요약을 눌러주세요.";
  if (a.status === "failed") return "요약하지 못했어요. 다시 요약하거나 본문을 붙여넣어 주세요.";
  if (a.status_note === LIMIT_NOTE) return "오늘 요약 한도에 닿아서 멈췄어요. 내일 다시 요약을 눌러주세요.";
  return "아직 본문을 못 읽었어요. 본문을 붙여넣으면 바로 요약돼요.";
}

/** 카드 아래 작은 정보 */
export function cardMeta(a: Article): string {
  if (a.status === "summarizing") return isStuck(a) ? "요약 멈춤" : "요약 중";
  if (a.status === "waiting") return "요약 대기";
  if (a.status === "failed") return "요약 실패";
  return [a.source || host(a.url), a.minutes ? `${a.minutes}분` : "", a.origin === "delivery" ? "배달" : "내 링크"]
    .filter(Boolean)
    .join(" · ");
}

/** 쓰다 만 한 줄은 기기 안에 둠 (F4: 화면을 옮겨도 유지) */
export const drafts = {
  key: (id: string) => `line-draft:${id}`,
  get(id: string): string | null {
    try {
      return localStorage.getItem(this.key(id));
    } catch {
      return null;
    }
  },
  set(id: string, v: string) {
    try {
      localStorage.setItem(this.key(id), v);
    } catch {}
  },
  clear(id: string) {
    try {
      localStorage.removeItem(this.key(id));
    } catch {}
  },
};

/** 공개 서재에서 방문자에게 보여주는 칸 (DB의 public_shelf 보기와 같음) */
export type PublicArticle = Pick<
  Article,
  | "id" | "url" | "title" | "source" | "author" | "published" | "minutes"
  | "gist" | "points" | "apply" | "why" | "tags" | "origin" | "status"
  | "line" | "line_at" | "created_at"
>;

export const PUBLIC_COLUMNS =
  "id,url,title,source,author,published,minutes,gist,points,apply,why,tags,origin,status,line,line_at,created_at";
