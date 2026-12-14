// 추천 루트 데이터·버킷 자동 담기 규칙 확인: npm run check:routes
// (Node 22.18+ 의 TypeScript 실행 지원으로 src 의 .ts 파일을 그대로 불러옴)
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTRACTIONS } from "../src/data/attractions.ts";
import { VISIT_DURATIONS } from "../src/data/visitDurations.ts";
import { DIFFICULTY_MAX, ROUTE_BY_ID, ROUTE_GROUPS, ROUTES } from "../src/data/routes.ts";
import { BUCKET_MAX } from "../src/lib/bucketStorage.ts";
import { EMPTY_SELECTION, checkRoute, parseSelection, recordAdded, routeOwnedItems, uncheckRoute, lockingRoutes, uncheckRoutes, blockedReason } from "../src/lib/routeStorage.ts";

const BY_ID = new Map(ATTRACTIONS.map((a) => [a.id, a]));

test("루트 데이터: id·분류·별·거리·시간", () => {
  assert.equal(new Set(ROUTES.map((r) => r.id)).size, ROUTES.length, "루트 id 중복");
  const groups = new Set(ROUTE_GROUPS.map((g) => g.id));
  for (const r of ROUTES) {
    assert.ok(groups.has(r.group), `${r.id}: 없는 분류 ${r.group}`);
    for (const s of r.stops) assert.ok(BY_ID.has(s), `${r.id}: 없는 명소 id ${s}`);
    if (r.group === "must-see") {
      assert.ok(r.period && r.audience, `${r.id}: 기간·대상`);
      assert.equal(r.distanceKm, undefined, `${r.id}: 명소 루트는 거리를 넣지 않음`);
      continue;
    }
    assert.ok(r.start && r.end, `${r.id}: 시작점·종착점`);
    assert.ok(r.difficulty >= 1 && r.difficulty <= DIFFICULTY_MAX, `${r.id}: 난이도`);
    assert.ok(r.distanceKm > 0 && r.durationHours > 0, `${r.id}: 거리·시간`);
    for (const s of r.sections ?? []) assert.ok(Number.isInteger(s.from) && Number.isInteger(s.to) && 0 <= s.from && s.from < s.to && s.to < r.path.length && typeof s.label === "string" && (s.labelAt == null || (s.labelAt >= s.from && s.labelAt <= s.to)), `${r.id}: 구간 ${s.label} 번호`);
    assert.ok(r.path.length >= 2, `${r.id}: 경로 점이 부족`);
    for (const [x, y] of r.path) assert.ok(x >= 0 && x <= 1600 && y >= 0 && y <= 1446, `${r.id}: 지도 밖 점 ${x},${y}`);
  }
});

test("경유 명소: 앱에 있는 명소이고, 그 마커 좌표를 경로가 순서대로 지나감", () => {
  for (const r of ROUTES.filter((x) => x.group === "walking")) {
    let from = 0;
    for (const id of r.stops) {
      const a = BY_ID.get(id);
      assert.ok(a, `${r.id}: 없는 명소 id ${id}`);
      const at = r.path.findIndex(([x, y], i) => i >= from && x === a.x && y === a.y);
      assert.ok(at >= 0, `${r.id}: 경로가 ${a.name}(${a.x},${a.y})를 지나지 않거나 순서가 다름 → path 에 [${a.x}, ${a.y}] 를 넣을 것`);
      from = at + 1;
    }
  }
});

test("여기는 다 가야해: 고른 대표 명소 17곳, 버킷 상한 안, 빽빽·대중교통", () => {
  const r = ROUTE_BY_ID.get("must-see-all");
  assert.equal(new Set(r.stops).size, 17);
  for (const id of r.stops) assert.ok(BY_ID.get(id)?.featured, `${id}: 대표 명소가 아님`);
  assert.ok(r.stops.length <= BUCKET_MAX, `대표 명소 ${r.stops.length}곳 > 버킷 상한 ${BUCKET_MAX}`);
  assert.deepEqual(r.planStyle, { intensity: "packed", mode: "transit" });
});

test("더 여유 있게 주요 명소만: 고른 10곳, 중간·자동차", () => {
  const r = ROUTE_BY_ID.get("must-see-relaxed");
  assert.deepEqual(
    r.stops.map((id) => BY_ID.get(id).name),
    ["감천문화마을", "흰여울문화마을", "해운대해수욕장", "광안리해수욕장", "해운대 블루라인파크", "해동용궁사", "해운대시장", "해리단길", "밀락더마켓", "신세계백화점 센텀시티점"],
  );
  assert.deepEqual(r.planStyle, { intensity: "normal", mode: "car" });
});

test("주요 명소는 가봐서 특별한 곳으로!: 고른 12곳, 중간·대중교통", () => {
  const r = ROUTE_BY_ID.get("must-see-special");
  assert.deepEqual(
    r.stops.map((id) => BY_ID.get(id).name),
    ["40계단 문화관광테마거리", "아미산전망대", "죽성드림세트장", "오시리아 관광단지", "다대포해수욕장", "송도해수욕장", "송정해수욕장", "오륙도스카이워크", "부산근현대역사관", "국제시장", "부평깡통야시장", "F1963"],
  );
  assert.deepEqual(r.planStyle, { intensity: "normal", mode: "transit" });
});

test("한적한 자연을 느끼는 자연 러버: 고른 8곳, 중간·대중교통, 모두 일정에 넣을 수 있음", () => {
  const r = ROUTE_BY_ID.get("must-see-nature");
  assert.deepEqual(
    r.stops.map((id) => BY_ID.get(id).name),
    ["낙동강하구에코센터", "다대포해수욕장", "삼락생태공원", "아홉산 숲", "범어사", "송정해수욕장", "오랑대", "대변항"],
  );
  for (const id of r.stops) assert.ok(VISIT_DURATIONS[id], `${id}: 머무는 시간이 없으면 일정에서 빠짐`);
  assert.deepEqual(r.planStyle, { intensity: "normal", mode: "transit" });
});

test("기장 해변가 산책: 임랑해수욕장 → 칠암항 → 일광해수욕장", () => {
  const r = ROUTE_BY_ID.get("walk-gijang-coast");
  assert.deepEqual(r.stops.map((id) => BY_ID.get(id).name), ["임랑해수욕장", "칠암항", "일광해수욕장"]);
  assert.equal(r.distanceKm, 11);
  assert.equal(r.durationHours, 2.5);
});

/** 체크 + 버킷에 담았다고 치고 기록 (담은 시각 = at0, at0+1, ...) */
function checkAndAdd(sel, route, bucket, room, at0) {
  const c = checkRoute(sel, routes.get(route), new Set(bucket.keys()), room);
  c.add.forEach((id, i) => bucket.set(id, at0 + i));
  return { ...c, next: recordAdded(c.next, route, c.add.map((id, i) => ({ id, at: at0 + i }))) };
}

const routes = new Map([
  ["A", { id: "A", stops: ["p1", "p2", "p3"] }],
  ["B", { id: "B", stops: ["p3", "p4"] }],
]);

test("체크: 버킷에 없는 곳만 담고, 해제하면 그곳만 뺌 (원래 담아 둔 곳은 그대로)", () => {
  const bucket = new Map([["p2", 1]]);
  const c = checkAndAdd(EMPTY_SELECTION, "A", bucket, 30, 100);
  assert.deepEqual(c.add, ["p1", "p3"]);
  assert.deepEqual(c.next.checked, ["A"]);
  const u = uncheckRoute(c.next, "A", routes, bucket);
  assert.deepEqual(u.remove, ["p1", "p3"]);
  assert.deepEqual(u.next.checked, []);
});

test("체크한 뒤 사용자가 뺐다가 다시 담은 곳·비우고 직접 담은 곳은 해제해도 남김", () => {
  const bucket = new Map();
  const c = checkAndAdd(EMPTY_SELECTION, "A", bucket, 30, 100); // p1=100 p2=101 p3=102
  bucket.delete("p1");
  bucket.set("p1", 500); // 다시 담음 → 시각이 바뀜
  bucket.delete("p2"); // 빼고 다시 안 담음
  const u = uncheckRoute(c.next, "A", routes, bucket);
  assert.deepEqual(u.remove, ["p3"]);
});

test("버킷이 거의 차면 자리만큼만 담고 나머지는 skipped", () => {
  const c = checkRoute(EMPTY_SELECTION, routes.get("A"), new Set(), 2);
  assert.deepEqual(c.add, ["p1", "p2"]);
  assert.deepEqual(c.skipped, ["p3"]);
});

test("두 루트가 같은 명소를 지나면, 하나를 풀어도 남은 루트가 그 명소를 이어받음", () => {
  const bucket = new Map();
  const a = checkAndAdd(EMPTY_SELECTION, "A", bucket, 30, 100); // p1 p2 p3 담음
  const b = checkAndAdd(a.next, "B", bucket, 27, 200); // p4 만 담음
  assert.deepEqual(b.add, ["p4"]);
  const u = uncheckRoute(b.next, "A", routes, bucket);
  assert.deepEqual(u.remove, ["p1", "p2"]); // p3 는 B 가 아직 지나감
  assert.deepEqual(u.next.added.B.map((x) => x.id), ["p4", "p3"]);
  u.remove.forEach((id) => bucket.delete(id));
  const u2 = uncheckRoute(u.next, "B", routes, bucket);
  assert.deepEqual(u2.remove.sort(), ["p3", "p4"]);
});

test("이미 체크한 루트를 다시 체크·체크 안 한 루트를 해제하면 아무 일 없음", () => {
  const a = checkRoute(EMPTY_SELECTION, routes.get("A"), new Set(), 30);
  assert.deepEqual(checkRoute(a.next, routes.get("A"), new Set(), 30).add, []);
  assert.deepEqual(uncheckRoute(a.next, "B", routes, new Map()).remove, []);
});

test("저장값 읽기: 깨진 값·없어진 루트는 버림", () => {
  const known = new Set(["A"]);
  assert.deepEqual(parseSelection("{bad", known), EMPTY_SELECTION);
  assert.deepEqual(parseSelection(null, known), EMPTY_SELECTION);
  const s = parseSelection(JSON.stringify({ v: 1, checked: ["A", "Z", "A"], added: { A: [{ id: "p1", at: 5 }, "p2", { id: 3 }], Z: [{ id: "p9", at: 1 }] } }), known);
  assert.deepEqual(s, { v: 1, checked: ["A"], added: { A: [{ id: "p1", at: 5 }] } });
});

test("버킷리스트 묶음: 루트가 담고 아직 같은 시각으로 남은 곳만 루트별로", () => {
  const bucket = new Map([["p2", 1]]);
  const a = checkAndAdd(EMPTY_SELECTION, "A", bucket, 30, 100); // p1=100 p3=101 (p2 는 원래 사용자 것)
  assert.deepEqual([...routeOwnedItems(a.next, bucket)], [["A", ["p1", "p3"]]]);
  bucket.set("p1", 900); // 뺐다가 다시 담음 → 사용자 것
  assert.deepEqual([...routeOwnedItems(a.next, bucket)], [["A", ["p3"]]]);
  bucket.delete("p3");
  assert.deepEqual([...routeOwnedItems(a.next, bucket)], []); // 묶을 곳이 없으면 상자도 없음
});

test("루트가 담은 곳은 개별로 못 빼고, 지나는 루트를 모두 해제하면 함께 빠짐", () => {
  const routes = new Map([["A", { id: "A", stops: ["x", "s"] }], ["B", { id: "B", stops: ["s", "y"] }]]);
  const sel = { v: 1, checked: ["A", "B"], added: { A: [{ id: "x", at: 1 }, { id: "s", at: 2 }], B: [{ id: "y", at: 3 }] } };
  const bucket = new Map([["x", 1], ["s", 2], ["y", 3], ["mine", 4]]);
  assert.deepEqual(lockingRoutes(sel, bucket, "x", routes), ["A"]);
  assert.deepEqual(lockingRoutes(sel, bucket, "s", routes), ["A", "B"]);
  assert.deepEqual(lockingRoutes(sel, bucket, "mine", routes), []);
  const r = uncheckRoutes(sel, ["A", "B"], routes, bucket);
  assert.deepEqual([...r.remove].sort(), ["s", "x", "y"]);
  assert.deepEqual(r.next.checked, []);
});

test("명소 루트는 단독으로만, 걷는 루트끼리는 여럿", () => {
  const routes = new Map([["m", { group: "must-see" }], ["m2", { group: "must-see" }], ["a", { group: "walking" }], ["b", { group: "walking" }]]);
  const ok = (checked, id) => blockedReason(new Set(checked), id, routes) === null;
  assert.ok(ok([], "m") && ok([], "a") && ok(["a"], "b"));
  assert.ok(!ok(["m"], "a") && !ok(["m"], "m2") && !ok(["a"], "m"));
  assert.ok(ok(["m"], "m") && ok(["m", "a"], "a")); // 담은 것은 뺄 수 있음
});
