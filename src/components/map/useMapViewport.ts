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
 * 지도 확대/이동 훅
 * - 마우스: 휠 확대/축소(커서 기준), 드래그 이동, 더블클릭 확대
 * - 터치: 한 손가락 이동, 두 손가락 핀치 확대/축소, 두 번 탭 확대
 * - 키보드: 방향키 이동, +/- 확대/축소, 0 전체 보기
 */
export function useMapViewport({ width, height, minUnitsPerPx = 0.18 }: Options) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState<Camera>({ cx: width / 2, cy: height / 2, u: 1 });
  const camRef = useRef(cam);
  const sizeRef = useRef(size);
  const initialized = useRef(false);
  const anim = useRef<number | null>(null);

  useLayoutEffect(() => {
    camRef.current = cam;
    sizeRef.current = size;
  }, [cam, size]);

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

  const stopAnim = () => {
    if (anim.current !== null) cancelAnimationFrame(anim.current);
    anim.current = null;
  };

  const update = useCallback(
    (fn: (c: Camera) => Camera) => {
      stopAnim();
      setCam((c) => clamp(fn(c)));
    },
    [clamp],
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
        setCam(initialCamera(s));
      } else {
        setCam((c) => clamp(c, s));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [clamp, initialCamera]);

  /** 화면 좌표 → 지도 좌표 */
  const toMap = useCallback((clientX: number, clientY: number) => {
    const r = svgRef.current?.getBoundingClientRect();
    const c = camRef.current;
    if (!r) return { x: c.cx, y: c.cy };
    return { x: c.cx + (clientX - r.left - r.width / 2) * c.u, y: c.cy + (clientY - r.top - r.height / 2) * c.u };
  }, []);

  const zoomAt = useCallback(
    (factor: number, px?: number, py?: number) => {
      update((c) => {
        const x = px ?? c.cx;
        const y = py ?? c.cy;
        const u = c.u / factor;
        const k = u / c.u;
        return { cx: x - (x - c.cx) * k, cy: y - (y - c.cy) * k, u };
      });
    },
    [update],
  );

  /** 부드럽게 이동/확대 */
  const flyTo = useCallback(
    (x: number, y: number, targetU?: number) => {
      stopAnim();
      const from = camRef.current;
      const to = clamp({ cx: x, cy: y, u: targetU ?? Math.min(from.u, 0.45) });
      const t0 = performance.now();
      const dur = 450;
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - t, 3);
        // 확대 비율은 로그 공간에서 보간해야 자연스러움
        const u = Math.exp(Math.log(from.u) + (Math.log(to.u) - Math.log(from.u)) * e);
        setCam(clamp({ cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e, u }));
        anim.current = t < 1 ? requestAnimationFrame(step) : null;
      };
      anim.current = requestAnimationFrame(step);
    },
    [clamp],
  );

  const reset = useCallback(() => {
    const s = sizeRef.current;
    flyTo(width / 2, height / 2, containU(s));
  }, [flyTo, containU, width, height]);

  // 휠: passive가 아니어야 페이지 스크롤/브라우저 확대를 막을 수 있음
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = toMap(e.clientX, e.clientY);
      // 트랙패드 핀치(ctrlKey)는 delta가 작으므로 더 민감하게
      const k = e.ctrlKey ? 0.01 : 0.0018;
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(Math.exp(-delta * k), p.x, p.y);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [toMap, zoomAt]);

  // ---- 포인터(마우스/터치) 처리
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; mx: number; my: number } | null>(null);
  const moved = useRef(0);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stopAnim();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) moved.current = 0;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      moved.current = Infinity; // 두 손가락 제스처 뒤에는 클릭으로 처리하지 않음
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);

    if (pointers.current.size === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      moved.current += Math.abs(dx) + Math.abs(dy);
      if (moved.current > DRAG_THRESHOLD_PX) {
        // 드래그로 판단된 뒤에만 포인터를 잡음 (그래야 마커 클릭이 정상 동작)
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
        update((c) => ({ ...c, cx: c.cx - dx * c.u, cy: c.cy - dy * c.u }));
      }
    } else if (pointers.current.size === 2 && gesture.current) {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const g = gesture.current;
      const r = svgRef.current!.getBoundingClientRect();
      update((c) => {
        // 두 손가락 중심점이 같은 지도 위치를 유지하도록 이동 + 확대
        const px = c.cx + (g.mx - r.left - r.width / 2) * c.u;
        const py = c.cy + (g.my - r.top - r.height / 2) * c.u;
        const u = (c.u * g.dist) / dist;
        return { u, cx: px - (mx - r.left - r.width / 2) * u, cy: py - (my - r.top - r.height / 2) * u };
      });
      gesture.current = { dist, mx, my };
    }
  };

  const endPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const had = pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
    if (!had || e.type !== "pointerup" || pointers.current.size > 0) return;
    // 두 번 탭/더블클릭 확대 (마커 위가 아닐 때)
    if (moved.current <= DRAG_THRESHOLD_PX && !(e.target as Element).closest("[data-marker]")) {
      const now = performance.now();
      const lt = lastTap.current;
      if (lt && now - lt.t < DOUBLE_TAP_MS && Math.hypot(lt.x - e.clientX, lt.y - e.clientY) < 30) {
        const p = toMap(e.clientX, e.clientY);
        const c = camRef.current;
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

  const viewBox = size.w
    ? `${cam.cx - (size.w * cam.u) / 2} ${cam.cy - (size.h * cam.u) / 2} ${size.w * cam.u} ${size.h * cam.u}`
    : `0 0 ${width} ${height}`;

  return {
    containerRef,
    svgRef,
    cam,
    size,
    viewBox,
    ready: size.w > 0,
    /** 전체 보기 대비 확대 배율 */
    zoom: containU(size) / cam.u,
    zoomIn: () => zoomAt(1.5),
    zoomOut: () => zoomAt(1 / 1.5),
    reset,
    flyTo,
    wasDrag,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endPointer,
      onPointerCancel: endPointer,
      onKeyDown,
    },
  };
}
