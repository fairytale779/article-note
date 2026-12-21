"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { ARTICLE_COLUMNS, isStuck, seoulDate, type Article } from "@/lib/article";

type Toast = { id: number; text: string; undo?: () => void };

type Store = {
  items: Article[];
  state: "loading" | "ready" | "error";
  todayRun: { delivered: number } | null;
  reload: () => Promise<void>;
  /** 한 줄 저장. 저장하면 자동으로 읽음 처리. 성공하면 true */
  saveLine: (id: string, line: string) => Promise<boolean>;
  toggleRead: (id: string) => Promise<void>;
  remove: (id: string) => Promise<boolean>;
  toast: (text: string, undo?: () => void) => void;
  /** 링크·본문으로 글 추가. 성공하면 글 id (이미 있던 글이면 그 글) */
  add: (url: string, body: string) => Promise<string | null>;
  /** 다시 요약. 본문을 주면 그 본문으로 요약 */
  resummarize: (id: string, body?: string) => Promise<boolean>;
};

const LIMIT_MSG = "오늘 요약 한도에 닿았어요. 글은 저장했고, 내일 다시 요약할 수 있어요.";

async function postArticle(payload: Record<string, string>): Promise<{ id?: string; existing?: boolean; limited?: boolean; error?: string }> {
  try {
    const res = await fetch("/api/articles", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.error || "저장하지 못했어요. 다시 눌러주세요." };
    return data;
  } catch {
    return { error: "연결이 끊겼어요. 다시 눌러주세요." };
  }
}

const Ctx = createContext<Store | null>(null);
const SAVE_FAIL = "저장하지 못했어요. 다시 눌러주세요.";
const UNDO_MS = 6000;

const sortNewest = (list: Article[]) =>
  [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));

export function StoreProvider({ children }: { children: React.ReactNode }) {
  // 서버에서 미리 그릴 때는 연결하지 않도록, 쓸 때 연결을 꺼냄
  const db = useCallback(() => supabaseBrowser(), []);
  const [items, setItems] = useState<Article[]>([]);
  const [state, setState] = useState<Store["state"]>("loading");
  const [todayRun, setTodayRun] = useState<Store["todayRun"]>(null);
  const [toastMsg, setToastMsg] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const toast = useCallback((text: string, undo?: () => void) => {
    clearTimeout(timer.current);
    setToastMsg({ id: Date.now(), text, undo });
    timer.current = setTimeout(() => setToastMsg(null), UNDO_MS);
  }, []);

  const reload = useCallback(async () => {
    const [arts, run] = await Promise.all([
      db().from("articles").select(ARTICLE_COLUMNS).is("deleted_at", null).order("created_at", { ascending: false }),
      db().from("delivery_runs").select("delivered,result").eq("run_date", seoulDate(new Date())).maybeSingle(),
    ]);
    if (arts.error) {
      setState((s) => (s === "ready" ? s : "error"));
      return;
    }
    setItems(arts.data as unknown as Article[]);
    setTodayRun(run.data && run.data.result !== "running" ? { delivered: run.data.delivered } : null);
    setState("ready");
  }, [db]);

  // 처음 열 때 + 앱으로 돌아올 때마다 다시 불러옴 (다른 기기에서 바꾼 내용 반영)
  useEffect(() => {
    reload();
    const onVisible = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [reload]);

  // 요약 중인 글이 있으면 몇 초마다 다시 불러와 결과를 보여줌
  const summarizing = items.some((a) => a.status === "summarizing" && !isStuck(a));
  useEffect(() => {
    if (!summarizing) return;
    const t = setInterval(() => document.visibilityState === "visible" && reload(), 4000);
    return () => clearInterval(t);
  }, [summarizing, reload]);

  const add = useCallback(
    async (url: string, body: string) => {
      const r = await postArticle({ url, body });
      if (r.error || !r.id) {
        toast(r.error ?? "저장하지 못했어요. 다시 눌러주세요.");
        return null;
      }
      await reload();
      if (r.existing) toast("이미 저장한 글이에요.");
      else if (r.limited) toast(LIMIT_MSG);
      return r.id;
    },
    [reload, toast],
  );

  const resummarize = useCallback(
    async (id: string, body?: string) => {
      const r = await postArticle(body ? { id, body } : { id });
      if (r.error) {
        toast(r.error);
        return false;
      }
      await reload();
      if (r.limited) toast(LIMIT_MSG);
      return true;
    },
    [reload, toast],
  );

  const patch = useCallback(
    async (id: string, change: Partial<Article>): Promise<boolean> => {
      const before = itemsRef.current.find((a) => a.id === id);
      if (!before) return false;
      setItems((list) => list.map((a) => (a.id === id ? { ...a, ...change } : a)));
      const { error } = await db().from("articles").update(change).eq("id", id);
      if (error) {
        setItems((list) => list.map((a) => (a.id === id ? before : a)));
        toast(SAVE_FAIL);
        return false;
      }
      return true;
    },
    [db, toast],
  );

  const saveLine = useCallback(
    (id: string, line: string) =>
      patch(id, { line, line_at: line ? new Date().toISOString() : null, read: true }),
    [patch],
  );

  const toggleRead = useCallback(
    async (id: string) => {
      const a = itemsRef.current.find((x) => x.id === id);
      if (a) await patch(id, { read: !a.read });
    },
    [patch],
  );

  const remove = useCallback(
    async (id: string) => {
      const before = itemsRef.current.find((a) => a.id === id);
      if (!before) return false;
      setItems((list) => list.filter((a) => a.id !== id));
      const { error } = await db().from("articles").update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) {
        setItems((list) => sortNewest([...list, before]));
        toast("지우지 못했어요. 다시 눌러주세요.");
        return false;
      }
      toast("글을 지웠어요.", async () => {
        setItems((list) => sortNewest([...list.filter((a) => a.id !== id), before]));
        const r = await db().from("articles").update({ deleted_at: null }).eq("id", id);
        if (r.error) {
          setItems((list) => list.filter((a) => a.id !== id));
          toast("되돌리지 못했어요. 다시 눌러주세요.");
        }
      });
      return true;
    },
    [db, toast],
  );

  return (
    <Ctx.Provider value={{ items, state, todayRun, reload, saveLine, toggleRead, remove, toast, add, resummarize }}>
      {children}
      {toastMsg && (
        <div className="toast" role="status" key={toastMsg.id}>
          <span>{toastMsg.text}</span>
          {toastMsg.undo && (
            <button
              type="button"
              onClick={() => {
                toastMsg.undo?.();
                clearTimeout(timer.current);
                setToastMsg(null);
              }}
            >
              되돌리기
            </button>
          )}
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider 밖에서 useStore를 썼어요");
  return s;
}
