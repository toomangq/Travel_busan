// 걷기 루트 → 일정 묶음 방문지. Node 확인 스크립트에서도 불러오도록 상대 경로(.ts)로만 import
import { ATTRACTIONS } from "../data/attractions.ts";
import type { Route } from "../data/routes.ts";
import type { Stop } from "./itinerary.ts";
import { mapToLatLng } from "./mapProjection.ts";
import { districtOf, zoneOf } from "./zones.ts";

const BY_ID = new Map(ATTRACTIONS.map((a) => [a.id, a]));

/** 걷기 루트 묶음 방문지의 id */
export const walkStopId = (routeId: string) => `route:${routeId}`;

/**
 * 걷기 루트 → 묶음 방문지 하나 (.omc/plans/walking-routes-in-itinerary.md).
 * 시간은 루트에 적힌 소요 시간 그대로 (Style과 관계없음, 사용자 결정), 시작·종착 좌표는 지도 경로 양 끝을 위도·경도로 환산
 */
export function walkStop(route: Route): Stop {
  const end = (i: number, name: string) => {
    const [x, y] = route.path[i];
    return { name, x, y, ...mapToLatLng(x, y) };
  };
  const start = end(0, route.start ?? "");
  const finish = end(route.path.length - 1, route.end ?? "");
  const zone = (p: { lat: number; lng: number }) => zoneOf(districtOf(undefined, p.lat, p.lng));
  return {
    id: walkStopId(route.id),
    name: route.title,
    lat: start.lat,
    lng: start.lng,
    x: start.x,
    y: start.y,
    stay: Math.round((route.durationHours ?? 0) * 60),
    zone: zone(start),
    zones: [...new Set([zone(start), zone(finish)])],
    walk: {
      routeId: route.id,
      title: route.title,
      durationNote: route.durationNote,
      color: route.color,
      start,
      end: finish,
      members: route.stops.flatMap((id) => {
        const a = BY_ID.get(id);
        return a ? [{ id: a.id, name: a.name, x: a.x, y: a.y }] : [];
      }),
      path: route.path,
    },
  };
}
