// 일정 만들기 로직 확인: npm run check:itinerary
// 실제 명소 데이터로 무작위 여행을 만들어 예전 방식(legacyPlanTrip)과 새 방식(planTrip)을 비교한다.
// (Node 22.18+ 의 TypeScript 실행 지원으로 src 의 .ts 파일을 그대로 불러옴)
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTRACTIONS } from "../src/data/attractions.ts";
import { VISIT_DURATIONS } from "../src/data/visitDurations.ts";
import { DAY_LIMIT, legacyPlanTrip, planTrip } from "../src/lib/itinerary.ts";
import { DISTRICT_CENTERS, districtOf, zoneOf } from "../src/lib/zones.ts";

const POOL = ATTRACTIONS.filter((a) => VISIT_DURATIONS[a.id] && a.lat != null && a.lng != null);
const STYLES = ["relaxed", "normal", "packed"];
const ORIGINS = [null, ...DISTRICT_CENTERS.map(([name, lat, lng]) => ({ name, lat, lng }))];

function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function makeStops(pick, style) {
  return pick.map((a) => ({
    id: a.id, name: a.name, lat: a.lat, lng: a.lng, x: a.x, y: a.y,
    stay: VISIT_DURATIONS[a.id][style], zone: zoneOf(districtOf(a.address, a.lat, a.lng)),
  }));
}
/** 무작위 여행: 8~20곳 (버킷 최대 30곳 중 흔한 크기) */
function trips(count, seed) {
  const r = rng(seed);
  return Array.from({ length: count }, () => {
    const n = 8 + Math.floor(r() * 13);
    const pool = [...POOL];
    const out = [];
    while (out.length < n) out.push(...pool.splice(Math.floor(r() * pool.length), 1));
    return out;
  });
}

const fill = (d, style) => (d.stayMinutes + d.travelMinutes) / (DAY_LIMIT[style].minutes - DAY_LIMIT[style].meals);
function metrics(plans, style) {
  const all = [], middle = [];
  let travel = 0, days = 0, zones = 0;
  for (const plan of plans) {
    plan.forEach((d, i) => {
      const f = fill(d, style);
      all.push(f);
      if (i > 0 && i < plan.length - 1) middle.push(f);
      travel += d.travelMinutes;
      zones += new Set(d.stops.map((s) => s.zone)).size;
    });
    days += plan.length;
  }
  all.sort((a, b) => a - b);
  const under = (xs) => xs.filter((f) => f < 0.5).length / Math.max(1, xs.length);
  return { days, travel, under: under(all), underMiddle: under(middle), p10: all[Math.floor(all.length * 0.1)], zonesPerDay: zones / days };
}
const pct = (x) => `${(x * 100).toFixed(1)}%`;

test("규칙: 모든 곳 한 번씩, 한도 안, 날 수 안 늘어남, 담은 순서와 관계없이 같은 결과", () => {
  const sample = trips(12, 11);
  for (const style of STYLES) {
    const lim = DAY_LIMIT[style];
    for (const origin of ORIGINS) {
      for (const mode of ["transit", "car"]) {
        for (const pick of sample) {
          const stops = makeStops(pick, style);
          const plan = planTrip(stops, style, mode, origin);
          // planTrip 은 id 순으로 정렬해서 계산하므로 같은 순서의 예전 결과와 비교
          const old = legacyPlanTrip([...stops].sort((x, y) => (x.id < y.id ? -1 : 1)), style, mode, origin);
          const ids = plan.flatMap((d) => d.stops.map((s) => s.id)).sort();
          assert.deepEqual(ids, stops.map((s) => s.id).sort(), "모든 곳이 정확히 한 번");
          assert.ok(plan.length <= old.length, `날 수가 늘어남 (${old.length} → ${plan.length})`);
          for (const d of plan) {
            assert.ok(d.stops.length <= lim.maxStops, "하루 최대 방문 수");
            assert.equal(d.mealMinutes, lim.meals);
            if (d.stops.length > 1) assert.ok(d.stayMinutes + d.travelMinutes + d.mealMinutes <= lim.minutes, "하루 최대 시간");
          }
          const shuffled = [...stops].reverse();
          const again = planTrip(shuffled, style, mode, origin);
          assert.deepEqual(again.map((d) => d.stops.map((s) => s.id)), plan.map((d) => d.stops.map((s) => s.id)), "같은 결과");
        }
      }
    }
  }
});

test("시나리오: 해운대 근처 몇 곳은 하루, 서부산+기장은 동네별로 나뉨", () => {
  const byName = (names) => names.map((n) => POOL.find((a) => a.name === n)).filter(Boolean);
  const haeundae = makeStops(byName(["해운대해수욕장", "동백섬", "더베이101"]), "normal");
  if (haeundae.length >= 2) assert.equal(planTrip(haeundae, "normal", "transit", ORIGINS.find((o) => o?.name === "해운대구")).length, 1);

  const west = POOL.filter((a) => zoneOf(districtOf(a.address, a.lat, a.lng)) === "서부산").slice(0, 3);
  const gijang = POOL.filter((a) => districtOf(a.address, a.lat, a.lng) === "기장군").slice(0, 3);
  const stops = makeStops([...west, ...gijang], "relaxed");
  const plan = planTrip(stops, "relaxed", "transit", ORIGINS.find((o) => o?.name === "부산진구"));
  for (const d of plan) assert.ok(new Set(d.stops.map((s) => s.zone)).size <= 2, `하루에 동네가 너무 많음: ${d.stops.map((s) => s.name)}`);
});

test("측정: 예전 방식 대비 (무작위 200개 여행 × 숙소 17가지 × 대중교통·자동차)", () => {
  const sample = trips(200, 7);
  const rows = [];
  let worstMs = 0;
  for (const style of STYLES) {
    const oldPlans = [], newPlans = [];
    for (const [k, pick] of sample.entries()) {
      const origin = ORIGINS[k % ORIGINS.length];
      const mode = k % 2 ? "car" : "transit";
      const stops = makeStops(pick, style);
      oldPlans.push(legacyPlanTrip([...stops].sort((x, y) => (x.id < y.id ? -1 : 1)), style, mode, origin));
      const t = performance.now();
      newPlans.push(planTrip(stops, style, mode, origin));
      worstMs = Math.max(worstMs, performance.now() - t);
    }
    const o = metrics(oldPlans, style), n = metrics(newPlans, style);
    rows.push({ style, o, n });
    console.log(
      `${DAY_LIMIT[style].label}: 절반 못 채운 날 ${pct(o.under)} → ${pct(n.under)} (중간 날 ${pct(o.underMiddle)} → ${pct(n.underMiddle)}),` +
        ` 하위10% 채움 ${pct(o.p10)} → ${pct(n.p10)}, 날 수 ${o.days} → ${n.days},` +
        ` 이동 ${o.travel} → ${n.travel} (${pct(n.travel / o.travel - 1)}), 하루 동네 ${o.zonesPerDay.toFixed(2)} → ${n.zonesPerDay.toFixed(2)}`,
    );
  }
  console.log(`가장 오래 걸린 계산: ${worstMs.toFixed(0)}ms`);
  for (const { style, o, n } of rows) {
    assert.ok(n.days <= o.days, `${style}: 날 수`);
    assert.ok(n.under <= Math.min(o.under, 0.02), `${style}: 절반 못 채운 날 ${pct(n.under)}`);
    assert.ok(n.travel <= o.travel * 1.05, `${style}: 이동 시간 ${pct(n.travel / o.travel - 1)}`);
  }
});
