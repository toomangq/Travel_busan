"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/** cx, cy: 화면 중심의 지도 좌표 / u: 화면 1px 당 지도 단위 (작을수록 확대) */
export type Camera = { cx: number; cy: number; u: number };

type Options = {
  width: number;
  height: number;
  /** 가장 많이 확대했을 때의 u */
  minUnitsPerPx?: number;
};

const DOUBLE_TAP_MS = 300;
const DRAG_THRESHOLD_PX = 6;
/**
 * 화면 밖으로 미리 그려 두는 여백 (화면 너비·높이 대비, 한쪽마다).
 * 모바일(폭 640px 미만)은 작게: 0.5 면 화면 넓이의 4배를 그려야 해서 화면이 덜 그려질 수 있음. 0.35 면 약 2.9배
 */
const overscanFor = (screenWidth: number) => (screenWidth < 640 ? 0.35 : 0.5);
/** 움직이는 동안 이만큼 넘게 늘어나면 흐려지므로 중간에 다시 그림 */
const MAX_STRETCH = 2;
/** 휠을 멈추고 이만큼 지나면 다시 그림 */
const WHEEL_SETTLE_MS = 160;

/**
 * 지도 확대/이동 훅
 * - 마우스: 휠 확대/축소(커서 기준), 드래그 이동, 더블클릭 확대
 * - 터치: 한 손가락 이동, 두 손가락 핀치 확대/축소, 두 번 탭 확대
 * - 키보드: 방향키 이동, +/- 확대/축소, 0 전체 보기
 *
 * 성능: 움직이는 동안에는 SVG를 다시 그리지 않고, 화면보다 넓게(OVERSCAN) 그려 둔 그림을
 * CSS transform으로 밀고 늘리기만 함(GPU 합성). 손을 떼면 그때 한 번 다시 그림.
 * 넓은 화면은 여백을 넘으면 중간에도 다시 그림. 모바일은 손가락이 닿아 있는 동안에는 다시 그리지 않음(깜빡임 방지).
 * - cam: 마지막으로 그린 카메라 (React 상태, SVG viewBox·이름표 계산 기준)
 * - live: 지금 화면에 보이는 카메라 (ref, 매 프레임 바뀜)
 */
export function useMapViewport({ width, height, minUnitsPerPx = 0.18 }: Options) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState<Camera>({ cx: width / 2, cy: height / 2, u: 1 });
  const camRef = useRef(cam);
  const liveRef = useRef(cam);
  const sizeRef = useRef(size);
  const initialized = useRef(false);
  const anim = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const commitPending = useRef(false);
  /** 지금 지도에 닿아 있는 손가락·마우스 */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const wheelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** 지도 전체가 화면에 들어오는 u (가장 축소된 상태) */
  const containU = useCallback(
    (s = sizeRef.current) => (s.w && s.h ? Math.max(width / s.w, height / s.h) : 1),
    [width, height],
  );

  const clamp = useCallback(
    (c: Camera, s = sizeRef.current): Camera => {
      if (!s.w || !s.h) return c;
      const u = Math.min(containU(s), Math.max(minUnitsPerPx, c.u));
      const hw = (s.w * u) / 2;
      const hh = (s.h * u) / 2;
      const cx = hw * 2 >= width ? width / 2 : Math.min(width - hw, Math.max(hw, c.cx));
      const cy = hh * 2 >= height ? height / 2 : Math.min(height - hh, Math.max(hh, c.cy));
      return { cx, cy, u };
    },
    [containU, minUnitsPerPx, width, height],
  );

  /** 움직이는 동안 장식 애니메이션 멈춤 (globals.css의 [data-moving]) */
  const setMoving = (on: boolean) => {
    const el = containerRef.current;
    if (!el) return;
    if (on) el.dataset.moving = "";
    else delete el.dataset.moving;
  };

  /** 지금 보이는 카메라를 SVG에 반영 (React 렌더 1번) */
  const commit = useCallback(() => {
    const l = liveRef.current;
    const c = camRef.current;
    if (l.cx === c.cx && l.cy === c.cy && l.u === c.u) return;
    commitPending.current = true;
    setCam(l);
  }, []);

  /** 그려 둔 그림(cam 기준)을 지금 카메라(live)에 맞게 밀고 늘림 */
  const applyTransform = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const c = camRef.current;
    const l = liveRef.current;
    const s = c.u / l.u;
    const tx = (c.cx - l.cx) / l.u;
    const ty = (c.cy - l.cy) / l.u;
    el.style.transform = s === 1 && tx === 0 && ty === 0 ? "" : `translate3d(${tx}px, ${ty}px, 0) scale(${s})`;
    // 그려 둔 여백을 벗어나 빈 곳이 보이거나 너무 늘어나 흐려지면 중간에 다시 그림
    const { w, h } = sizeRef.current;
    // 모바일은 손가락을 모두 뗄 때까지 미룸 (도중에 다시 그리면 깜빡임). 빈 가장자리는 바다색으로 보임
    if (w < 640 && pointers.current.size > 0) return;
    const reach = s * (0.5 + overscanFor(w));
    const covered = reach * w >= 0.5 * w + Math.abs(tx) && reach * h >= 0.5 * h + Math.abs(ty);
    if ((!covered || s > MAX_STRETCH) && !commitPending.current) commit();
  }, [commit]);

  // 새로 그린 뒤(화면에 나오기 전) transform을 다시 맞춤 → 깜빡임 없음
  useLayoutEffect(() => {
    camRef.current = cam;
    sizeRef.current = size;
    commitPending.current = false;
    applyTransform();
  }, [cam, size, applyTransform]);

  /** 화면에 보이는 카메라만 바꿈 (다시 그리지 않음, 프레임마다 1번 반영) */
  const setLive = useCallback(
    (c: Camera) => {
      liveRef.current = clamp(c);
      setMoving(true);
      if (frame.current === null) {
        frame.current = requestAnimationFrame(() => {
          frame.current = null;
          applyTransform();
        });
      }
    },
    [clamp, applyTransform],
  );

  /** 움직임이 끝남: 최종 위치로 다시 그림 */
  const settle = useCallback(() => {
    setMoving(false);
    commit();
  }, [commit]);

  const stopAnim = () => {
    if (anim.current !== null) cancelAnimationFrame(anim.current);
    anim.current = null;
  };

  /** 바로 이동해서 다시 그림 (키보드·버튼) */
  const update = useCallback(
    (fn: (c: Camera) => Camera) => {
      stopAnim();
      liveRef.current = clamp(fn(liveRef.current));
      settle();
    },
    [clamp, settle],
  );

  /** 첫 화면: 넓은 화면은 전체 보기, 좁은 세로 화면은 세로 높이에 맞춰 도심 중심 */
  const initialCamera = useCallback(
    (s: { w: number; h: number }): Camera => {
      const contain = containU(s);
      if (s.w < 640) {
        return clamp({ cx: width * 0.52, cy: height * 0.62, u: Math.min(contain, (height / s.h) * 0.85) }, s);
      }
      return clamp({ cx: width / 2, cy: height / 2, u: contain }, s);
    },
    [clamp, containU, width, height],
  );

  // 화면 크기 추적
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const s = { w: entry.contentRect.width, h: entry.contentRect.height };
      if (!s.w || !s.h) return;
      sizeRef.current = s;
      setSize(s);
      if (!initialized.current) {
        initialized.current = true;
        liveRef.current = initialCamera(s);
      } else {
        liveRef.current = clamp(liveRef.current, s);
      }
      setCam(liveRef.current);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [clamp, initialCamera]);

  /** 화면 좌표 → 지도 좌표 (지금 보이는 카메라 기준) */
  const toMap = useCallback((clientX: number, clientY: number) => {
    const r = containerRef.current?.getBoundingClientRect();
    const c = liveRef.current;
    if (!r) return { x: c.cx, y: c.cy };
    return { x: c.cx + (clientX - r.left - r.width / 2) * c.u, y: c.cy + (clientY - r.top - r.height / 2) * c.u };
  }, []);

  const zoomed = (c: Camera, factor: number, x = c.cx, y = c.cy): Camera => {
    const u = c.u / factor;
    const k = u / c.u;
    return { cx: x - (x - c.cx) * k, cy: y - (y - c.cy) * k, u };
  };

  const zoomAt = useCallback(
    (factor: number, px?: number, py?: number) => update((c) => zoomed(c, factor, px, py)),
    [update],
  );

  /** 부드럽게 이동/확대 (움직이는 동안은 밀고 늘리기만, 끝나면 다시 그림) */
  const flyTo = useCallback(
    (x: number, y: number, targetU?: number) => {
      stopAnim();
      const from = liveRef.current;
      const to = clamp({ cx: x, cy: y, u: targetU ?? Math.min(from.u, 0.45) });
      const t0 = performance.now();
      const dur = 450;
      setMoving(true);
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - t, 3);
        // 확대 비율은 로그 공간에서 보간해야 자연스러움
        const u = Math.exp(Math.log(from.u) + (Math.log(to.u) - Math.log(from.u)) * e);
        liveRef.current = clamp({ cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e, u });
        applyTransform();
        if (t < 1) {
          anim.current = requestAnimationFrame(step);
        } else {
          anim.current = null;
          settle();
        }
      };
      anim.current = requestAnimationFrame(step);
    },
    [clamp, applyTransform, settle],
  );

  const reset = useCallback(() => {
    const s = sizeRef.current;
    flyTo(width / 2, height / 2, containU(s));
  }, [flyTo, containU, width, height]);

  /** 주어진 지점들이 한 화면에 들어오도록 이동·확대 (1곳이면 그곳으로만 이동) */
  const fitTo = useCallback(
    /** inset: 패널에 가려지는 화면 영역(px). 남은 자리 가운데에 맞춤 */
    (pts: { x: number; y: number }[], inset: { left?: number; bottom?: number } = {}) => {
      if (!pts.length) return;
      const s = sizeRef.current;
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
      const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      if (!s.w || !s.h) return flyTo(cx, cy, 0.45);
      const { left = 0, bottom = 0 } = inset;
      // 화면 가장자리·버튼에 가리지 않도록 여백을 둠
      const u = pts.length === 1 ? 0.45 : Math.max(0.3, (x1 - x0) / ((s.w - left) * 0.7), (y1 - y0) / ((s.h - bottom) * 0.6));
      const to = { cx: cx - (left / 2) * u, cy: cy + (bottom / 2) * u, u };
      // 모바일은 애니메이션 없이 바로 이동: 일정 시트가 뜨는 동안 큰 지도를 늘리면 화면이 깨짐
      if (s.w < 640) return update(() => to);
      flyTo(to.cx, to.cy, to.u);
    },
    [flyTo, update],
  );

  // 휠: passive가 아니어야 페이지 스크롤/브라우저 확대를 막을 수 있음
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stopAnim();
      const p = toMap(e.clientX, e.clientY);
      // 트랙패드 핀치(ctrlKey)는 delta가 작으므로 더 민감하게
      const k = e.ctrlKey ? 0.01 : 0.0018;
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      setLive(zoomed(liveRef.current, Math.exp(-delta * k), p.x, p.y));
      if (wheelTimer.current) clearTimeout(wheelTimer.current);
      wheelTimer.current = setTimeout(settle, WHEEL_SETTLE_MS);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      svg.removeEventListener("wheel", onWheel);
      if (wheelTimer.current) clearTimeout(wheelTimer.current);
    };
  }, [toMap, setLive, settle]);

  // 모바일 앱 안 브라우저는 화면이 바뀌거나 다른 앱에 다녀오면 다시 그리지 않고 비워 두는 경우가 있음
  // (드래그하면 돌아옴) → 지도를 아주 살짝 움직였다 되돌려 다시 그리게 함
  const repaintTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  /** soft: 명소·장소 카드처럼 지도 위에 얹은 카드만 열고 닫을 때. 투명도(0.99)는 건드리지 않고 지도만 살짝 밀었다 되돌림 (투명도를 바꾸면 모바일에서 화면 전체가 한 번 깜빡임) */
  const repaint = useCallback((soft = false) => {
    /** 일정 시트의 스크롤 목록([data-scroll])도 1px 밀었다 되돌림. 값: 원래 위치 */
    const scrolled = new Map<HTMLElement, number>();
    const nudgeLists = (on: boolean) => {
      containerRef.current?.querySelectorAll<HTMLElement>("[data-scroll]").forEach((list) => {
        list.style.opacity = on ? "0.99" : "";
        if (on) {
          const top = list.scrollTop;
          scrolled.set(list, top);
          list.scrollTop = top > 0 ? top - 1 : top + 1;
        } else {
          const top = scrolled.get(list);
          if (top !== undefined) list.scrollTop = top;
          scrolled.delete(list);
        }
      });
    };
    const nudge = (on: boolean) => {
      const box = containerRef.current;
      const stage = stageRef.current;
      if (!box || !stage) return;
      if (!soft) {
        box.style.opacity = on ? "0.99" : "";
        nudgeLists(on);
      }
      if (on) stage.style.transform = "translate3d(0, 0.5px, 0)";
      else applyTransform();
    };
    repaintTimers.current.forEach(clearTimeout);
    nudgeLists(false); // 앞선 호출이 되돌리기 전에 끊겼으면 먼저 되돌림
    if (soft && containerRef.current) containerRef.current.style.opacity = ""
    // 바뀐 직후에는 그리기가 무시될 수 있어 전환이 끝난 뒤(0.4초) 한 번 더
    repaintTimers.current = (soft ? [0] : [0, 400]).flatMap((at) => [setTimeout(() => nudge(true), at), setTimeout(() => nudge(false), at + 80)]);
  }, [applyTransform]);

  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === "visible") repaint();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("pageshow", onReturn);
    window.addEventListener("focus", onReturn);
    const timers = repaintTimers;
    return () => {
      timers.current.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("pageshow", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [repaint]);

  useEffect(
    () => () => {
      stopAnim();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  // ---- 포인터(마우스/터치) 처리
  const gesture = useRef<{ dist: number; mx: number; my: number } | null>(null);
  const moved = useRef(0);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);

  /** 닿아 있는 손가락이 둘이면 그 둘로 확대 기준을 새로 잡음 */
  const startGesture = () => {
    const [a, b] = [...pointers.current.values()];
    gesture.current = pointers.current.size === 2 ? { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 } : null;
  };

  // 드래그로 판단되기 전에 지도 밖에서 손을 떼면 svg 는 pointerup 을 받지 못함 → 여기서 정리 (안 하면 지도가 커서에 붙어 다님)
  useEffect(() => {
    const onUp = (e: PointerEvent) => {
      if (!pointers.current.delete(e.pointerId)) return; // svg 가 이미 처리함
      gesture.current = null;
      if (!pointers.current.size && anim.current === null) settle();
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [settle]);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stopAnim();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) moved.current = 0;
    if (pointers.current.size === 2) {
      startGesture();
      moved.current = Infinity; // 두 손가락 제스처 뒤에는 클릭으로 처리하지 않음
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    if (e.pointerType === "mouse" && e.buttons === 0) {
      pointers.current.delete(e.pointerId); // 브라우저 창 밖에서 버튼을 뗌
      settle();
      return;
    }
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);

    if (pointers.current.size === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      moved.current += Math.abs(dx) + Math.abs(dy);
      if (moved.current > DRAG_THRESHOLD_PX) {
        // 드래그로 판단된 뒤에만 포인터를 잡음 (그래야 마커 클릭이 정상 동작)
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
        const c = liveRef.current;
        setLive({ ...c, cx: c.cx - dx * c.u, cy: c.cy - dy * c.u });
      }
    } else if (pointers.current.size === 2 && gesture.current) {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const g = gesture.current;
      const r = containerRef.current!.getBoundingClientRect();
      const c = liveRef.current;
      // 두 손가락 중심점이 같은 지도 위치를 유지하도록 이동 + 확대
      const px = c.cx + (g.mx - r.left - r.width / 2) * c.u;
      const py = c.cy + (g.my - r.top - r.height / 2) * c.u;
      const u = (c.u * g.dist) / dist;
      setLive({ u, cx: px - (mx - r.left - r.width / 2) * u, cy: py - (my - r.top - r.height / 2) * u });
      gesture.current = { dist, mx, my };
    }
  };

  const endPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const had = pointers.current.delete(e.pointerId);
    startGesture();
    if (!had || pointers.current.size > 0) return;
    // 모든 손가락을 뗐으면 최종 위치로 다시 그림
    if (anim.current === null) settle();
    if (e.type !== "pointerup") return;
    // 두 번 탭/더블클릭 확대 (마커 위가 아닐 때)
    if (moved.current <= DRAG_THRESHOLD_PX && !(e.target as Element).closest("[data-marker]")) {
      const now = performance.now();
      const lt = lastTap.current;
      if (lt && now - lt.t < DOUBLE_TAP_MS && Math.hypot(lt.x - e.clientX, lt.y - e.clientY) < 30) {
        const p = toMap(e.clientX, e.clientY);
        const c = liveRef.current;
        flyTo(c.cx + (p.x - c.cx) * 0.5, c.cy + (p.y - c.cy) * 0.5, c.u / 2);
        lastTap.current = null;
      } else {
        lastTap.current = { t: now, x: e.clientX, y: e.clientY };
      }
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 80;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => update((c) => ({ ...c, cx: c.cx - step * c.u })),
      ArrowRight: () => update((c) => ({ ...c, cx: c.cx + step * c.u })),
      ArrowUp: () => update((c) => ({ ...c, cy: c.cy - step * c.u })),
      ArrowDown: () => update((c) => ({ ...c, cy: c.cy + step * c.u })),
      "+": () => zoomAt(1.4),
      "=": () => zoomAt(1.4),
      "-": () => zoomAt(1 / 1.4),
      "0": reset,
    };
    const fn = keys[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };

  /** 방금 드래그/핀치를 했는지 (마커 클릭 무시용) */
  const wasDrag = useCallback(() => moved.current > DRAG_THRESHOLD_PX, []);

  /** 실제로 그리는 크기 (화면 + 사방 여백) */
  const overscan = overscanFor(size.w);
  const renderSize = { w: size.w * (1 + 2 * overscan), h: size.h * (1 + 2 * overscan) };
  const viewBox = size.w
    ? `${cam.cx - (renderSize.w * cam.u) / 2} ${cam.cy - (renderSize.h * cam.u) / 2} ${renderSize.w * cam.u} ${renderSize.h * cam.u}`
    : `0 0 ${width} ${height}`;
  /** 그림판(여백 포함) 위치: 가운데가 화면 가운데와 같게 */
  const stageStyle: React.CSSProperties = size.w
    ? { left: -size.w * overscan, top: -size.h * overscan, width: renderSize.w, height: renderSize.h }
    : { inset: 0 };

  return {
    containerRef,
    stageRef,
    svgRef,
    cam,
    size,
    renderSize,
    stageStyle,
    viewBox,
    ready: size.w > 0,
    /** 전체 보기 대비 확대 배율 */
    zoom: containU(size) / cam.u,
    zoomIn: () => zoomAt(1.5),
    zoomOut: () => zoomAt(1 / 1.5),
    reset,
    flyTo,
    fitTo,
    wasDrag,
    repaint,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endPointer,
      onPointerCancel: endPointer,
      onKeyDown,
    },
  };
}
