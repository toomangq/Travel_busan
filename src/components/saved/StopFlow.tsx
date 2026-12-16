import type { Stop } from "@/lib/itinerary";
import { dayColor } from "../plan/PlanLayer";

/** 한눈에 보기의 방문 순서. 번호·색·🥾(걷기 루트)는 동선 지도(PlanLayer)의 원과 같게 */
export default function StopFlow({ stops, d, name }: { stops: Stop[]; d: number; name: (s: Stop) => string }) {
  return (
    <span className="flex min-w-0 flex-wrap gap-x-1.5 gap-y-1.5">
      {stops.map((s, i) => (
        <span key={s.id} className="flex min-w-0 items-start gap-1 leading-5 break-keep">
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] leading-none font-extrabold text-white" style={{ backgroundColor: dayColor(d) }}>
            {s.walk ? "🥾" : i + 1}
          </span>
          <span className="min-w-0">
            {name(s)}
            {i < stops.length - 1 && <span className="ml-1.5 opacity-50">→</span>}
          </span>
        </span>
      ))}
    </span>
  );
}
