// 카카오 이동시간 반영 로직 확인: npm run check:leg-times (실제 호출 없이 가짜 조회 함수 사용)
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTRACTIONS } from "../src/data/attractions.ts";
import { VISIT_DURATIONS } from "../src/data/visitDurations.ts";
import { DAY_LIMIT, estimateLeg, planTrip } from "../src/lib/itinerary.ts";
import { isWeekend, kakaoLegFn, legKey, MAX_CALLS, missingLegs, resolveTrip } from "../src/lib/legTimes.ts";
import { DISTRICT_CENTERS } from "../src/lib/zones.ts";

const POOL = ATTRACTIONS.filter((a) => VISIT_DURATIONS[a.id] && a.lat != null && a.lng != null);
// 건너뛰는 칸 수: 명소 수와 공약수가 없어야 같은 곳이 두 번 안 뽑힘
const STEP = [7, 11, 13, 17].find((k) => POOL.length % k);
const [, lat, lng] = DISTRICT_CENTERS[0];
const origin = { lat, lng };
const stopsOf = (from, n) =>
  Array.from({ length: n }, (_, i) => POOL[(from + i * STEP) % POOL.length]).map((a) => ({
    id: a.id, name: a.name, lat: a.lat, lng: a.lng, x: a.x, y: a.y, stay: VISIT_DURATIONS[a.id].normal,
  }));
const computeOf = (stops, mode) => (leg) => {
  const days = planTrip(stops, "normal", mode, origin, leg);
  return { days, ends: days.map(() => ({ start: origin, end: origin })), mode };
};
/** 추정값의 factor 배를 돌려주는 가짜 카카오 */
const fake = (factor, log) => async (query) => {
  log.push(query);
  const q = new URLSearchParams(query);
  const p = (a, b) => ({ lat: Number(q.get(a)), lng: Number(q.get(b)) });
  return estimateLeg(p("sy", "sx"), p("ey", "ex"), q.get("mode")).minutes * factor * 60;
};

test("화면에 보이는 모든 구간(도보 제외)이 조회값이고, 호출은 겹치지 않고 한도 안", async () => {
  for (const n of [1, 8, 12, 30]) {
    for (const mode of ["transit", "car"]) {
      for (const factor of [0.7, 1, 1.8]) {
        const log = [];
        const times = new Map();
        const trip = await resolveTrip(computeOf(stopsOf(n, n), mode), times, fake(factor, log));
        assert.equal(missingLegs(trip, times).length, 0);
        assert.equal(new Set(log).size, log.length, "같은 구간을 두 번 조회");
        assert.ok(log.length <= MAX_CALLS, `조회 ${log.length}번`);
        if (log.length < MAX_CALLS) {
          for (const d of trip.days) for (const l of [...d.legs, d.back]) if (l && !l.walk) assert.ok(l.kakao, "추정값이 남음");
        }
        assert.equal(trip.days.flatMap((d) => d.stops).length, n);
        if (factor === 1.8 && n === 12) console.log(`${mode} 12곳: 조회 ${log.length}번, ${trip.days.length}일`);
        if (factor === 1.8 && n === 30) console.log(`${mode} 30곳: 조회 ${log.length}번, ${trip.days.length}일`);
        const over = trip.days.filter((d) => d.stops.length > 1 && d.stayMinutes + d.travelMinutes + d.mealMinutes > DAY_LIMIT.normal.minutes);
        if (over.length) console.log(`(참고) n=${n} ${mode} ×${factor}: 한도 넘는 날 ${over.length}`);
      }
    }
  }
});

test("조회가 계속 실패하면 몇 번 만에 멈추고 추정값 일정", async () => {
  let calls = 0;
  const stops = stopsOf(3, 20);
  const compute = computeOf(stops, "transit");
  const trip = await resolveTrip(compute, new Map(), async () => (calls++, null));
  assert.ok(calls <= 8, `조회 ${calls}번`);
  assert.deepEqual(
    trip.days.map((d) => [d.stops.map((s) => s.id), d.travelMinutes]),
    compute(estimateLeg).days.map((d) => [d.stops.map((s) => s.id), d.travelMinutes]),
  );
});

test("중단하면 결과를 내지 않음", async () => {
  const controller = new AbortController();
  const run = resolveTrip(computeOf(stopsOf(5, 10), "car"), new Map(), async () => (controller.abort(), 600), controller.signal);
  await assert.rejects(run);
});

test("배수: 대중교통 1.15, 자동차 1.2, 주말 자동차 1.5, 5분 단위 올림", () => {
  const [a, b] = [{ lat: 35.1, lng: 129.0 }, { lat: 35.2, lng: 129.1 }];
  const times = new Map([[legKey(a, b, "car"), 1000], [legKey(a, b, "transit"), 1000]]);
  assert.equal(kakaoLegFn(times)(a, b, "car").minutes, 20); // 16.7분 × 1.2 = 20
  assert.equal(kakaoLegFn(times, 1.5)(a, b, "car").minutes, 25); // 25분
  assert.equal(kakaoLegFn(times)(a, b, "transit").minutes, 20); // 19.2분
  assert.equal(kakaoLegFn(times, 1.5)(a, b, "transit").minutes, 20);
  // 조회 전 추정값도 주말에는 자동차만 늘어남
  const none = new Map();
  assert.ok(kakaoLegFn(none, 1.5)(a, b, "car").minutes > kakaoLegFn(none)(a, b, "car").minutes);
  assert.equal(kakaoLegFn(none, 1.5)(a, b, "transit").minutes, kakaoLegFn(none)(a, b, "transit").minutes);
  for (const mode of ["car", "transit"]) assert.equal(estimateLeg(a, b, mode).minutes % 5, 0);
  // 도보도 5분 단위 올림
  const near = estimateLeg(a, { lat: a.lat + 0.005, lng: a.lng }, "transit");
  assert.ok(near.walk);
  assert.equal(near.minutes, 15); // 10.8분
  // 2026-12-19 는 토요일
  assert.deepEqual([0, 1, 2].map((d) => isWeekend("2026-12-18", d)), [false, true, true]);
  assert.equal(isWeekend(undefined, 0), false);
});
