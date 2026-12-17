"use client";

import { useEffect, useRef } from "react";

/**
 * 브라우저 '뒤로 가기'로 맨 위 창만 닫기.
 * 보고서·내 일정 같은 창은 주소가 안 바뀌어 히스토리 항목이 없었고, 뒤로 가기를 누르면 창이 아니라 앞 페이지(다른 언어 지도 등)로 나갔음.
 * 창이 열려 있는 동안 히스토리 항목을 하나씩 쌓고, 뒤로 가기가 오면 맨 위 창만 닫는다.
 * 창을 버튼·Esc 로 닫으면 쌓아 둔 항목도 함께 되돌린다.
 */
type Layer = { close: () => void; dead: boolean };

const stack: Layer[] = [];
let listening = false;
let pendingBack = 0;
let backTimer: ReturnType<typeof setTimeout> | null = null;

const KEY = "tbLayer";

function onPop(e: PopStateEvent) {
  // 쌓은 항목의 깊이. 앞으로 가기(깊이가 같거나 큼)와 우리가 직접 되돌린 경우(이미 stack 이 줄어 있음)는 건드리지 않음
  const depth = typeof e.state?.[KEY] === "number" ? e.state[KEY] : 0;
  while (stack.length > depth) {
    const layer = stack.pop()!;
    if (!layer.dead) layer.close();
  }
}

function release(layer: Layer) {
  layer.dead = true;
  let n = 0;
  while (stack.length && stack[stack.length - 1].dead) {
    stack.pop();
    n++;
  }
  if (!n) return;
  pendingBack += n;
  backTimer ??= setTimeout(() => {
    const k = pendingBack;
    pendingBack = 0;
    backTimer = null;
    if (k > 0) history.go(-k);
  }, 0);
}

/** 이 컴포넌트가 화면에 있는 동안(=창이 열려 있는 동안) 뒤로 가기로 onClose 가 불리게 함 */
export function useBackClose(onClose: () => void) {
  const ref = useRef(onClose);
  useEffect(() => {
    ref.current = onClose;
  });
  useEffect(() => {
    // 개발 모드(StrictMode)의 즉시 해제·재등록 때 항목이 두 번 쌓이지 않게 한 박자 늦춰 쌓음
    let layer: Layer | null = null;
    const id = setTimeout(() => {
      if (!listening) {
        window.addEventListener("popstate", onPop);
        listening = true;
      }
      layer = { close: () => ref.current(), dead: false };
      stack.push(layer);
      history.pushState({ ...(history.state ?? {}), [KEY]: stack.length }, "");
    }, 0);
    return () => {
      clearTimeout(id);
      if (layer && !layer.dead) release(layer);
    };
  }, []);
}
