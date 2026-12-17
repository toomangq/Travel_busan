// 자세히 편집하기 로직 확인: npm run check:plan-edit
// 편도 경로(routeDay·buildDay), 밤별 숙소(anchors), 버킷 맞추기, 저장값 검사를 실제 명소 데이터로 확인한다.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTRACTIONS } from "../src/data/attractions.ts";
import { VISIT_DURATIONS } from "../src/data/visitDurations.ts";
import { DAY_LIMIT, buildDay, planTrip, routeDay } from "../src/lib/itinerary.ts";
import {
  addDay, fromAuto, mainAnchor, moveStop, parsePlan, removeDay, removeStop, setAnchor, setStyle, shiftStop, syncWithBucket, toEditedDays,
} from "../src/lib/planEdit.ts";
import { DISTRICT_CENTERS, districtOf, zoneOf } from "../src/lib/zones.ts";

const POOL = ATTRACTIONS.filter((a) => VISIT_DURATIONS[a.id] && a.lat != null && a.lng != null);
const stopOf = (a, style = "normal") => ({
  id: a.id, name: a.name, lat: a.lat, lng: a.lng, x: a.x, y: a.y,
  stay: VISIT_DURATIONS[a.id][style], zone: zoneOf(districtOf(a.address, a.lat, a.lng)),
});
const ANCHORS = new Map(DISTRICT_CENTERS.map(([name, lat, lng]) => [name, { name: `${name} 숙소`, lat, lng }]));
const anchorOf = (id) => ANCHORS.get(id) ?? null;
const inDistrict = (d) => POOL.filter((a) => districtOf(a.address, a.lat, a.lng) === d);
const travel = (days) => days.reduce((s, e) => s + e.day.travelMinutes, 0);

function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function pick(r, n) {
  const pool = [...POOL], out = [];
  while (out.length < n) out.push(...pool.splice(Math.floor(r() * pool.length), 1));
  return out.map((a) => stopOf(a));
}

test("편도 경로: 모든 곳 한 번씩, 출발·도착 숙소 고정, 담은 순서와 관계없이 같은 결과", () => {
  const r = rng(3);
  const names = [...ANCHORS.keys()];
  for (let t = 0; t < 300; t++) {
    const stops = pick(r, 1 + Math.floor(r() * 9));
    const start = t % 5 ? anchorOf(names[t % names.length]) : null;
    const end = t % 7 ? anchorOf(names[(t * 3) % names.length]) : null;
    const order = routeDay(stops, "transit", start, end);
    assert.deepEqual([...order.map((s) => s.id)].sort(), stops.map((s) => s.id).sort());
    assert.deepEqual(routeDay([...stops].reverse(), "transit", start, end), order);
    const day = buildDay(order, "transit", start, end, 0);
    assert.equal(day.legs.length, order.length);
    assert.equal(day.legs[0] === null, start === null);
    assert.equal(day.back === null, end === null);
  }
});

test("숙소가 같으면(왕복) 편도 경로가 왕복보다 길지 않음", () => {
  const r = rng(5);
  const h = anchorOf("해운대구");
  for (let t = 0; t < 100; t++) {
    const stops = pick(r, 2 + Math.floor(r() * 6));
    const ordered = buildDay(routeDay(stops, "car", h, h), "car", h, h, 0).travelMinutes;
    const asGiven = buildDay(stops, "car", h, h, 0).travelMinutes;
    assert.ok(ordered <= asGiven + 1e-9, `${ordered} > ${asGiven}`);
  }
});

test("빈 날·1일 여행·숙소 일부만 지정이 섞여도 오류 없음", () => {
  const stops = pick(rng(9), 4);
  // 빈 날: 출발·도착이 다르면 숙소 옮기는 이동만, 같으면 이동 없음
  assert.equal(buildDay([], "transit", anchorOf("해운대구"), anchorOf("중구"), 180).legs.length, 0);
  assert.ok(buildDay([], "transit", anchorOf("해운대구"), anchorOf("중구"), 180).back);
  assert.equal(buildDay([], "transit", anchorOf("해운대구"), anchorOf("해운대구"), 180).back, null);
  assert.equal(buildDay([], "transit", null, null, 180).travelMinutes, 0);
  // 1일 여행: anchors 2칸이라 숙소가 그대로 남음
  const one = fromAuto([buildDay(stops, "transit", null, null, 150)], "수영구", "normal", "transit", 1);
  assert.deepEqual(one.anchors, ["수영구", "수영구"]);
  const shown = toEditedDays(one, stops, anchorOf, 150);
  assert.equal(shown[0].start?.name, "수영구 숙소");
  // "" 섞인 숙소, 빈 날 추가 → 그 날 지우기
  let p = setAnchor(one, 1, "", { stops, anchorOf });
  p = addDay(p);
  assert.equal(p.anchors.length, p.days.length + 1);
  assert.doesNotThrow(() => toEditedDays(p, stops, anchorOf, 150));
  // 마지막 빈 날을 지워도 정해 둔 "마지막 날 도착"은 남음
  p = setAnchor(p, 2, "기장군", { stops, anchorOf });
  p = removeDay(p, 1, { stops, anchorOf });
  assert.equal(p.days.length, 1);
  assert.equal(p.anchors.length, 2);
  assert.equal(p.anchors[1], "기장군");
  // 가운데 빈 날을 지우면 그날 도착 경계가 빠짐
  const mid = { ...p, days: [p.days[0], [], []], anchors: ["a", "b", "c", "d"] };
  assert.deepEqual(removeDay(mid, 1, { stops, anchorOf }).anchors, ["a", "b", "d"]);
  // 빈 날은 식사 시간도 0
  assert.equal(buildDay([], "transit", null, null, 180).mealMinutes, 0);
  // 방문지가 있는 날·하루짜리는 못 지움
  assert.equal(removeDay(p, 0, { stops, anchorOf }), p);
});

test("밤별 숙소: 바꾼 경계에 닿는 앞뒤 두 날만 바뀌고, 첫날 출발·마지막 날 도착은 같던 숙소를 따라감", () => {
  const stops = pick(rng(21), 12);
  const ctx = { stops, anchorOf };
  const auto = planTrip(stops, "normal", "transit", anchorOf("해운대구"));
  assert.ok(auto.length >= 3, "날이 3일 이상인 예시");
  const plan = fromAuto(auto, "해운대구", "normal", "transit", 1);
  const p = setAnchor(plan, 2, "중구", ctx);
  assert.deepEqual(p.anchors.filter((a) => a === "중구").length, 1);
  for (let d = 0; d < plan.days.length; d++) {
    if (d === 1 || d === 2) assert.deepEqual([...p.days[d]].sort(), [...plan.days[d]].sort());
    else assert.deepEqual(p.days[d], plan.days[d]);
  }
  const first = setAnchor(plan, 1, "중구", ctx);
  assert.equal(first.anchors[0], "중구");
  const n = plan.days.length;
  const last = setAnchor(plan, n - 1, "중구", ctx);
  assert.equal(last.anchors[n], "중구");
  // 첫날 출발을 따로 바꿔 두었으면 1박을 바꿔도 따라가지 않음
  const own = setAnchor(setAnchor(plan, 0, "강서구", ctx), 1, "중구", ctx);
  assert.equal(own.anchors[0], "강서구");
});

test("숙소 옮기기 효과: 동쪽 날·서쪽 날을 해운대 하나 → 해운대·중구로 나누면 이동이 줄어듦", () => {
  const east = [...inDistrict("기장군").slice(0, 2), ...inDistrict("해운대구").slice(0, 1)].map((a) => stopOf(a));
  const west = [...inDistrict("중구").slice(0, 2), ...inDistrict("영도구").slice(0, 1)].map((a) => stopOf(a));
  assert.equal(east.length + west.length, 6);
  const stops = [...east, ...west];
  const base = { v: 1, intensity: "normal", mode: "transit", days: [east.map((s) => s.id), west.map((s) => s.id)], createdAt: 1 };
  const one = { ...base, anchors: ["해운대구", "해운대구", "해운대구"] };
  // 2일 여행이라 1박을 바꾸면 첫날 출발·마지막 날 도착도 따라감 → 첫날 출발만 해운대로 되돌림
  const followed = setAnchor(one, 1, "중구", { stops, anchorOf });
  assert.deepEqual(followed.anchors, ["중구", "중구", "중구"]);
  const moved = setAnchor(followed, 0, "해운대구", { stops, anchorOf });
  assert.deepEqual(moved.anchors, ["해운대구", "중구", "중구"]);
  const [a, b] = [travel(toEditedDays(one, stops, anchorOf, 150)), travel(toEditedDays(moved, stops, anchorOf, 150))];
  console.log(`  숙소 해운대 하나 ${a}분 → 해운대·중구 ${b}분`);
  assert.ok(b < a);
});

test("버킷 맞추기·옮기기·빼기·순서 바꾸기·Style 바꾸기", () => {
  const stops = pick(rng(33), 8);
  const ctx = { stops, anchorOf };
  const plan = fromAuto(planTrip(stops, "relaxed", "car", anchorOf("부산진구")), "부산진구", "relaxed", "car", 1);
  // 그대로면 같은 객체
  assert.equal(syncWithBucket(plan, stops).plan, plan);
  assert.equal(syncWithBucket(plan, stops).unplaced.length, 0);
  // 버킷에서 하나 빠지고 하나 새로 담김
  const extra = stopOf(POOL.find((a) => !stops.some((s) => s.id === a.id)));
  const { plan: synced, unplaced } = syncWithBucket(plan, [...stops.slice(1), extra]);
  assert.ok(!synced.days.flat().includes(stops[0].id));
  assert.deepEqual(unplaced.map((s) => s.id), [extra.id]);
  // 안 넣은 곳 넣기 → 그 날에 들어감
  const all = [...stops, extra];
  const added = moveStop(plan, extra.id, 0, { stops: all, anchorOf });
  assert.ok(added.days[0].includes(extra.id));
  // 다른 날로 옮기기
  if (plan.days.length > 1) {
    const id = plan.days[0][0];
    const moved = moveStop(plan, id, 1, ctx);
    assert.ok(!moved.days[0].includes(id) && moved.days[1].includes(id));
    assert.equal(moved.days.flat().length, plan.days.flat().length);
    // 보낸 날은 그 곳만 빠지고 순서는 그대로 (▲▼로 정한 순서 유지)
    assert.deepEqual(moved.days[0], plan.days[0].filter((x) => x !== id));
  }
  // 빼기 → 안 넣은 곳으로
  const removed = removeStop(plan, plan.days[0][0]);
  assert.deepEqual(syncWithBucket(removed, stops).unplaced.map((s) => s.id), [plan.days[0][0]]);
  // 위아래: 끝에서는 그대로
  const d0 = plan.days[0];
  if (d0.length > 1) assert.deepEqual(shiftStop(plan, 0, 0, 1).days[0].slice(0, 2), [d0[1], d0[0]]);
  assert.equal(shiftStop(plan, 0, 0, -1), plan);
  // Style·방법 바꾸기: 배정은 그대로
  const styled = setStyle(plan, { intensity: "packed", mode: "transit" }, { stops: stops.map((s) => ({ ...s })), anchorOf });
  assert.equal(styled.intensity, "packed");
  styled.days.forEach((d, i) => assert.deepEqual([...d].sort(), [...plan.days[i]].sort()));
  assert.ok(DAY_LIMIT[styled.intensity]);
});

test("이미 고른 Style·숙소를 다시 눌러도 ▲▼ 순서 유지", () => {
  const stops = ["p038", "p049", "p067", "p041"].map((id) => stopOf(POOL.find((a) => a.id === id)));
  const plan = { v: 1, intensity: "normal", mode: "car", days: [["p041", "p038", "p067", "p049"]], anchors: ["", ""], createdAt: 1 };
  assert.deepEqual(setStyle(plan, { intensity: "normal" }, { stops, anchorOf }), plan);
  assert.deepEqual(setAnchor(plan, 0, "", { stops, anchorOf }), plan);
});

test("가장 많이 묵은 숙소: 첫날 출발·마지막 날 도착은 세지 않음", () => {
  const plan = { v: 1, intensity: "normal", mode: "car", days: [[], []], anchors: ["동구", "해운대구", "동구"], createdAt: 1 };
  assert.equal(mainAnchor(plan), "해운대구");
  assert.equal(mainAnchor({ ...plan, days: [[]], anchors: ["동구", "동구"] }), "동구");
});

test("저장값 검사: 모양이 다르면 버림", () => {
  const ok = { v: 1, intensity: "normal", mode: "car", days: [["p001"], []], anchors: ["중구", "", "중구"], createdAt: 5 };
  assert.deepEqual(parsePlan(JSON.parse(JSON.stringify(ok))), ok);
  assert.equal(parsePlan({ ...ok, v: 2 }), null);
  assert.equal(parsePlan({ ...ok, anchors: ["중구"] }), null);
  assert.equal(parsePlan({ ...ok, days: [] }), null);
  assert.equal(parsePlan({ ...ok, days: [[1]] }), null);
  assert.equal(parsePlan({ ...ok, intensity: "x" }), null);
  // 날짜만 이상하면 날짜만 버림 (크롬은 연도를 6자리까지 받음)
  assert.deepEqual(parsePlan({ ...ok, startDate: "20261-03-01" }), ok);
  assert.equal(parsePlan({ ...ok, startDate: "2027-03-01" })?.startDate, "2027-03-01");
  assert.equal(parsePlan(null), null);
  // 같은 방문지 두 번 → 처음 것만, 모르는 숙소 → ""
  const dup = parsePlan({ ...ok, days: [["p001", "p002"], ["p001"]], anchors: ["중구", "없는구", ""] }, (id) => id === "중구");
  assert.deepEqual(dup.days, [["p001", "p002"], []]);
  assert.deepEqual(dup.anchors, ["중구", "", ""]);
});
