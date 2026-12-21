/** 추적용으로 붙는 주소 꼬리표. 같은 글인지 볼 때 지움 */
const TRACKING = /^(utm_|fbclid$|gclid$|igshid$|mc_cid$|mc_eid$|ref$|ref_src$|source$|spm$|si$)/i;

/** 사용자가 넣은 링크를 http(s) 주소로 바꿈. 아니면 null */
export function parseHttpUrl(input: string): URL | null {
  const raw = input.trim();
  if (!raw) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname.includes(".") && !u.hostname.startsWith("[")) return null;
    if (u.username || u.password) return null;
    return u;
  } catch {
    return null;
  }
}

/**
 * 중복 확인용 주소. 같은 글이면 같은 값이 나오게 정리함
 * - http/https, www., 끝의 /, #뒤, 추적 꼬리표 차이는 무시
 * - 나머지 꼬리표는 이름순으로 정렬
 */
export function urlKey(u: URL): string {
  const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  const path = u.pathname.replace(/\/+$/, "") || "";
  const params = [...u.searchParams.entries()]
    .filter(([k]) => !TRACKING.test(k))
    .sort(([a], [b]) => a.localeCompare(b));
  const qs = params.length ? "?" + new URLSearchParams(params).toString() : "";
  return `${host}${path}${qs}`;
}
