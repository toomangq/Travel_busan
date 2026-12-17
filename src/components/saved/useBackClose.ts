"use client";

import { useEffect, useRef } from "react";

/**
 * 브라우저 '뒤로 가기'로 맨 위 창만 닫기.
 * 보고서·내 일정 같은 창은 주소가 안 바뀌어 히스토리 항목이 없었고, 뒤로 가기를 누르면 창이 아니라 앞 페이지(다른 언어 지도 등)로 나갔음.
 *
 * 열린 창 수(stack)만큼 히스토리 항목(entries)을 쌓아 둠. 항목은 모두 같은 것이라 '수'만 맞추면 되고,
 * 맞추는 일은 reconcile 한 곳에서만 함: 창이 닫히며 항목을 되돌리는 일과 다른 창이 열리며 항목을 쌓는 일이
 * 같은 순간에 오면 서로 상쇄돼 아무것도 안 함 (저장 창 → 보고서처럼 창이 바로 이어서 바뀔 때 뒤로 가 버리던 문제).
 */
type Layer = { close: () => void };

const KEY = "tbLayer";
const stack: Layer[] = []; // 열려 있는 창 (아래부터)
let entries = 0; // 우리가 쌓아 둔 히스토리 항목 수
let busy = false; // history.go 가 끝나기(popstate)를 기다리는 중
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

function schedule() {
  timer ??= setTimeout(() => {
    timer = null;
    reconcile();
  }, 0);
}

function reconcile() {
  if (busy) return; // 되돌리는 중에는 끝난 뒤 다시 맞춤
  while (entries < stack.length) {
    entries++;
    history.pushState({ ...(history.state ?? {}), [KEY]: entries }, "");
  }
  if (entries > stack.length) {
    const k = entries - stack.length;
    entries = stack.length;
    busy = true;
    history.go(-k);
    setTimeout(() => {
      if (!busy) return;
      busy = false; // popstate 가 안 와도 멈춰 있지 않게
      reconcile();
    }, 600);
  }
}

function onPop(e: PopStateEvent) {
  if (busy) {
    busy = false; // 우리가 되돌린 것
    reconcile();
    return;
  }
  // 사용자가 뒤로·앞으로 감. 항목의 깊이만큼만 창을 남김
  const depth = typeof e.state?.[KEY] === "number" ? e.state[KEY] : 0;
  entries = depth;
  while (stack.length > depth) stack.pop()!.close();
  schedule(); // 앞으로 가기로 항목이 남아 돌아왔으면 다시 맞춤
}

/** 이 컴포넌트가 화면에 있는 동안(=창이 열려 있는 동안) 뒤로 가기로 onClose 가 불리게 함 */
export function useBackClose(onClose: () => void) {
  const ref = useRef(onClose);
  useEffect(() => {
    ref.current = onClose;
  });
  useEffect(() => {
    if (!listening) {
      window.addEventListener("popstate", onPop);
      listening = true;
      // 창을 연 채 새로고침하면 항목에 깊이가 남아 첫 뒤로 가기가 먹지 않음 → 지금 항목을 바닥으로
      if (history.state?.[KEY]) history.replaceState({ ...history.state, [KEY]: 0 }, "");
    }
    const layer: Layer = { close: () => ref.current() };
    stack.push(layer);
    schedule();
    return () => {
      const i = stack.indexOf(layer);
      if (i >= 0) stack.splice(i, 1);
      schedule();
    };
  }, []);
}
