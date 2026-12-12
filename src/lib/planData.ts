import { ATTRACTIONS } from "@/data/attractions";
import { VISIT_DURATIONS } from "@/data/visitDurations";
import type { BucketItem } from "@/lib/bucketStorage";
import type { Intensity, Point, Stop } from "@/lib/itinerary";
import { latLngToMap, mapToLatLng } from "@/lib/mapProjection";

const BY_ID = new Map(ATTRACTIONS.map((a) => [a.id, a]));

/** 지도에 없는 곳(TourAPI)의 종류별 머무는 시간(분, 중간 기준) */
const PLACE_STAY: Record<string, number> = { 음식점: 60, 관광지: 90, 문화시설: 90, 레포츠: 120, 쇼핑: 60, "축제·행사": 90 };
const STAY_FACTOR: Record<Intensity, number> = { relaxed: 1.35, normal: 1, packed: 0.7 };

/**
 * 숙소 위치는 구·군까지만 받고, 구·군청 근처 좌표에서 출발·도착하는 것으로 대략 계산
 */
const DISTRICT_CENTERS: [string, number, number][] = [
  ["강서구", 35.2122, 128.9807],
  ["금정구", 35.2431, 129.0922],
  ["기장군", 35.2446, 129.2222],
  ["남구", 35.1366, 129.0844],
  ["동구", 35.1295, 129.0454],
  ["동래구", 35.2049, 129.0837],
  ["부산진구", 35.1629, 129.0532],
  ["북구", 35.1972, 128.9903],
  ["사상구", 35.1527, 128.991],
  ["사하구", 35.1045, 128.9749],
  ["서구", 35.0979, 129.0242],
  ["수영구", 35.1455, 129.1131],
  ["연제구", 35.1762, 129.0797],
  ["영도구", 35.0912, 129.0679],
  ["중구", 35.1062, 129.0324],
  ["해운대구", 35.1631, 129.1635],
];

export const ORIGINS: ({ id: string; name: string; district: string } & Point)[] = DISTRICT_CENTERS.map(([district, lat, lng]) => ({
  id: district,
  name: `${district} 숙소`,
  district,
  lat,
  lng,
}));

/** 버킷리스트 → 방문지 목록. 숙소·면세점은 일정에서 빼고 이름을 알려줌 */
export function toStops(items: BucketItem[], intensity: Intensity) {
  const stops: Stop[] = [];
  const skipped: string[] = [];
  for (const item of items) {
    if (item.place) {
      const p = item.place;
      if (p.type === "숙박") skipped.push(p.name);
      else {
        const stay = Math.round(((PLACE_STAY[p.type] ?? 90) * STAY_FACTOR[intensity]) / 10) * 10;
        stops.push({ id: item.id, name: p.name, lat: p.lat, lng: p.lng, ...latLngToMap(p.lat, p.lng), stay });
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
    stops.push({ id: a.id, name: a.name, x: a.x, y: a.y, ...at, stay: duration[intensity], note: duration.note });
  }
  return { stops, skipped };
}
