import { after, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAllowedEmail, supabaseServer } from "@/lib/supabase/server";
import { parseHttpUrl, urlKey } from "@/lib/url";
import { host, LIMIT_NOTE, seoulDate } from "@/lib/article";
import { fetchPage } from "@/lib/server/fetchPage";
import { extract, readingMinutes } from "@/lib/server/extract";
import { summarize } from "@/lib/server/summarize";

// 요약은 응답을 보낸 뒤 이어서 함. 이 시간 안에 끝나야 함
export const maxDuration = 300;

/** 하루 요약 호출 상한. 환경 변수로 바꿀 수 있음 */
const DAILY_LIMIT = Math.max(1, Number(process.env.DAILY_SUMMARY_LIMIT) || 30);
/** 이보다 짧으면 본문을 못 읽은 것으로 봄 (공백 뺀 글자 수) */
const MIN_BODY = 400;
/** 직접 붙여넣은 본문은 사람이 고른 글이라 기준을 낮춤 */
const MIN_PASTE = 200;
const PASTE_MAX = 200_000;

const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
const bodyLen = (t: string) => t.replace(/\s/g, "").length;

type Db = SupabaseClient;

async function usedToday(db: Db): Promise<number> {
  const { count } = await db
    .from("api_calls")
    .select("id", { count: "exact", head: true })
    .eq("day", seoulDate(new Date()));
  return count ?? 0;
}

async function setStatus(db: Db, id: string, status: string, note = "", extra: Record<string, unknown> = {}) {
  await db
    .from("articles")
    .update({ status, status_note: note, status_at: new Date().toISOString(), ...extra })
    .eq("id", id);
}

/** 본문 가져오기 → 요약 → 저장. 응답을 보낸 뒤 실행됨 */
async function run(db: Db, id: string, url: string | null, pasted: string | null) {
  try {
    let text = pasted ?? "";
    let meta = { title: "", source: host(url), author: "", published: null as string | null };

    if (!pasted) {
      const u = url ? parseHttpUrl(url) : null;
      if (!u) return setStatus(db, id, "waiting", "nobody");
      const page = await fetchPage(u);
      if (!page.ok) return setStatus(db, id, "waiting", page.status ? `${page.reason}_${page.status}` : page.reason);
      const ex = extract(page.html);
      meta = { title: ex.title, source: ex.source || host(page.finalUrl), author: ex.author, published: ex.published };
      text = ex.text;
      // 요약 전에도 목록에 제목이 보이게 먼저 저장
      await db
        .from("articles")
        .update({ title: meta.title.slice(0, 200), source: meta.source.slice(0, 80), published: meta.published })
        .eq("id", id);
      if (bodyLen(text) < MIN_BODY) return setStatus(db, id, "waiting", "short");
    }

    if ((await usedToday(db)) >= DAILY_LIMIT) return setStatus(db, id, "waiting", LIMIT_NOTE);

    const call = await db.from("api_calls").insert({ article_id: id }).select("id").single();
    const r = await summarize({ text, url, ...meta });
    if (call.data) {
      await db
        .from("api_calls")
        .update({ ok: r.ok, kind: r.model ? `summary:${r.model}` : "summary", input_tokens: r.usage?.input ?? null, output_tokens: r.usage?.output ?? null })
        .eq("id", call.data.id);
    }

    if (!r.ok) {
      if (r.reason === "unreadable") return setStatus(db, id, "waiting", "unreadable");
      // 무료 등급의 분당·하루 사용량을 넘은 경우: 하루 상한과 같은 안내로 멈춤
      if (r.reason === "quota") return setStatus(db, id, "waiting", LIMIT_NOTE);
      console.error("[summary]", id, r.reason, r.detail ?? "");
      return setStatus(db, id, "failed", r.detail ? `${r.reason}_${r.detail}` : r.reason);
    }

    const s = r.summary;
    await setStatus(db, id, "ready", "", {
      title: s.title || meta.title.slice(0, 200),
      author: s.author || meta.author.slice(0, 60),
      published: s.published,
      source: meta.source.slice(0, 80),
      minutes: readingMinutes(text),
      gist: s.gist,
      points: s.points,
      apply: s.apply,
      tags: s.tags,
    });
  } catch (e) {
    console.error("[summary] crashed", id, e);
    await setStatus(db, id, "failed", "error").catch(() => {});
  }
}

/**
 * 글 추가·다시 요약
 * - { url, body? }: 새 링크 저장. 이미 있으면 그 글을 알려줌
 * - { body }: 본문만 붙여넣은 새 글
 * - { id, body? }: 있는 글을 다시 요약 (본문을 주면 그 본문으로)
 */
export async function POST(req: Request) {
  const db = await supabaseServer();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || !isAllowedEmail(user.email)) return bad("로그인이 필요해요.", 401);

  let input: { url?: unknown; body?: unknown; id?: unknown };
  try {
    input = await req.json();
  } catch {
    return bad("요청을 읽지 못했어요.");
  }
  const rawUrl = typeof input.url === "string" ? input.url.trim() : "";
  const pasted = typeof input.body === "string" ? input.body.trim().slice(0, PASTE_MAX) : "";
  const id = typeof input.id === "string" ? input.id : "";

  if (pasted && bodyLen(pasted) < MIN_PASTE) return bad("본문이 너무 짧아요. 글 전체를 붙여넣어 주세요.");
  const limited = (await usedToday(db)) >= DAILY_LIMIT;

  // 있는 글 다시 요약
  if (id) {
    const { data: a } = await db.from("articles").select("id,url").eq("id", id).maybeSingle();
    if (!a) return bad("글을 찾지 못했어요.", 404);
    await setStatus(db, id, "summarizing");
    after(() => run(db, id, a.url, pasted || null));
    return NextResponse.json({ id, limited });
  }

  // 새 글
  const u = rawUrl ? parseHttpUrl(rawUrl) : null;
  if (rawUrl && !u) return bad("http나 https로 시작하는 링크만 넣을 수 있어요.");
  if (!u && !pasted) return bad("링크나 본문을 넣어주세요.");
  const key = u ? urlKey(u) : null;

  if (key) {
    const { data: old } = await db.from("articles").select("id,deleted_at").eq("url_key", key).maybeSingle();
    if (old) {
      if (old.deleted_at) await db.from("articles").update({ deleted_at: null }).eq("id", old.id);
      return NextResponse.json({ id: old.id, existing: true });
    }
  }

  const { data: row, error } = await db
    .from("articles")
    .insert({ url: u?.toString() ?? null, url_key: key, origin: "link", status: "summarizing", source: u ? host(u.toString()) : "" })
    .select("id")
    .single();
  if (error || !row) {
    // 동시에 두 번 눌러 같은 링크가 먼저 저장된 경우
    if (error?.code === "23505" && key) {
      const { data: old } = await db.from("articles").select("id").eq("url_key", key).maybeSingle();
      if (old) return NextResponse.json({ id: old.id, existing: true });
    }
    console.error("[articles] insert", error);
    return bad("저장하지 못했어요. 다시 눌러주세요.", 500);
  }

  after(() => run(db, row.id, u?.toString() ?? null, pasted || null));
  return NextResponse.json({ id: row.id, existing: false, limited });
}
