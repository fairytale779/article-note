import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@supabase/supabase-js";
import { Shelf } from "@/components/Shelf";
import { PUBLIC_COLUMNS, type PublicArticle } from "@/lib/article";

// 1분마다 새로 그림. 한 줄을 남기면 길어도 1분 안에 방문자 화면에 반영됨
export const revalidate = 60;

export const metadata: Metadata = {
  title: "한 줄 서재 · 읽고 남긴 한 줄",
  description: "매일 아티클을 짧게 읽고, 나만의 한 줄로 남기는 개인 서재",
  robots: { index: false, follow: false },
  openGraph: {
    title: "한 줄 서재 · 읽고 남긴 한 줄",
    description: "매일 아티클을 짧게 읽고, 나만의 한 줄로 남기는 개인 서재",
    type: "website",
  },
};

/** 방문자용: 로그인 없이 공개용 보기(public_shelf)만 읽음 */
async function load(): Promise<PublicArticle[] | null> {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db
    .from("public_shelf")
    .select(PUBLIC_COLUMNS)
    .order("line_at", { ascending: false, nullsFirst: false });
  if (error) return null;
  return data as unknown as PublicArticle[];
}

export default async function ShelfPage() {
  const items = await load();
  return (
    <Suspense>
      <Shelf items={items} />
    </Suspense>
  );
}
