import { ATTRACTIONS } from "@/data/attractions";
import { HOLIDAYS } from "@/data/holidays";
import { VISIT_DURATIONS } from "@/data/visitDurations";
import { closureOn, type Closure } from "./closures";
import type { DayPlan } from "./itinerary";

const CATEGORY = new Map(ATTRACTIONS.map((a) => [a.id, a.category]));

export type DayClosures = { date: string; holiday?: string; stops: Record<string, Closure> };

/** "2027-03-01" + d → "2027-03-02" */
export function addDays(start: string, d: number) {
  const [y, m, day] = start.split("-").map(Number);
  const t = new Date(y, m - 1, day + d);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

/** 시작 날짜가 있을 때 날마다 공휴일 이름과 휴무(일 수 있는) 방문지. 지도에 없는 곳(TourAPI)은 판단 안 함 */
export function planClosures(days: DayPlan[], startDate?: string): DayClosures[] | null {
  if (!startDate) return null;
  return days.map((day, d) => {
    const date = addDays(startDate, d);
    const stops: Record<string, Closure> = {};
    // 걷기 루트는 지나는 명소마다 판단 (키는 그 명소 id)
    for (const id of day.stops.flatMap((s) => (s.walk ? s.walk.members.map((m) => m.id) : [s.id]))) {
      const c = closureOn({ closed: VISIT_DURATIONS[id]?.closed, category: CATEGORY.get(id) }, date, HOLIDAYS);
      if (c) stops[id] = c;
    }
    return { date, holiday: HOLIDAYS[date], stops };
  });
}

export const closureCount = (c: DayClosures | undefined) => (c ? Object.keys(c.stops).length : 0);
