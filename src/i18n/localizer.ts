import { ATTRACTIONS } from "@/data/attractions";
import { CATEGORIES } from "@/data/categories";
import { ROUTES, type Route, type RouteGroup, ROUTE_GROUPS } from "@/data/routes";
import type { Closure } from "@/lib/closures";
import type { DayPlan, Intensity, Stop, TravelMode } from "@/lib/itinerary";
import type { Origin } from "@/lib/planData";
import type { Attraction, Category, CategoryId } from "@/types/attraction";
import type { Lang } from "./config";
import { format, type Params } from "./format";
import type { MessageKey, Messages } from "./messages/ko";
import type { Names } from "./names/types";

/** 명소 번역 (엑셀 언어별 시트 → src/data/i18n/attractions.<언어>.ts) */
export type AttractionText = { name: string; address?: string; description?: string };
/** 서버가 고른 언어의 것만 골라 화면에 넘기는 번역 묶음. 한국어는 names·attractions 가 없음 (원본 데이터 그대로) */
export type LangData = { lang: Lang; messages: Messages; names: Names | null; attractions: Record<string, AttractionText> | null };

/** 화면에 보일 명소. name·address·description 은 고른 언어, ko 는 한국어 원래 이름·주소 (한국어 화면이면 없음) */
export type LocalAttraction = Attraction & { ko?: { name: string; address?: string } };

/**
 * 계산은 모두 한국어 원본·id 로 하고, 화면에 보이기 직전에 이 객체로 번역함.
 * 이름이 든 객체(명소·루트·방문지)는 같은 모양에 글자만 바꿔 돌려주므로 화면 코드는 그대로 .name 을 쓰면 됨
 */
export function createLocalizer({ lang, messages, names, attractions: texts }: LangData) {
  const t = (key: MessageKey, params?: Params) => format(messages[key], params);
  const pick = (dict: Record<string, string> | undefined, ko: string) => dict?.[ko] ?? ko;

  const attractions: LocalAttraction[] = ATTRACTIONS.map((a) => {
    const x = texts?.[a.id];
    if (!x) return a;
    return { ...a, name: x.name, address: x.address || a.address, description: x.description, imageCredit: credit(a.imageCredit), ko: { name: a.name, address: a.address } };
  });
  const byId = new Map(attractions.map((a) => [a.id, a]));
  const idByKoName = new Map(ATTRACTIONS.map((a) => [a.name, a.id]));

  const categories = Object.fromEntries(CATEGORIES.map((c) => [c.id, { ...c, label: names?.categories[c.id] ?? c.label }])) as Record<CategoryId, Category>;

  const routes: Route[] = ROUTES.map((r) => {
    const x = names?.routes[r.id];
    if (!x) return r;
    return { ...r, ...x, imageCredit: credit(r.imageCredit), sections: r.sections?.map((s, i) => ({ ...s, label: s.label && (x.sections?.[i] ?? s.label) })) };
  });
  const routeById = new Map(routes.map((r) => [r.id, r]));
  const routeGroups: RouteGroup[] = ROUTE_GROUPS.map((g) => ({ ...g, label: names?.routeGroups[g.id] ?? g.label }));

  /** 사진 출처: 기관·이용 조건 이름만 바꿈 (사람 이름은 그대로) */
  function credit(ko?: string) {
    if (!ko || !names) return ko;
    return Object.entries(names.credits)
      .sort((a, b) => b[0].length - a[0].length)
      .reduce((s, [from, to]) => s.replaceAll(from, to), ko);
  }

  const district = (ko: string) => pick(names?.districts, ko);

  /** 방문지 이름·메모를 번역. 지도에 없는 곳(관광공사 검색)은 담을 때의 이름 그대로 */
  function stop(s: Stop): Stop {
    if (!names) return s;
    const note = s.note && pick(names.visitNotes, s.note);
    if (!s.walk) return { ...s, name: byId.get(s.id)?.name ?? s.name, note };
    const r = routeById.get(s.walk.routeId);
    return {
      ...s,
      name: r?.title ?? s.name,
      note,
      walk: {
        ...s.walk,
        title: r?.title ?? s.walk.title,
        durationNote: r?.durationNote ?? s.walk.durationNote,
        start: { ...s.walk.start, name: r?.start ?? s.walk.start.name },
        end: { ...s.walk.end, name: r?.end ?? s.walk.end.name },
        members: s.walk.members.map((m) => ({ ...m, name: byId.get(m.id)?.name ?? m.name })),
      },
    };
  }
  const origin = (o: Origin | null): Origin | null => o && { ...o, name: t("plan.stayIn", { district: district(o.district) }) };

  const duration = (m: number) => {
    const h = Math.floor(m / 60);
    return h === 0 ? t("time.m", { m }) : m % 60 ? t("time.hm", { h, m: m % 60 }) : t("time.h", { h });
  };
  const week = messages["time.week"].split(",");
  const months = messages["time.months"].split(",");
  const dayOf = (start: string, d: number) => {
    const [y, m, day] = start.split("-").map(Number);
    return new Date(y, m - 1, day + d);
  };

  /** 공휴일 이름: "대체공휴일(삼일절)", "추석 연휴·개천절" 도 나눠서 번역 */
  const holiday = (ko: string) => {
    if (!names) return ko;
    return ko
      .split("·")
      .map((part) => {
        const sub = part.match(/^대체공휴일\((.+)\)$/);
        return sub ? t("closure.substitute", { holiday: pick(names.holidays, sub[1]) }) : pick(names.holidays, part);
      })
      .join(" · ");
  };
  const closureReason = ({ code: c }: Closure) => {
    const w = { week: c.day === undefined ? "" : messages["time.week"].split(",")[c.day], nth: c.nth ?? "", holiday: c.holiday ? holiday(c.holiday) : "" };
    const reason = t(`closure.${c.kind}`, w);
    return c.partial ? t("closure.partial", { reason }) : reason;
  };

  return {
    lang,
    t,
    attractions,
    byId,
    categories,
    routes,
    routeById,
    routeGroups,
    district,
    credit,
    stop,
    stops: (list: Stop[]) => (names ? list.map(stop) : list),
    /** 일정에서 뺀 곳 이름(한국어) → 번역 */
    skipped: (list: string[]) => list.map((ko) => byId.get(idByKoName.get(ko) ?? "")?.name ?? ko),
    origin,
    ends: <E extends { start: Origin | null; end: Origin | null }>(list: E[]) => list.map((e) => ({ ...e, start: origin(e.start), end: origin(e.end) })),
    days: (list: DayPlan[]) => (names ? list.map((d) => ({ ...d, stops: d.stops.map(stop) })) : list),
    station: (ko: string) => names?.stations[ko] ?? (ko.endsWith("역") ? ko : `${ko}역`),
    line: (id: string, ko: string) => (names?.lines as Record<string, string> | undefined)?.[id] ?? ko,
    hub: (id: string, ko: string) => names?.hubs[id] ?? ko,
    bridge: (ko: string) => pick(names?.bridges, ko),
    trailPlace: (ko: string) => pick(names?.trailPlaces, ko),
    placeType: (ko: string) => pick(names?.placeTypes, ko),
    pace: (k: Intensity) => t(`pace.${k}`),
    mode: (m: TravelMode | "walk") => t(`mode.${m}`),
    duration,
    /** 걷기 루트 소요 시간 (2.5 → "2.5시간") */
    hours: (h: number) => (h < 1 ? t("route.minutes", { n: Math.round(h * 60) }) : t("route.hours", { n: h })),
    /** "2박 3일", 하루면 "당일" */
    period: (n: number) => (n > 1 ? t("time.nights", { nights: n - 1, days: n }) : t("time.dayTrip")),
    /** 시작 날짜 + d 일 → "3/2(화)". 시작 날짜가 없으면 빈 글자 */
    date: (start: string | undefined, d: number) => {
      if (!start) return "";
      const x = dayOf(start, d);
      return t("time.date", { month: months[x.getMonth()], day: x.getDate(), week: week[x.getDay()] });
    },
    holiday,
    closure: (c: Closure) => t(c.level === "closed" ? "closure.closed" : "closure.maybe", { reason: closureReason(c) }),
  };
}
export type Localizer = ReturnType<typeof createLocalizer>;
