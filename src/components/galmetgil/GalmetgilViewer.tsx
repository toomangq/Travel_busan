"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n/I18nProvider";
import { GALMETGIL_MAP as M } from "@/data/galmetgilMap";
import { GALMETGIL_SEGMENTS, segmentHotspots, type GalmetgilSegment } from "@/data/galmetgilCourses";
import GalmetgilCourseCard from "./GalmetgilCourseCard";

/** 화면 좌표 = 그림 좌표 × s + (x, y) */
type Cam = { s: number; x: number; y: number };
type Size = { w: number; h: number };

const MAX_SCALE = 2; // 원본 1픽셀 = 화면 2px 까지
const MIN_LEVEL = 8; // 이보다 작은 레벨은 미리보기(preview.webp)로 충분

const fitScale = (v: Size) => Math.min(v.w / M.width, v.h / M.height);

/** 처음 화면: 전체가 보이게. 세로로 긴 화면(휴대폰)은 가로로 긴 지도가 너무 작아지니 높이를 채우고 가운데부터 */
function startCam(v: Size): Cam {
  const s = v.h > v.w ? v.h / M.height : fitScale(v);
  return clampCam({ s, x: (v.w - M.width * s) / 2, y: (v.h - M.height * s) / 2 }, v);
}

/** 그림이 화면보다 작으면 가운데, 크면 가장자리가 화면 안쪽으로 들어오지 않게 */
function clampCam(c: Cam, v: Size): Cam {
  const s = Math.min(MAX_SCALE, Math.max(fitScale(v), c.s));
  const axis = (pos: number, img: number, view: number) => (img <= view ? (view - img) / 2 : Math.min(0, Math.max(view - img, pos)));
  return { s, x: axis(c.x, M.width * s, v.w), y: axis(c.y, M.height * s, v.h) };
}

/** 화면 점 (px, py) 를 고정한 채 배율을 k 배 — 배율을 먼저 한도 안으로 자르고 실제로 바뀐 만큼만 옮김(한도에서 더 확대해도 지도가 밀리지 않게) */
function zoomAt(c: Cam, k: number, px: number, py: number, v: Size): Cam {
  const s = Math.min(MAX_SCALE, Math.max(fitScale(v), c.s * k));
  const r = s / c.s;
  return { s, x: px - (px - c.x) * r, y: py - (py - c.y) * r };
}

/** 지금 화면에 보이는 타일 (딥줌: 레벨 L 의 크기 = 원본 / 2^(maxLevel-L) 올림) */
function visibleTiles(c: Cam, v: Size) {
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const level = Math.max(MIN_LEVEL, Math.min(M.maxLevel, M.maxLevel + Math.ceil(Math.log2(c.s * dpr))));
  const div = 2 ** (M.maxLevel - level);
  const lw = Math.ceil(M.width / div);
  const lh = Math.ceil(M.height / div);
  const fx = M.width / lw;
  const fy = M.height / lh;
  const T = M.tileSize;
  const ov = M.overlap;
  // 보이는 그림 범위 → 레벨 좌표
  const x0 = Math.max(0, -c.x / c.s / fx);
  const x1 = Math.min(lw, (v.w - c.x) / c.s / fx);
  const y0 = Math.max(0, -c.y / c.s / fy);
  const y1 = Math.min(lh, (v.h - c.y) / c.s / fy);
  const tiles: { key: string; src: string; left: number; top: number; width: number; height: number }[] = [];
  for (let col = Math.floor(x0 / T); col * T < x1; col++) {
    for (let row = Math.floor(y0 / T); row * T < y1; row++) {
      const tx0 = col * T - (col ? ov : 0);
      const ty0 = row * T - (row ? ov : 0);
      const tx1 = Math.min(lw, (col + 1) * T + ov);
      const ty1 = Math.min(lh, (row + 1) * T + ov);
      tiles.push({
        key: `${level}/${col}_${row}`,
        src: `${M.tileBase}/${level}/${col}_${row}.webp`,
        left: tx0 * fx,
        top: ty0 * fy,
        width: (tx1 - tx0) * fx,
        height: (ty1 - ty0) * fy,
      });
    }
  }
  return tiles;
}

/** 갈맷길 안내도(Galmetgil.pdf 1페이지) 전체 화면 보기 — 끌기·휠·두 손가락으로 확대, 보이는 타일만 받음 */
export default function GalmetgilViewer({ onClose }: { onClose: () => void }) {
  const { t, trailPlace } = useI18n();
  const boxRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<Size | null>(null);
  const [cam, setCam] = useState<Cam>({ s: 0.1, x: 0, y: 0 });
  const [signsOpen, setSignsOpen] = useState(false);
  /** 누른 구간 — 코스 카드(2페이지)가 열림 */
  const [seg, setSeg] = useState<GalmetgilSegment | null>(null);
  /** ResizeObserver 가 채움 (이벤트 처리기에서 최신 크기를 읽기 위함) */
  const viewRef = useRef<Size | null>(null);

  const update = useCallback((f: (c: Cam, v: Size) => Cam) => {
    const v = viewRef.current;
    if (v) setCam((c) => clampCam(f(c, v), v));
  }, []);

  // 창 크기: 처음엔 전체가 보이게 맞춤, 크기가 바뀌면 같은 중심 유지
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const v = { w: el.clientWidth, h: el.clientHeight };
      const prev = viewRef.current;
      viewRef.current = v;
      setView(v);
      // 갱신 함수는 개발 모드에서 두 번 불릴 수 있으니 안에서 바깥 값을 바꾸지 않음
      if (!prev) setCam(startCam(v));
      else setCam((c) => clampCam({ ...c, x: c.x + (v.w - prev.w) / 2, y: c.y + (v.h - prev.h) / 2 }, v));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Esc: 표식 안내 → 코스 카드 → 지도 창 순서로 하나씩 닫음 (캡처 단계라 뒤 패널·카드의 Esc 는 안 불림).
  // 포커스는 처음 열 때 한 번만 ✕ 로 — onClose 는 부모가 그릴 때마다 새 함수라 ref 로 읽음
  const onCloseRef = useRef(onClose);
  const signsRef = useRef(signsOpen);
  const segRef = useRef(seg);
  useEffect(() => {
    onCloseRef.current = onClose;
    signsRef.current = signsOpen;
    segRef.current = seg;
  });
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (signsRef.current) setSignsOpen(false);
      else if (segRef.current) setSeg(null);
      else onCloseRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // 휠 확대 — 창 전체(버튼 위 포함)에서 받아 브라우저 기본 스크롤·Ctrl+휠 페이지 확대를 막음 (passive 가 아니어야 함)
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const el = boxRef.current;
    if (!root || !el) return;
    const onWheel = (e: WheelEvent) => {
      // 표식 안내 창이 떠 있거나 코스 카드 위면 지도는 그대로, 그 창은 휠로 스크롤되게 둠(페이지 확대만 막음)
      if (signsRef.current || (e.target as Element).closest?.("[data-own-scroll]")) {
        if (e.ctrlKey) e.preventDefault();
        return;
      }
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      update((c, v) => zoomAt(c, Math.exp(-dy * 0.0015), e.clientX - r.left, e.clientY - r.top, v));
    };
    root.addEventListener("wheel", onWheel, { passive: false });
    return () => root.removeEventListener("wheel", onWheel);
  }, [update]);

  // 끌기·두 손가락 확대
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  /** 누른 뒤 움직인 거리 — 끌다가 구간 표식 위에서 손을 떼도 카드가 열리지 않게 */
  const press = useRef({ x: 0, y: 0, moved: false });
  const onPointerDown = (e: React.PointerEvent) => {
    // 캡처는 지도 상자에 — 타일·구간 버튼에 걸면 확대로 그 요소가 사라질 때 캡처가 풀려 손 뗀 것을 놓침
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) press.current = { x: e.clientX, y: e.clientY, moved: false };
    else press.current.moved = true;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const ps = pointers.current;
    const prev = ps.get(e.pointerId);
    if (!prev) return;
    const r = boxRef.current!.getBoundingClientRect();
    if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 6) press.current.moved = true;
    if (ps.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      update((c) => ({ ...c, x: c.x + dx, y: c.y + dy }));
    } else if (ps.size === 2) {
      const other = [...ps.entries()].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(prev.x - other.x, prev.y - other.y);
      const d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const m0 = { x: (prev.x + other.x) / 2 - r.left, y: (prev.y + other.y) / 2 - r.top };
      const m1 = { x: (e.clientX + other.x) / 2 - r.left, y: (e.clientY + other.y) / 2 - r.top };
      update((c, v) => {
        const z = zoomAt(c, d0 > 0 ? d1 / d0 : 1, m0.x, m0.y, v);
        return { ...z, x: z.x + m1.x - m0.x, y: z.y + m1.y - m0.y };
      });
    }
    ps.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    // 한 손가락으로 누르고 거의 안 움직였으면 탭: 그 자리의 구간 버튼을 엶 (상자가 캡처해서 click 은 버튼에 안 감)
    if (e.type === "pointerup" && pointers.current.size === 1 && !press.current.moved) {
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-seg]");
      const s = hit && GALMETGIL_SEGMENTS.find((g) => g.id === hit.dataset.seg);
      if (s) setSeg(s);
    }
    pointers.current.delete(e.pointerId);
  };

  const zoomCenter = (k: number) => {
    const v = viewRef.current;
    if (v) update((c, vv) => zoomAt(c, k, v.w / 2, v.h / 2, vv));
  };
  const fit = () => {
    const v = viewRef.current;
    if (v) setCam(clampCam({ s: fitScale(v), x: 0, y: 0 }, v));
  };

  const tiles = view ? visibleTiles(cam, view) : [];
  const zoomPct = view ? Math.round((cam.s / fitScale(view)) * 100) : 100;

  const btn =
    "grid h-11 w-11 place-items-center rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] text-lg font-extrabold text-[#4a3426] shadow-[2px_3px_0_#4a3426] active:translate-y-0.5";

  return createPortal(
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={t("trail.mapAria")} className="fixed inset-0 z-[60] flex flex-col bg-[#e9e8e8] text-[#3b2a1e]">
      <div
        ref={boxRef}
        className="relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          const r = boxRef.current!.getBoundingClientRect();
          update((c, v) => zoomAt(c, 2, e.clientX - r.left, e.clientY - r.top, v));
        }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: M.width, height: M.height, transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.s})`, visibility: view ? "visible" : "hidden" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 타일 뷰어: 원본 크기 그대로 겹쳐 그림 */}
          <img src={M.preview} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
          {tiles.map((t) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={t.key}
              src={t.src}
              alt=""
              draggable={false}
              decoding="async"
              className="absolute max-w-none"
              style={{ left: t.left, top: t.top, width: t.width, height: t.height }}
            />
          ))}
          {/* 'N-N구간' 표식·스탬프 표의 'N-N 코스' → 코스 카드. 테두리는 화면에서 3px 가 되게 배율로 나눔 */}
          {GALMETGIL_SEGMENTS.flatMap((s) =>
            segmentHotspots(s).map(([x, y, w, h], i) => {
              const on = seg?.id === s.id;
              const ring = `${3 / cam.s}px solid #2477c9`;
              return (
                <button
                  key={`${s.id}-${i}`}
                  type="button"
                  aria-label={t("trail.segmentAria", { id: s.id, from: trailPlace(s.from), to: trailPlace(s.to) })}
                  data-seg={s.id}
                  // 마우스·터치는 onPointerUp 이 처리. 여기는 키보드(Enter·Space, detail 0)·스크린리더용
                  onClick={(e) => e.detail === 0 && setSeg(s)}
                  className="absolute cursor-pointer hover:[outline:var(--ring)] focus-visible:[outline:var(--ring)]"
                  style={
                    {
                      left: x - 12,
                      top: y - 12,
                      width: w + 24,
                      height: h + 24,
                      borderRadius: (h + 24) / 2,
                      outline: on ? ring : undefined,
                      background: on ? "rgba(36,119,201,0.18)" : undefined,
                      "--ring": ring,
                    } as React.CSSProperties
                  }
                />
              );
            }),
          )}
        </div>
      </div>

      {/* 위: 제목 + 닫기 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
        <div className="pointer-events-auto min-w-0">
          <h2 className="inline-block rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] px-3 py-2 text-sm font-extrabold shadow-[2px_3px_0_#4a3426]">
            {t("trail.mapTitle")}
          </h2>
          {!seg && <p className="mt-1.5 w-fit rounded-full bg-white/85 px-2.5 py-0.5 text-xs text-[#3b2a1e]/80 shadow-sm">{t("trail.hint")} {t("trail.imageNote")}</p>}
        </div>
        <button ref={closeRef} type="button" aria-label={t("trail.closeMap")} onClick={onClose} className={`pointer-events-auto ${btn}`}>
          ✕
        </button>
      </div>

      {/* 오른쪽 아래: 확대·축소·맞춤·표식 안내 */}
      <div className="absolute right-3 bottom-8 flex flex-col items-end gap-2">
        <button type="button" onClick={() => setSignsOpen(true)} className="rounded-2xl border-[3px] border-[#4a3426] bg-[#2477c9] px-3 py-2 text-sm font-extrabold text-white shadow-[2px_3px_0_#4a3426] active:translate-y-0.5">
          {t("trail.signs")}
        </button>
        <button type="button" aria-label={t("common.zoomIn")} onClick={() => zoomCenter(1.6)} className={btn}>
          ＋
        </button>
        <button type="button" aria-label={t("common.zoomOut")} onClick={() => zoomCenter(1 / 1.6)} className={btn}>
          －
        </button>
        <button type="button" aria-label={t("common.fitAll")} title={t("common.fitAll")} onClick={fit} className={`${btn} text-xs`}>
          {zoomPct}%
        </button>
      </div>

      {seg && <GalmetgilCourseCard key={seg.course} seg={seg} onSelect={setSeg} onClose={() => setSeg(null)} />}

      <p className="pointer-events-none absolute bottom-1 left-2 rounded bg-white/80 px-1.5 text-[10px] text-[#3b2a1e]/80">
        {t("trail.source")}
      </p>

      {signsOpen && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/40 p-3" onClick={() => setSignsOpen(false)}>
          <div
            role="dialog"
            aria-label={t("trail.signsAria")}
            data-scrollbar
            data-own-scroll
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] w-[min(26rem,100%)] overflow-y-auto rounded-3xl border-[3px] border-[#4a3426] bg-[#00a08c] shadow-[4px_5px_0_#4a3426]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={M.signs.src} width={M.signs.width} height={M.signs.height} alt={t("trail.signsAlt")} className="block h-auto w-full" />
            <button type="button" aria-label={t("trail.closeSigns")} onClick={() => setSignsOpen(false)} className={`absolute top-2 right-2 ${btn}`}>
              ✕
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
