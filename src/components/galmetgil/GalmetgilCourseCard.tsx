"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { GALMETGIL_MAP as M } from "@/data/galmetgilMap";
import { COURSE_BOX, COURSE_GRID, GALMETGIL_COURSES, GALMETGIL_SEGMENTS, segmentBox, type GalmetgilSegment } from "@/data/galmetgilCourses";

type Props = {
  seg: GalmetgilSegment;
  onSelect: (seg: GalmetgilSegment) => void;
  onClose: () => void;
};

/**
 * 갈맷길 지도에서 'N-N구간' 표식을 누르면 뜨는 코스 카드 — Galmetgil.pdf 2페이지의 그 코스 그림을 그대로 보여 주고
 * 고른 구간의 'N-N COURSE' 칸을 파란 상자로 표시. 기본은 코스 전체가 카드 너비에 맞게(사용자 결정), '구간 크게 보기'는 그 칸이 카드 너비로(글자가 읽히게).
 * 확대·축소: ＋/－, 두 손가락, 터치패드 핀치(Ctrl+휠). 1(전체) ~ 칸 수 × 2
 */
export default function GalmetgilCourseCard({ seg, onSelect, onClose }: Props) {
  const { t, trailPlace } = useI18n();
  const course = GALMETGIL_COURSES.find((c) => c.course === seg.course)!;
  const cols = Math.max(...course.parts.map((p) => p.cols.length));
  const W = cols * COURSE_GRID.col * COURSE_GRID.scale;
  const H = course.parts.length * COURSE_GRID.row * COURSE_GRID.scale;
  const [bx, by, bw, bh] = segmentBox(seg);
  const segs = GALMETGIL_SEGMENTS.filter((s) => s.course === seg.course);
  /** 확대 배율: 1 = 코스 전체가 카드 너비, cols = 구간 한 칸이 카드 너비, 최대 cols × 2 */
  const [z, setZ] = useState(1);
  const zRef = useRef(1);
  const maxZ = cols * 2;
  /** 구간으로 다시 스크롤할 때마다 +1 (구간 바꾸기·'구간 크게 보기') */
  const [focusTick, setFocusTick] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** 배율을 바꾼 뒤 맞출 스크롤 위치 (확대 중심점 고정) */
  const pending = useRef<{ left: number; top: number } | null>(null);

  // 고른 구간이 있는 줄의 맨 위로, 가로는 그 칸으로 스크롤(전체 보기면 브라우저가 0 으로 자름). 6코스 6-3·6-4 는 아랫줄
  useLayoutEffect(() => {
    const sc = scrollRef.current;
    if (!sc) return;
    const k = sc.scrollWidth / W;
    const colLeft = bx - COURSE_BOX.x * COURSE_GRID.scale;
    const rowTop = by - COURSE_BOX.y * COURSE_GRID.scale;
    sc.scrollTo({ left: colLeft * k, top: rowTop * k });
  }, [seg.id, focusTick, W, bx, by]);

  // 배율이 바뀌면 중심점이 그대로 있게 스크롤을 옮김 (그림 높이는 너비를 따라 같은 비율로 커짐)
  useLayoutEffect(() => {
    zRef.current = z;
    const sc = scrollRef.current;
    if (sc && pending.current) sc.scrollTo(pending.current);
    pending.current = null;
  }, [z]);

  /** 배율을 nz 로, 카드 안 (fx, fy) 점(없으면 가운데)을 고정 */
  const zoomRef = useRef<(nz: number, fx?: number, fy?: number) => void>(() => {});
  useEffect(() => {
    zoomRef.current = (nz, fx, fy) => {
      const sc = scrollRef.current;
      if (!sc) return;
      const next = Math.min(maxZ, Math.max(1, nz));
      const r = next / zRef.current;
      if (Math.abs(r - 1) < 1e-3) return;
      const x = fx ?? sc.clientWidth / 2;
      const y = fy ?? sc.clientHeight / 2;
      pending.current = { left: (sc.scrollLeft + x) * r - x, top: (sc.scrollTop + y) * r - y };
      zRef.current = next;
      setZ(next);
    };
  });
  const zoom = (k: number) => zoomRef.current(zRef.current * k);

  // 마우스로 끌어서 옮기기 (터치·펜은 브라우저 기본 스크롤)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    e.preventDefault(); // 글자·그림 선택 막기
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    e.currentTarget.scrollLeft -= e.clientX - d.x;
    e.currentTarget.scrollTop -= e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  // 두 손가락(터치)·터치패드 핀치(Ctrl+휠)로 확대. 한 손가락·보통 휠은 그대로 스크롤
  useEffect(() => {
    const sc = scrollRef.current;
    if (!sc) return;
    let pinch: { d: number; z: number } | null = null;
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const mid = (e: TouchEvent) => {
      const r = sc.getBoundingClientRect();
      return [(e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top] as const;
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) pinch = { d: dist(e), z: zRef.current };
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !pinch) return;
      e.preventDefault();
      const [x, y] = mid(e);
      zoomRef.current((pinch.z * dist(e)) / pinch.d, x, y);
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = sc.getBoundingClientRect();
      zoomRef.current(zRef.current * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
    };
    sc.addEventListener("touchstart", onStart, { passive: true });
    sc.addEventListener("touchmove", onMove, { passive: false });
    sc.addEventListener("touchend", onEnd);
    sc.addEventListener("touchcancel", onEnd);
    sc.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      sc.removeEventListener("touchstart", onStart);
      sc.removeEventListener("touchmove", onMove);
      sc.removeEventListener("touchend", onEnd);
      sc.removeEventListener("touchcancel", onEnd);
      sc.removeEventListener("wheel", onWheel);
    };
  }, []);

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const zoomBtn =
    "grid h-6 w-6 place-items-center rounded-full border border-[#4a3426]/20 bg-white/70 text-sm leading-none font-bold text-[#3b2a1e]/80 hover:bg-[#4a3426]/5 disabled:opacity-35";

  return (
    <section
      aria-label={t("trail.courseAria", { n: seg.course })}
      data-own-scroll
      className="map-pop absolute z-10 flex flex-col overflow-hidden rounded-3xl border-[3px] border-[#4a3426] bg-[#fffaf0] text-[#3b2a1e] shadow-[4px_5px_0_#4a3426] max-sm:inset-x-2 max-sm:bottom-2 max-sm:max-h-[62dvh] sm:top-[4.75rem] sm:max-h-[calc(100%-6.75rem)] sm:left-3 sm:w-[min(28rem,calc(100%-5.5rem))]"
    >
      <header className="flex items-start gap-2 border-b-2 border-dashed border-[#4a3426]/15 px-3 pt-2.5 pb-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-extrabold">
            {t("trail.course", { n: seg.course })} · <span className="text-[#2477c9]">{t("trail.segment", { id: seg.id })}</span>
          </h3>
          <p className="truncate text-xs opacity-70">
            {trailPlace(seg.from)} → {trailPlace(seg.to)}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {segs.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === seg.id}
                onClick={() => {
                  onSelect(s);
                  setFocusTick((n) => n + 1);
                }}
                className={`rounded-full border-2 px-2 py-0.5 text-xs font-bold ${
                  s.id === seg.id ? "border-[#2477c9] bg-[#2477c9] text-white" : "border-[#4a3426]/20 bg-white/70 text-[#3b2a1e]/80 hover:bg-[#4a3426]/5"
                }`}
              >
                {s.id}
              </button>
            ))}
            <span className="ml-auto flex items-center gap-1">
              <button type="button" aria-label={t("trail.courseZoomOut")} disabled={z <= 1} onClick={() => zoom(1 / 1.5)} className={zoomBtn}>
                －
              </button>
              <button type="button" aria-label={t("trail.courseZoomIn")} disabled={z >= maxZ} onClick={() => zoom(1.5)} className={zoomBtn}>
                ＋
              </button>
              <button
                type="button"
                onClick={() => {
                  // 크게 보기: 구간 한 칸이 카드 너비가 되게 하고 그 칸으로
                  if (z > 1) zoomRef.current(1);
                  else {
                    zRef.current = cols;
                    setZ(cols);
                    setFocusTick((n) => n + 1);
                  }
                }}
                className="rounded-full border border-[#4a3426]/15 bg-[#4a3426]/5 px-2 py-0.5 text-xs font-semibold text-[#3b2a1e]/70 hover:bg-[#4a3426]/10"
              >
                {z > 1 ? t("trail.courseAll") : t("trail.segmentLarge")}
              </button>
            </span>
          </div>
        </div>
        <button
          type="button"
          aria-label={t("trail.closeCourse")}
          onClick={onClose}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2 border-[#4a3426] bg-white text-base font-extrabold text-[#4a3426]"
        >
          ✕
        </button>
      </header>

      <div
        ref={scrollRef}
        data-scrollbar
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="cursor-grab select-none active:cursor-grabbing min-h-0 flex-1 overflow-auto overscroll-contain">
        <div className="relative" style={{ width: `${z * 100}%` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 정적 그림 한 장, 크기를 % 로 바꿔 가며 보여 줌 */}
          <img
            src={`${M.courseBase}/${seg.course}.webp`}
            width={Math.round(W)}
            height={Math.round(H)}
            alt={`${t("trail.courseAria", { n: seg.course })} (${segs.map((s) => `${t("trail.segment", { id: s.id })} ${trailPlace(s.from)}→${trailPlace(s.to)}`).join(", ")})`}
            className="block h-auto w-full"
            draggable={false}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute rounded-[4%] border-[3px] border-[#2477c9] bg-[#2477c9]/5 shadow-[0_0_0_4px_rgba(36,119,201,0.25)]"
            style={{ left: pct(bx, W), top: pct(by, H), width: pct(bw, W), height: pct(bh, H) }}
          />
        </div>
      </div>
    </section>
  );
}
