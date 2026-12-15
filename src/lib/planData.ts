import { ATTRACTIONS } from "@/data/attractions";
import type { Route } from "@/data/routes";
import { walkStop } from "@/lib/walkStop";

export { walkStop, walkStopId } from "@/lib/walkStop";
import { VISIT_DURATIONS } from "@/data/visitDurations";
import type { BucketItem } from "@/lib/bucketStorage";
import { DAY_LIMIT, buildDay, type DayPlan, type Intensity, type LegFn, type Point, type Stop } from "@/lib/itinerary";
import { isWeekend } from "@/lib/legTimes";
import type { EditedPlan } from "@/lib/planEdit";
import { latLngToMap, mapToLatLng } from "@/lib/mapProjection";
import { DISTRICT_CENTERS, districtOf, zoneOf } from "@/lib/zones";

const BY_ID = new Map(ATTRACTIONS.map((a) => [a.id, a]));

/** 지도에 없는 곳(TourAPI)의 종류별 머무는 시간(분, 중간 기준) */
const PLACE_STAY: Record<string, number> = { 음식점: 60, 관광지: 90, 문화시설: 90, 레포츠: 120, 쇼핑: 60, "축제·행사": 90 };
const STAY_FACTOR: Record<Intensity, number> = { relaxed: 1.35, normal: 1, packed: 0.7 };

export type Origin = { id: string; name: string; district: string; x: number; y: number } & Point;

/** 숙소 위치는 구·군까지만 받고, 구·군청 근처 좌표에서 출발·도착하는 것으로 대략 계산. x·y: 지도 좌표 */
export const ORIGINS: Origin[] = DISTRICT_CENTERS.map(([district, lat, lng]) => ({
  id: district,
  name: `${district} 숙소`,
  district,
  lat,
  lng,
  ...latLngToMap(lat, lng),
}));

/**
 * 버킷리스트 → 방문지 목록. 숙소·면세점은 일정에서 빼고 이름을 알려줌.
 * walks: 체크된 걷기 루트 — 루트마다 묶음 방문지 하나를 넣고, 루트가 지나는 명소는 따로 넣지 않음 (사용자 결정: 루트 박스에 흡수)
 */
export function toStops(items: BucketItem[], intensity: Intensity, walks: Route[] = []) {
  const stops: Stop[] = walks.map(walkStop);
  const absorbed = new Set(walks.flatMap((r) => r.stops));
  const skipped: string[] = [];
  for (const item of items) {
    if (!item.place && absorbed.has(item.id)) continue;
    if (item.place) {
      const p = item.place;
      if (p.type === "숙박") skipped.push(p.name);
      else {
        const stay = Math.round(((PLACE_STAY[p.type] ?? 90) * STAY_FACTOR[intensity]) / 10) * 10;
        const zone = zoneOf(districtOf(p.address, p.lat, p.lng));
        stops.push({ id: item.id, name: p.name, lat: p.lat, lng: p.lng, ...latLngToMap(p.lat, p.lng), stay, zone });
      }
      continue;
    }
    const a = BY_ID.get(item.id);
    if (!a) continue;
    const duration = VISIT_DURATIONS[a.id];
    if (!duration) {
      skipped.push(a.name);
      continue;
    }
    // 좌표가 없는 몇 곳은 지도 위치에서 거꾸로 추정
    const at = a.lat != null && a.lng != null ? { lat: a.lat, lng: a.lng } : mapToLatLng(a.x, a.y);
    const zone = zoneOf(districtOf(a.address, at.lat, at.lng));
    stops.push({ id: a.id, name: a.name, x: a.x, y: a.y, ...at, stay: duration[intensity], note: duration.note, zone });
  }
  return { stops, skipped };
}

const originOf = (id: string) => ORIGINS.find((o) => o.id === id) ?? null;

/** 고친·저장한 일정 → 날마다 일정과 출발·도착 숙소. 토·일은 weekendLeg (일정 화면과 보고서가 같은 시간을 쓰게 공통) */
export function editedTrip(plan: EditedPlan, stops: Stop[], leg: LegFn, weekendLeg: LegFn) {
  const byId = new Map(stops.map((s) => [s.id, s]));
  const meals = DAY_LIMIT[plan.intensity].meals;
  const ends = plan.days.map((_, d) => ({ start: originOf(plan.anchors[d]), end: originOf(plan.anchors[d + 1]) }));
  const weekend = plan.days.map((_, d) => isWeekend(plan.startDate, d));
  const days: DayPlan[] = plan.days.map((ids, d) =>
    buildDay(ids.flatMap((id) => byId.get(id) ?? []), plan.mode, ends[d].start, ends[d].end, meals, weekend[d] ? weekendLeg : leg),
  );
  return { days, ends, weekend };
}
