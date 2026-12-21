"use client";

import { useEffect, useRef, useState } from "react";
import { drafts, LINE_MAX, type Article } from "@/lib/article";
import { useStore } from "./Store";

/**
 * F4 나만의 한 줄
 * - 글당 1개, 최대 200자, Enter로 저장 (한글 조합 중 Enter는 무시)
 * - 저장하면 읽음 처리, 고치거나 비울 수 있음
 * - 저장 전 내용은 기기 안에 둬서 화면을 옮겨도 남음
 */
export function LineForm({ article }: { article: Article }) {
  const { saveLine, toast } = useStore();
  const id = article.id;
  const [value, setValue] = useState(() => drafts.get(id) ?? article.line);
  const [saving, setSaving] = useState(false);
  const composing = useRef(false);

  // 다른 기기에서 한 줄이 바뀌었고, 여기서 쓰던 내용이 없으면 새 값으로 맞춤
  useEffect(() => {
    if (drafts.get(id) === null) setValue(article.line);
  }, [id, article.line]);

  function onChange(v: string) {
    const one = v.replace(/\s*\n\s*/g, " ").slice(0, LINE_MAX);
    setValue(one);
    if (one === article.line) drafts.clear(id);
    else drafts.set(id, one);
  }

  async function submit() {
    if (saving) return;
    const v = value.trim().replace(/\s+/g, " ").slice(0, LINE_MAX);
    if (v === article.line && article.read) {
      drafts.clear(id);
      setValue(v);
      return;
    }
    setSaving(true);
    const ok = await saveLine(id, v);
    setSaving(false);
    if (ok) {
      drafts.clear(id);
      setValue(v);
      toast(v ? "한 줄을 남겼어요." : "한 줄을 비웠어요.");
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    // 한글 조합 중 Enter: isComposing, Safari의 keyCode 229, 조합 이벤트 세 가지로 거름
    if (e.nativeEvent.isComposing || e.keyCode === 229 || composing.current) return;
    e.preventDefault();
    submit();
  }

  const label = article.line ? "고치기" : "남기기";
  return (
    <form
      className="lineform memo"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor={`line-${id}`}>나만의 한 줄</label>
      <div className="lineform-row">
        <textarea
          id={`line-${id}`}
          className="pen"
          rows={2}
          maxLength={LINE_MAX}
          enterKeyHint="done"
          placeholder="읽고 남은 생각 한 줄"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => setTimeout(() => (composing.current = false), 0)}
        />
        <button className="main" disabled={saving}>
          {saving ? "저장 중" : label}
        </button>
      </div>
      <span className="count" aria-live="off">
        {value.length}/{LINE_MAX}
      </span>
    </form>
  );
}
