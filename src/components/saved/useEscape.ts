"use client";

import { useEffect, useRef } from "react";

/** Esc 로 맨 위 창만 닫음 (캡처 단계에서 막아 뒤에 열린 카드·창의 Esc 는 안 불림) */
export function useEscape(onClose: () => void, enabled = true) {
  const ref = useRef(onClose);
  useEffect(() => {
    ref.current = onClose;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return; // 한글 입력 취소는 창을 닫지 않음
      if ((e.target as Element).closest?.("[data-own-escape]")) return; // 입력 칸이 직접 처리
      e.stopImmediatePropagation();
      ref.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [enabled]);
}
