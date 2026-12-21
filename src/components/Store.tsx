"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { ARTICLE_COLUMNS, seoulDate, type Article } from "@/lib/article";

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
};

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
    <Ctx.Provider value={{ items, state, todayRun, reload, saveLine, toggleRead, remove, toast }}>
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
