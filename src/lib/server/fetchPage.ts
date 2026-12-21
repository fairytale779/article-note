import "server-only";
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import type { LookupFunction } from "node:net";

/**
 * 링크의 HTML을 안전하게 가져옴 (PRD 보안 규칙)
 * - http/https만, 기본 포트(80/443)만
 * - 내부망·사설 주소는 막음. 실제로 접속하는 IP를 접속 직전에 검사해서 DNS를 바꿔치기해도 막힘
 * - 리다이렉트는 최대 5번, 매번 같은 검사
 * - 최대 2MB, 10초
 */

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;
// 정직하게 이름을 밝힘. 브라우저인 척하면 일부 사이트(브런치 등)가 로그인 화면으로 돌려보냄
const UA = "Mozilla/5.0 (compatible; HanjulSeojae/1.0; +https://hanjul-seojae.vercel.app)";

export type FetchFail =
  | "blocked" // 내부 주소 등 막힌 주소
  | "http" // 4xx/5xx (유료·로그인 글 포함)
  | "type" // HTML이 아님 (PDF 등)
  | "size" // 너무 큼
  | "timeout"
  | "network";

export type FetchResult = { ok: true; html: string; finalUrl: string } | { ok: false; reason: FetchFail; status?: number };

/** 공개 인터넷 주소인지. 사설·루프백·링크로컬·CGNAT·멀티캐스트 등은 false */
export function isPublicIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 169 && b === 254) return false; // 링크로컬, 클라우드 메타데이터
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 192 && b === 0) return false; // 192.0.0.0/24, 192.0.2.0/24
    if (a === 198 && (b === 18 || b === 19)) return false;
    if (a === 198 && b === 51) return false;
    if (a === 203 && b === 0) return false;
    if (a >= 224) return false; // 멀티캐스트, 예약
    return true;
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicIp(mapped[1]);
    if (v === "::" || v === "::1") return false;
    if (/^f[cd]/.test(v)) return false; // fc00::/7
    if (/^fe[89ab]/.test(v)) return false; // fe80::/10
    if (/^ff/.test(v)) return false; // 멀티캐스트
    if (v.startsWith("64:ff9b:") || v.startsWith("2001:db8") || v.startsWith("2002:")) return false;
    return true;
  }
  return false;
}

class BlockedError extends Error {}

/** 접속 직전 DNS 결과를 검사하는 조회 함수 */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    const list = addresses as dns.LookupAddress[];
    if (!list.length || list.some((a) => !isPublicIp(a.address))) {
      return callback(new BlockedError("blocked address"), "", 0);
    }
    if ((options as dns.LookupOptions).all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

function checkUrl(u: URL): boolean {
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  if (u.username || u.password) return false;
  const h = u.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(h)) return isPublicIp(h);
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return false;
  return h.includes(".");
}

type Raw = { status: number; headers: http.IncomingHttpHeaders; body?: Buffer };

function requestOnce(u: URL): Promise<Raw> {
  return new Promise((resolve, reject) => {
    const lib = u.protocol === "https:" ? https : http;
    const req = lib.request(
      u,
      {
        method: "GET",
        lookup: safeLookup,
        headers: {
          "user-agent": UA,
          accept: "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8",
          "accept-language": "ko-KR,ko;q=0.9,en;q=0.8",
          "accept-encoding": "gzip, deflate, br",
        },
        timeout: TIMEOUT_MS,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          return resolve({ status, headers: res.headers });
        }
        if (status >= 400) {
          res.resume();
          return resolve({ status, headers: res.headers });
        }
        const type = String(res.headers["content-type"] ?? "").toLowerCase();
        if (type && !/text\/html|application\/xhtml|text\/plain/.test(type)) {
          res.resume();
          return reject(Object.assign(new Error("type"), { reason: "type" as FetchFail }));
        }
        const len = Number(res.headers["content-length"] ?? 0);
        if (len > MAX_BYTES) {
          res.destroy();
          return reject(Object.assign(new Error("size"), { reason: "size" as FetchFail }));
        }
        const enc = String(res.headers["content-encoding"] ?? "").toLowerCase();
        const stream =
          enc === "gzip" ? res.pipe(zlib.createGunzip())
          : enc === "br" ? res.pipe(zlib.createBrotliDecompress())
          : enc === "deflate" ? res.pipe(zlib.createInflate())
          : res;
        const chunks: Buffer[] = [];
        let total = 0;
        stream.on("data", (c: Buffer) => {
          total += c.length;
          if (total > MAX_BYTES) {
            res.destroy();
            stream.destroy();
            reject(Object.assign(new Error("size"), { reason: "size" as FetchFail }));
            return;
          }
          chunks.push(c);
        });
        stream.on("end", () => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) }));
        stream.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(Object.assign(new Error("timeout"), { reason: "timeout" as FetchFail })));
    req.on("error", reject);
    req.end();
  });
}

/** 글자 인코딩을 찾아 글자로 바꿈 (한국 사이트의 euc-kr 포함) */
function decode(body: Buffer, contentType: string): string {
  const pick = (s: string | undefined) => s?.trim().toLowerCase().replace(/["']/g, "");
  let charset = pick(contentType.match(/charset=([^;]+)/i)?.[1]);
  if (!charset) {
    const head = body.subarray(0, 4096).toString("latin1");
    charset = pick(head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1]);
  }
  try {
    return new TextDecoder(charset || "utf-8").decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

export async function fetchPage(start: URL): Promise<FetchResult> {
  let u = start;
  const deadline = Date.now() + TIMEOUT_MS * 2;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!checkUrl(u)) return { ok: false, reason: "blocked" };
    if (Date.now() > deadline) return { ok: false, reason: "timeout" };
    let r: Raw;
    try {
      r = await requestOnce(u);
    } catch (e) {
      if (e instanceof BlockedError || (e as { cause?: unknown }).cause instanceof BlockedError) return { ok: false, reason: "blocked" };
      const reason = (e as { reason?: FetchFail }).reason;
      if (reason) return { ok: false, reason };
      if (String((e as Error).message).includes("blocked address")) return { ok: false, reason: "blocked" };
      return { ok: false, reason: "network" };
    }
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.location;
      if (!loc) return { ok: false, reason: "http", status: r.status };
      try {
        u = new URL(loc, u);
      } catch {
        return { ok: false, reason: "http", status: r.status };
      }
      continue;
    }
    if (r.status >= 400) return { ok: false, reason: "http", status: r.status };
    return { ok: true, html: decode(r.body ?? Buffer.alloc(0), String(r.headers["content-type"] ?? "")), finalUrl: u.toString() };
  }
  return { ok: false, reason: "http" };
}
