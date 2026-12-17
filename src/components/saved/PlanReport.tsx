"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { LANG_NAMES } from "@/i18n/config";
import { useI18n } from "@/i18n/I18nProvider";
import { GREEN_PATH, LAND_PATH } from "@/data/busanMapPaths";
import { DISTRICTS } from "@/data/districts";
import { ROUTE_BY_ID } from "@/data/routes";
import { entryOf, exitOf, type DayPlan, type Stop } from "@/lib/itinerary";
import { CAR_WEEKEND_FACTOR, kakaoLegFn } from "@/lib/legTimes";
import { closureCount, planClosures, type DayClosures } from "@/lib/planClosures";
import { editedTrip, toStops } from "@/lib/planData";
import type { SavedPlan } from "@/lib/savedPlans";
import type { Place } from "@/types/place";
import { LegRow, WalkBox } from "../plan/PlanDay";
import { foodGroups, StaticFood, useFoodData, type Food } from "../map/NearbyFood";
import StopFlow from "./StopFlow";
import PlanLayer, { dayColor, type DayEnds } from "../plan/PlanLayer";
import A4Preview, { A4_BODY_W } from "./A4Preview";
import { useBackClose } from "./useBackClose";
import { useEscape } from "./useEscape";

// 카카오 값은 저장할 수 없어 보고서는 항상 추정 시간 (빈 조회표 = 추정)
const LEG = kakaoLegFn(new Map());
const WEEKEND_LEG = kakaoLegFn(new Map(), CAR_WEEKEND_FACTOR);

/** 전체 동선 지도 (움직이지 않는 그림). 방문지·숙소가 모두 들어오게 맞춤 */
function ReportMap({ days, ends, fixedWidth }: { days: DayPlan[]; ends: DayEnds[]; fixedWidth?: number }) {
  const { t, district } = useI18n();
  const [width] = useState(() => fixedWidth ?? Math.min(window.innerWidth - 40, 700));
  const pts = [
    ...days.flatMap((d) => d.stops.flatMap((s) => (s.walk ? s.walk.path.map(([x, y]) => ({ x, y })) : [s]))),
    ...ends.flatMap((e) => [e.start, e.end].filter((o) => o !== null)),
  ];
  if (!pts.length) return null;
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // 가장자리 여백은 화면 px 기준 (번호 원·숙소 이름표가 잘리지 않게)
  const w = Math.max((x1 - x0) / (1 - 90 / width), ((y1 - y0) * 1.6) / (1 - 90 / (width / 1.6)), 260);
  const h = w / 1.6;
  const u = w / width;
  return (
    <svg
      role="img"
      aria-label={t("report.mapAria")}
      viewBox={`${(x0 + x1 - w) / 2} ${(y0 + y1 - h) / 2} ${w} ${h}`}
      className="block aspect-[1.6] w-full rounded-2xl border-2 border-[#4a3426] bg-[#8fd5f2]"
    >
      <path d={LAND_PATH} fill="#fff1d6" fillRule="evenodd" stroke="#4a3426" strokeWidth={2 * u} strokeLinejoin="round" />
      <path d={GREEN_PATH} fill="#cdeab9" />
      {DISTRICTS.map((d) => (
        <text key={d.name} x={d.x} y={d.y} textAnchor="middle" fontSize={11 * u} fontWeight={700} fill="#4a3426" opacity={0.45}>
          {district(d.name)}
        </text>
      ))}
      <PlanLayer days={days} ends={ends} active={null} u={u} stopsOnly />
    </svg>
  );
}

function Photo({ src, name, credit }: { src: string; name: string; credit?: string }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure className="w-full shrink-0 sm:w-44">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={name} loading="lazy" onError={() => setFailed(true)} className="aspect-[4/3] w-full rounded-xl border-2 border-[#4a3426]/60 bg-[#f3e6cc] object-cover" />
      {credit && <figcaption className="mt-0.5 text-right text-[10px] leading-tight opacity-50">{t("common.photo", { credit })}</figcaption>}
    </figure>
  );
}

/** 방문지 하나: 사진 + 소개·주소 (걷기 루트는 루트 사진·설명과 지나는 명소 묶음) */
function StopCard({ s, n, d, place, closures, food }: { s: Stop; n: number; d: number; place?: Place; closures?: DayClosures; food: Food[] | null }) {
  const { t, lang, byId, categories, routeById, placeType, stop, duration, closure } = useI18n();
  const shown = stop(s);
  if (s.walk) {
    const route = routeById.get(s.walk.routeId);
    return (
      <>
        <WalkBox s={s} n={n} d={d} closures={closures} />
        {route && (
          <li className="flex flex-col gap-3 px-2 py-2 sm:flex-row">
            {route.image && <Photo src={route.image} name={route.title} credit={route.imageCredit} />}
            <p className="text-sm leading-relaxed break-keep">{route.description}</p>
          </li>
        )}
        <li className="px-2">
          <StaticFood groups={foodGroups(food, s)} className="mt-0" />
        </li>
      </>
    );
  }
  const a = byId.get(s.id);
  const image = a?.image ?? place?.image;
  const address = a?.address ?? place?.address;
  const kind = a ? categories[a.category].label : (place && placeType(place.type));
  const closed = closures?.stops[s.id];
  return (
    <li className="flex flex-col gap-3 rounded-2xl border-2 border-[#4a3426]/20 bg-white p-3 sm:flex-row">
      {image && <Photo src={image} name={shown.name} credit={a ? a.imageCredit : t("common.tourOrg")} />}
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white" style={{ backgroundColor: dayColor(d) }}>
            {n}
          </span>
          <h4 className="min-w-0 flex-1 font-extrabold break-keep">
            {shown.name}
            {kind && <span className="ml-1.5 text-xs font-semibold opacity-50">{kind}</span>}
            {!a && place?.lang && place.lang !== lang && (
              <span lang={place.lang} title={LANG_NAMES[place.lang]} className="ml-1.5 rounded-full border border-[#4a3426]/30 px-1.5 text-[10px] font-bold opacity-60">
                🌐 {LANG_NAMES[place.lang]}
              </span>
            )}
          </h4>
          <span className="shrink-0 text-xs font-bold">{duration(s.stay)}</span>
        </div>
        {closed && <p className={`mt-1 text-xs font-bold ${closed.level === "closed" ? "text-[#d64545]" : "text-[#b8620a]"}`}>{closure(closed)}</p>}
        {a?.description && <p className="mt-1.5 text-sm leading-relaxed break-keep">{a.description}</p>}
        {shown.note && <p className="mt-1 text-xs opacity-60">{shown.note}</p>}
        {address && <p className="mt-1.5 text-xs break-keep opacity-70">📍 {address}</p>}
        {a?.phone && <p className="mt-0.5 text-xs opacity-70">📞 {a.phone}</p>}
        <StaticFood groups={foodGroups(food, s)} />
      </div>
    </li>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-t-2 border-[#4a3426]/15 py-2">
      <dt className="text-[11px] font-bold opacity-50">{label}</dt>
      <dd className="text-sm font-extrabold break-keep">{value}</dd>
    </div>
  );
}

/** 저장한 일정 보고서 (읽기 전용, 전체 화면). 고치려면 '다시 일정 수정하기' */
export default function PlanReport({ saved, onEdit, onClose }: { saved: SavedPlan; onEdit: () => void; onClose: () => void }) {
  const { t, date, period: periodOf, pace, mode, district, stop, origin, duration, holiday } = useI18n();
  const [a4, setA4] = useState(false);
  const food = useFoodData();
  useEscape(onClose, !a4);
  useBackClose(onClose);
  const { plan, items, routes } = saved;
  const { days, ends, closures, missing } = useMemo(() => {
    const walks = routes.checked.flatMap((id) => ROUTE_BY_ID.get(id) ?? []).filter((r) => r.group === "walking");
    const { stops } = toStops(items, plan.intensity, walks);
    const trip = editedTrip(plan, stops, LEG, WEEKEND_LEG);
    const known = new Set(stops.map((s) => s.id));
    return { ...trip, closures: planClosures(trip.days, plan.startDate), missing: plan.days.flat().filter((id) => !known.has(id)).length };
  }, [plan, items, routes]);
  const places = useMemo(() => new Map(items.flatMap((i) => (i.place ? [[i.id, i.place] as const] : []))), [items]);

  const n = days.length;
  const sum = (f: (d: DayPlan) => number) => days.reduce((acc, d) => acc + f(d), 0);
  // 밤마다 묵는 숙소 (당일이면 출발·도착 위치)
  const nights = [...new Set((n > 1 ? plan.anchors.slice(1, n) : plan.anchors).filter(Boolean))];
  const closedTotal = (closures ?? []).reduce((acc, c) => acc + closureCount(c), 0);

  const facts: [string, string][] = [
    [t("report.period"), periodOf(n)],
    [t("report.dates"), plan.startDate ? t("time.year", { year: plan.startDate.slice(0, 4), date: `${date(plan.startDate, 0)}${n > 1 ? ` ~ ${date(plan.startDate, n - 1)}` : ""}` }) : t("report.undecided")],
    [t("plan.pace"), pace(plan.intensity)],
    [t("report.mode"), mode(plan.mode)],
    [n > 1 ? t("plan.stay") : t("report.ends"), nights.length ? nights.map(district).join(", ") : t("report.undecided")],
    [t("report.visits"), t("common.places", { n: sum((d) => d.stops.length) })],
  ];

  const editButton = (
    <button type="button" onClick={onEdit} className="shrink-0 rounded-full border-2 border-[#4a3426] bg-[#ffd166] px-3 py-1.5 text-xs font-extrabold shadow-[2px_2px_0_#4a3426] active:translate-y-px">
      {t("report.edit")}
    </button>
  );

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t("report.aria", { name: saved.name })} className="fixed inset-0 z-[60] flex flex-col bg-[#e9dcc0] text-[#3b2a1e]">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-[#4a3426] bg-[#fff3d6] px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button type="button" autoFocus onClick={onClose} className="rounded-full px-2 py-1.5 text-sm font-extrabold">
          ← {t("common.close")}
        </button>
        {editButton}
      </div>

      <div data-scrollbar className="min-h-0 flex-1 overflow-y-auto sm:px-4 sm:py-6">
        <article className="mx-auto max-w-3xl bg-[#fffdf8] px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-lg sm:px-8 sm:py-10 sm:shadow-lg">
          <header>
            <p className="text-xs font-extrabold tracking-wider text-[#2477c9]">{t("report.heading")}</p>
            <h2 className="mt-1 text-2xl font-extrabold break-words sm:text-3xl">{saved.name}</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 sm:grid-cols-3">
              {facts.map(([label, value]) => (
                <Fact key={label} label={label} value={value} />
              ))}
            </dl>
            <div className="mt-3">
              <ReportMap days={days} ends={ends} />
            </div>
            <button type="button" onClick={() => setA4(true)} className="mt-3 w-full rounded-2xl border-2 border-[#4a3426] bg-white py-2.5 text-sm font-extrabold shadow-[2px_2px_0_#4a3426] active:translate-y-px">
              {t("report.a4")}
            </button>
            {missing > 0 && (
              <p className="mt-3 rounded-xl bg-[#fff3e2] px-3 py-2 text-xs font-bold text-[#b8620a]">{t("report.missing", { n: missing })}</p>
            )}
            {closedTotal > 0 && (
              <p className="mt-3 rounded-xl bg-[#fde8e8] px-3 py-2 text-xs font-bold text-[#d64545]">{t("report.closures", { n: closedTotal })}</p>
            )}
          </header>

          <section className="mt-8">
            <h3 className="border-b-2 border-[#4a3426] pb-1 text-lg font-extrabold">{t("report.overview")}</h3>
            <ol>
              {days.map((day, d) => (
                <li key={d} className="flex gap-3 border-b border-[#4a3426]/15 py-2.5 text-sm">
                  <span className="w-16 shrink-0 font-extrabold" style={{ color: dayColor(d) }}>
                    {t("plan.day", { n: d + 1 })}
                    {plan.startDate && <span className="block text-xs font-bold">{date(plan.startDate, d)}</span>}
                  </span>
                  {day.stops.length ? <StopFlow stops={day.stops} d={d} name={(s) => stop(s).name} /> : <span>{t("report.noVisits")}</span>}
                </li>
              ))}
            </ol>
          </section>

          {days.map((day, d) => {
            const { start, end } = ends[d];
            const c = closures?.[d];
            const last = day.stops.length ? exitOf(day.stops[day.stops.length - 1]) : start;
            return (
              <section key={d} className="mt-9">
                <h3 className="border-b-2 pb-1 text-lg font-extrabold" style={{ color: dayColor(d), borderColor: dayColor(d) }}>
                  {t("plan.day", { n: d + 1 })}
                  {plan.startDate && <span className="ml-2 text-sm">{date(plan.startDate, d)}</span>}
                  {c?.holiday && <span className="ml-2 text-sm text-[#d64545]">🎌 {holiday(c.holiday)}</span>}
                </h3>
                <p className="mt-1.5 text-xs font-bold opacity-60">
                  {t("plan.daySummaryAbout", { stay: duration(day.stayMinutes), travel: duration(day.travelMinutes), meal: duration(day.mealMinutes) })}
                </p>
                <ol className="mt-3">
                  {start && <li className="py-1 text-sm font-bold">{t("plan.depart", { name: origin(start)!.name })}</li>}
                  {day.stops.map((s, i) => {
                    const leg = day.legs[i];
                    const from = i ? exitOf(day.stops[i - 1]) : start;
                    return (
                      <div key={s.id} className="contents">
                        {leg && from && <LegRow leg={leg} from={from} to={entryOf(s)} mode={plan.mode} />}
                        <StopCard s={s} n={i + 1} d={d} place={places.get(s.id)} closures={c} food={food} />
                      </div>
                    );
                  })}
                  {day.stops.length === 0 && <li className="py-2 text-sm opacity-60">{t("plan.emptyDay")}</li>}
                  {day.back && end && last && <LegRow leg={day.back} from={last} to={end} mode={plan.mode} />}
                  {end && <li className="py-1 text-sm font-bold">{t("plan.arrive", { name: origin(end)!.name })}</li>}
                </ol>
              </section>
            );
          })}

          <footer className="mt-10 border-t-2 border-[#4a3426]/20 pt-4">
            <p className="text-xs leading-relaxed break-keep opacity-60">
              {t("report.footer")}
            </p>
            <div className="mt-4 flex justify-center">{editButton}</div>
          </footer>
        </article>
      </div>
      {a4 && (
        <A4Preview
          name={saved.name}
          facts={facts}
          map={<ReportMap days={days} ends={ends} fixedWidth={A4_BODY_W} />}
          days={days}
          ends={ends}
          closures={closures}
          food={food}
          places={places}
          startDate={plan.startDate}
          mode={plan.mode}
          onClose={() => setA4(false)}
        />
      )}
    </div>,
    document.body,
  );
}
