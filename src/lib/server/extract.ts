import "server-only";
import { parseHTML } from "linkedom";
import { Readability } from "@mozilla/readability";

export type Extracted = {
  title: string;
  source: string; // 매체
  author: string;
  published: string | null; // YYYY-MM-DD
  text: string; // 본문 글자
};

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

function toDate(s: string | null | undefined): string | null {
  if (!s) return null;
  const d = new Date(s);
  if (isNaN(+d)) {
    const m = s.match(/(\d{4})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})/);
    return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null;
  }
  return d.toISOString().slice(0, 10);
}

const tidyText = (t: string) =>
  t
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

const NOISE = "script,style,noscript,template,svg,nav,header,footer,aside,form,button,iframe,[role=navigation],[aria-hidden=true]";

/** 본문 상자 후보 중 글자가 가장 많은 것 */
function fallbackText(html: string): string {
  const { document } = parseHTML(html);
  document.querySelectorAll(NOISE).forEach((n: Element) => n.remove());
  let best = "";
  for (const el of document.querySelectorAll("article, main, [role=main], [itemprop=articleBody]")) {
    // 문단 사이를 줄바꿈으로 나눔
    el.querySelectorAll("p, li, h1, h2, h3, h4, blockquote, br").forEach((n: Element) => n.append("\n"));
    const t = tidyText(el.textContent ?? "");
    if (t.length > best.length) best = t;
  }
  return best;
}

/** Next.js 화면 데이터(self.__next_f)에서 문단 글자를 모음. 짧은 메뉴 글자는 뺌 */
function nextDataText(html: string): string {
  const out: string[] = [];
  const pushes = html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g);
  for (const m of pushes) {
    let payload: string;
    try {
      payload = JSON.parse(m[1]);
    } catch {
      continue;
    }
    for (const c of payload.matchAll(/"children":("(?:[^"\\]|\\.)*")/g)) {
      try {
        const t = String(JSON.parse(c[1])).trim();
        if (t.length >= 30 && /\s/.test(t) && !t.startsWith("$")) out.push(t);
      } catch {}
    }
  }
  return tidyText([...new Set(out)].join("\n"));
}

/** HTML에서 광고·메뉴를 빼고 본문과 글 정보를 뽑음 (Firefox 읽기 모드와 같은 방식) */
export function extract(html: string): Extracted {
  const { document } = parseHTML(html);
  const meta = (sel: string) => clean(document.querySelector(sel)?.getAttribute("content"));

  const ogTitle = meta('meta[property="og:title"]');
  const site = meta('meta[property="og:site_name"]') || meta('meta[name="application-name"]');
  const metaAuthor = meta('meta[name="author"]') || meta('meta[property="article:author"]');
  const metaDate =
    meta('meta[property="article:published_time"]') ||
    meta('meta[name="date"]') ||
    meta('meta[itemprop="datePublished"]') ||
    clean(document.querySelector("time[datetime]")?.getAttribute("datetime"));

  let parsed: ReturnType<Readability<string>["parse"]> = null;
  try {
    parsed = new Readability(document as unknown as Document, { charThreshold: 300 }).parse();
  } catch {
    parsed = null;
  }

  let text = tidyText(parsed?.textContent ?? "");
  // 읽기 모드가 본문을 못 찾은 경우(메뉴·꼬리말을 고른 경우 등): <article>·<main>에서 다시 찾음
  if (text.replace(/\s/g, "").length < 800) {
    const alt = fallbackText(html);
    if (alt.replace(/\s/g, "").length > text.replace(/\s/g, "").length * 1.5) text = alt;
  }
  // Next.js로 만든 사이트(요즘IT 등)는 본문이 HTML이 아니라 숨은 데이터에 들어 있음
  if (text.replace(/\s/g, "").length < 800) {
    const alt = nextDataText(html);
    if (alt.replace(/\s/g, "").length > text.replace(/\s/g, "").length * 1.5) text = alt;
  }

  const author = clean(parsed?.byline) || (/^https?:/.test(metaAuthor) ? "" : metaAuthor);

  return {
    title: clean(parsed?.title) || ogTitle || clean(document.querySelector("title")?.textContent),
    source: clean(parsed?.siteName) || site,
    author: author.length > 60 ? "" : author,
    published: toDate(parsed?.publishedTime) ?? toDate(metaDate),
    text,
  };
}

/** 읽는 시간(분). 한국어는 분당 약 500자, 영어는 분당 약 230단어 */
export function readingMinutes(text: string): number {
  const hangul = (text.match(/[가-힣]/g) ?? []).length;
  const words = text.split(/\s+/).filter(Boolean).length;
  const min = hangul > text.length * 0.3 ? text.replace(/\s/g, "").length / 500 : words / 230;
  return Math.max(1, Math.round(min));
}
