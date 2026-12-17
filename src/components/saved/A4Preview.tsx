"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n/I18nProvider";
import type { Localizer } from "@/i18n/localizer";
import type { DayPlan, Leg, Stop, TravelMode } from "@/lib/itinerary";
import type { DayClosures } from "@/lib/planClosures";
import type { Place } from "@/types/place";
import { dayColor, type DayEnds } from "../plan/PlanLayer";
import StopFlow from "./StopFlow";
import { useBackClose } from "./useBackClose";
import { useEscape } from "./useEscape";
import { foodGroups, StaticFood, type Food } from "../map/NearbyFood";

// A4 (210×297mm) 를 96dpi 로. 미리보기와 PDF 가 같은 요소를 씀
const PAGE_W = 794;
const PAGE_H = 1123;
const PAD_X = 52;
const PAD_TOP = 48;
const FOOT_H = 52;
const BODY_H = PAGE_H - PAD_TOP - FOOT_H;
export const A4_BODY_W = PAGE_W - PAD_X * 2;


/** 페이지를 나누는 단위. keep 이면 다음 조각과 같은 페이지에 둠 (Day 제목·이동 줄이 혼자 남지 않게) */
type Block = { key: string; node: ReactNode; keep?: boolean };

function paginate(heights: number[], blocks: Block[]): number[][] {
  const pages: number[][] = [[]];
  let used = 0;
  for (let i = 0; i < blocks.length; ) {
    let j = i;
    while (blocks[j].keep && j + 1 < blocks.length) j++;
    let h = 0;
    for (let k = i; k <= j; k++) h += heights[k];
    if (used + h > BODY_H && used > 0) {
      pages.push([]);
      used = 0;
    }
    for (let k = i; k <= j; k++) pages[pages.length - 1].push(k);
    used += h;
    i = j + 1;
  }
  return pages;
}

function Thumb({ src }: { src?: string }) {
  // 외부 사이트 사진은 브라우저가 PDF 에 담는 걸 막을 수 있어 앱에 있는 사진만 씀
  if (!src?.startsWith("/")) return null;
  return <div className="h-[84px] w-[112px] shrink-0 rounded-lg bg-[#f3e6cc] bg-cover bg-center" style={{ backgroundImage: `url("${src}")` }} />;
}

function legBlock(key: string, leg: Leg, mode: TravelMode, { t, mode: modeName, duration }: Localizer): Block {
  return {
    key,
    keep: true,
    node: (
      <p className="py-1 pl-10 text-[11px] text-[#3b2a1e]/55">
        ↓ {t("plan.legShort", { mode: modeName(leg.walk ? "walk" : mode), time: duration(leg.minutes) })}
      </p>
    ),
  };
}

function stopBlock(raw: Stop, n: number, d: number, i18n: Localizer, food: Food[] | null, place?: Place, closures?: DayClosures): Block {
  const { t, byId, categories, routeById, placeType, duration, closure } = i18n;
  const s = i18n.stop(raw);
  const w = s.walk;
  const route = w && routeById.get(w.routeId);
  const a = w ? undefined : byId.get(s.id);
  const address = a?.address ?? place?.address;
  const kind = w ? t("route.walkKind") : a ? categories[a.category].label : (place && placeType(place.type));
  const names = w ? [w.start.name, ...w.members.map((m) => m.name), w.end.name] : [];
  if (w?.reversed) names.reverse();
  const closed = (w ? w.members.map((m) => m.id) : [s.id]).flatMap((id) => {
    const c = closures?.stops[id];
    return c ? [{ id, c, name: w?.members.find((m) => m.id === id)?.name }] : [];
  });
  const description = w ? route?.description : a?.description;
  return {
    key: `d${d}-s-${s.id}`,
    node: (
      <div className="flex gap-3 rounded-xl border border-[#4a3426]/20 p-3">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white" style={{ backgroundColor: dayColor(d) }}>
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] leading-6 font-extrabold break-keep">
            {w ? w.title : s.name}
            {kind && <span className="ml-1.5 text-[11px] font-semibold text-[#3b2a1e]/50">{kind}</span>}
            <span className="ml-1.5 text-[11px] font-bold text-[#3b2a1e]/70">· {duration(s.stay)}</span>
          </p>
          {closed.map(({ id, c, name }) => (
            <p key={id} className={`text-[11px] font-bold ${c.level === "closed" ? "text-[#d64545]" : "text-[#b8620a]"}`}>
              {name && `${name}: `}
              {closure(c)}
            </p>
          ))}
          {w && <p className="mt-1 text-[11px] font-bold break-keep text-[#1f6fae]">{names.join(" → ")}</p>}
          {description && <p className="mt-1 text-[11.5px] leading-[1.6] break-keep">{description}</p>}
          {s.note && <p className="mt-1 text-[10.5px] text-[#3b2a1e]/60">{s.note}</p>}
          {(address || a?.phone) && (
            <p className="mt-1 text-[10.5px] break-keep text-[#3b2a1e]/60">{[address, a?.phone].filter(Boolean).join("  ·  ")}</p>
          )}
          <StaticFood groups={foodGroups(food, s)} />
        </div>
        <Thumb src={w ? route?.image : (a?.image ?? place?.image)} />
      </div>
    ),
  };
}

type Props = {
  name: string;
  facts: [string, string][];
  map: ReactNode;
  days: DayPlan[];
  ends: DayEnds[];
  closures: DayClosures[] | null;
  food: Food[] | null;
  places: Map<string, Place>;
  startDate?: string;
  mode: TravelMode;
  onClose: () => void;
};

function buildBlocks({ name, facts, map, days, ends, closures, food, places, startDate, mode }: Props, i18n: Localizer): Block[] {
  const { t, date, stop, origin, duration, holiday } = i18n;
  const blocks: Block[] = [
    {
      key: "head",
      node: (
        <header>
          <p className="text-[11px] font-extrabold tracking-wider text-[#2477c9]">{t("report.heading")}</p>
          <h1 className="mt-1 text-[26px] leading-tight font-extrabold break-words">{name}</h1>
          <dl className="mt-4 grid grid-cols-3 gap-x-4 border-t-2 border-[#4a3426]">
            {facts.map(([label, value]) => (
              <div key={label} className="border-b border-[#4a3426]/15 py-2">
                <dt className="text-[10px] font-bold text-[#3b2a1e]/50">{label}</dt>
                <dd className="text-[12px] font-extrabold break-keep">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4">{map}</div>
          <h2 className="mt-6 border-b-2 border-[#4a3426] pb-1.5 text-[15px] font-extrabold">{t("report.overview")}</h2>
        </header>
      ),
    },
    ...days.map((day, d) => ({
      key: `sum-${d}`,
      node: (
        <div className="flex gap-3 border-b border-[#4a3426]/15 py-2 text-[12px]">
          <span className="w-24 shrink-0 font-extrabold" style={{ color: dayColor(d) }}>
            {t("plan.day", { n: d + 1 })} {startDate && date(startDate, d)}
          </span>
          {day.stops.length ? <StopFlow stops={day.stops} d={d} name={(s) => stop(s).name} /> : <span>{t("report.noVisits")}</span>}
        </div>
      ),
    })),
  ];
  days.forEach((day, d) => {
    const { start, end } = ends[d];
    const c = closures?.[d];
    blocks.push({
      key: `d${d}`,
      keep: true,
      node: (
        <div className="pt-7 pb-1">
          <h3 className="flex items-baseline justify-between gap-3 border-b-2 pb-1.5" style={{ borderColor: dayColor(d) }}>
            <span className="text-[16px] font-extrabold" style={{ color: dayColor(d) }}>
              {t("plan.day", { n: d + 1 })}
              {startDate && <span className="ml-2 text-[12px]">{date(startDate, d)}</span>}
              {c?.holiday && <span className="ml-2 text-[12px] text-[#d64545]">{holiday(c.holiday)}</span>}
            </span>
            <span className="text-[10.5px] font-bold text-[#3b2a1e]/60">
              {t("plan.daySummaryAbout", { stay: duration(day.stayMinutes), travel: duration(day.travelMinutes), meal: duration(day.mealMinutes) })}
            </span>
          </h3>
        </div>
      ),
    });
    if (start) blocks.push({ key: `d${d}-start`, keep: true, node: <p className="py-1.5 text-[11.5px] font-bold">{t("plan.depart", { name: origin(start)!.name })}</p> });
    day.stops.forEach((s, i) => {
      const leg = day.legs[i];
      if (leg && (i || start)) blocks.push(legBlock(`d${d}-l${i}`, leg, mode, i18n));
      else if (i) blocks.push({ key: `d${d}-gap${i}`, keep: true, node: <div className="h-2" /> });
      blocks.push(stopBlock(s, i + 1, d, i18n, food, places.get(s.id), c));
    });
    if (!day.stops.length) blocks.push({ key: `d${d}-empty`, node: <p className="py-2 text-[11.5px] text-[#3b2a1e]/60">{t("plan.emptyDay")}</p> });
    if (end) {
      // 도착 줄이 혼자 다음 장으로 넘어가지 않게 마지막 방문지와 묶음
      blocks[blocks.length - 1].keep = true;
      if (day.back && day.stops.length) blocks.push(legBlock(`d${d}-back`, day.back, mode, i18n));
      blocks.push({ key: `d${d}-end`, node: <p className="py-1.5 text-[11.5px] font-bold">{t("plan.arrive", { name: origin(end)!.name })}</p> });
    }
  });
  blocks.push({
    key: "note",
    node: (
      <p className="pt-7 text-[10px] leading-relaxed break-keep text-[#3b2a1e]/55">
        {t("report.footerA4")}
      </p>
    ),
  });
  return blocks;
}

async function savePdf(root: HTMLElement, name: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const pages = root.querySelectorAll<HTMLElement>("[data-a4-page]");
  for (let i = 0; i < pages.length; i++) {
    const canvas = await html2canvas(pages[i], {
      scale: 2,
      backgroundColor: "#ffffff",
      // 화면에 맞춰 줄여 놓은 배율을 풀고 원래 크기로 찍음
      onclone: (doc) => doc.querySelectorAll<HTMLElement>("[data-a4-scale]").forEach((el) => (el.style.zoom = "1")),
    });
    if (i) pdf.addPage();
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
    canvas.width = canvas.height = 0; // 휴대폰 메모리: 다음 장 전에 비움
  }
  pdf.save(`${name.replace(/[\\/:*?"<>|]/g, "_")}.pdf`);
}

/** 보고서를 A4 장 단위로 미리 보고 PDF 로 저장 (링크 없는 인쇄용 모양) */
export default function A4Preview(props: Props) {
  const i18n = useI18n();
  const { t } = i18n;
  const { name, onClose } = props;
  useEscape(onClose);
  useBackClose(onClose);
  const blocks = buildBlocks(props, i18n);
  const measure = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<number[][] | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [zoom, setZoom] = useState(() => Math.min(1, (window.innerWidth - 24) / PAGE_W));
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");

  useEffect(() => {
    void document.fonts.ready.then(() => setFontsReady(true));
    const fit = () => setZoom(Math.min(1, (window.innerWidth - 24) / PAGE_W));
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useLayoutEffect(() => {
    const els = measure.current?.children;
    if (!els) return;
    setPages(paginate(Array.from(els, (el) => el.getBoundingClientRect().height), buildBlocks(props, i18n)));
  }, [props.days, props.food, fontsReady]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!root.current || state === "saving") return;
    setState("saving");
    try {
      await savePdf(root.current, name);
      setState("idle");
    } catch (e) {
      console.error(e);
      setState("failed");
    }
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t("report.a4Aria")} className="fixed inset-0 z-[65] flex flex-col bg-[#8d8478] text-[#3b2a1e]">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-[#4a3426] bg-[#fff3d6] px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button type="button" autoFocus onClick={onClose} className="rounded-full px-2 py-1.5 text-sm font-extrabold">
          {t("report.back")}
        </button>
        <button type="button" onClick={save} disabled={!pages || state === "saving"} className="shrink-0 rounded-full border-2 border-[#4a3426] bg-[#2477c9] px-3 py-1.5 text-xs font-extrabold text-white shadow-[2px_2px_0_#4a3426] active:translate-y-px disabled:opacity-50">
          {state === "saving" ? t("report.pdfSaving") : t("report.pdfSave")}
        </button>
      </div>
      {state === "failed" && (
        <p role="alert" className="bg-[#fde8e8] px-3 py-2 text-center text-xs font-bold text-[#d64545]">{t("report.pdfFailed")}</p>
      )}
      <div data-scrollbar className="min-h-0 flex-1 overflow-auto px-3 py-4">
        {/* 높이 재는 용도 (보이지 않음) */}
        <div aria-hidden="true" className="invisible h-0 overflow-hidden">
          <div ref={measure} style={{ width: A4_BODY_W }}>
            {blocks.map((b) => (
              <div key={b.key} className="flow-root">
                {b.node}
              </div>
            ))}
          </div>
        </div>
        <div ref={root} data-a4-scale className="mx-auto w-fit space-y-4" style={{ zoom }}>
          {pages?.map((ids, p) => (
            <div key={p} data-a4-page className="relative overflow-hidden bg-white shadow-lg" style={{ width: PAGE_W, height: PAGE_H, padding: `${PAD_TOP}px ${PAD_X}px 0` }}>
              {ids.map((i) => blocks[i] && (
                <div key={blocks[i].key} className="flow-root">
                  {blocks[i].node}
                </div>
              ))}
              <div className="absolute inset-x-0 bottom-0 flex justify-between pb-5 text-[9.5px] text-[#3b2a1e]/45" style={{ paddingInline: PAD_X }}>
                <span>{name}</span>
                <span>
                  {p + 1} / {pages.length}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
