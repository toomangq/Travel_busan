// 내 일정(저장한 일정) 로직 확인: npm run check:saved-plans
import assert from "node:assert/strict";
import { test } from "node:test";
import { mainAnchor, parsePlan } from "../src/lib/planEdit.ts";
import { routeOwnedItems } from "../src/lib/routeStorage.ts";
import { NAME_MAX, SAVED_MAX, addSaved, defaultName, overwriteSaved, parseSaved, removeSaved, renameSaved } from "../src/lib/savedPlans.ts";

const ROUTES = new Set(["r1"]);
const place = { id: "tour:1", name: "식당", type: "음식점", address: "부산 중구", lat: 35.1, lng: 129.03 };
const snap = (over = {}) => ({
  plan: { v: 1, intensity: "normal", mode: "transit", days: [["p038", "route:r1"], ["tour:1"]], anchors: ["", "중구", ""], startDate: "2027-03-01", createdAt: 1, ...over },
  items: [{ id: "p038", addedAt: 10 }, { id: "p041", addedAt: 11 }, { id: "tour:1", addedAt: 12, place }],
  routes: { v: 1, checked: ["r1"], added: { r1: [{ id: "p041", at: 11 }] } },
});
const roundTrip = (list, ...a) => parseSaved(JSON.stringify({ v: 1, plans: list }), ROUTES, ...a);

test("저장 → 불러오기: 날짜·숙소·지도에 없는 곳·루트 기록이 그대로", () => {
  const [s] = roundTrip(addSaved([], "a", "봄 여행", snap(), 5));
  assert.deepEqual(s, { ...snap(), id: "a", name: "봄 여행", savedAt: 5 });
  // 되돌린 버킷에서도 루트가 담은 곳이 루트 것으로 남음 (담은 시각이 같아야 함)
  assert.deepEqual([...routeOwnedItems(s.routes, new Map(s.items.map((i) => [i.id, i.addedAt])))], [["r1", ["p041"]]]);
});

test(`${SAVED_MAX}개까지만, 가득 차도 덮어쓰기는 가능`, () => {
  let list = [];
  for (let i = 0; i < 5; i++) list = addSaved(list, `s${i}`, `일정 ${i}`, snap());
  assert.equal(list.length, 5);
  assert.equal(addSaved(list, "s5", "여섯째", snap()), null);
  const over = overwriteSaved(list, "s2", "바꾼 일정", snap({ mode: "car" }), 99);
  assert.equal(over.length, 5);
  assert.deepEqual([over[2].id, over[2].name, over[2].plan.mode, over[2].savedAt], ["s2", "바꾼 일정", "car", 99]);
  assert.deepEqual(over.filter((_, i) => i !== 2), list.filter((_, i) => i !== 2));
  assert.equal(addSaved(removeSaved(over, "s0"), "s5", "여섯째", snap()).length, 5);
  assert.equal(overwriteSaved(list, "없음", "x", snap()), null);
});

test("이름: 기본 이름·겹침·빈 이름·길이", () => {
  assert.equal(defaultName(3, []), "부산 2박 3일");
  assert.equal(defaultName(1, []), "부산 당일 여행");
  assert.equal(defaultName(3, ["부산 2박 3일", "부산 2박 3일 (2)"]), "부산 2박 3일 (3)");
  const list = addSaved([], "a", "  ", snap());
  assert.equal(list[0].name, "부산 1박 2일");
  assert.equal(addSaved(list, "b", "부산 1박 2일", snap())[1].name, "부산 1박 2일 (2)");
  assert.equal(defaultName(3, ["부산 2박 3일"]), "부산 2박 3일 (2)");
  const two = addSaved(list, "b", "부산 1박 2일", snap());
  assert.equal(addSaved(two, "c", "부산 1박 2일 (2)", snap())[2].name, "부산 1박 2일 (3)");
  const long = "가".repeat(NAME_MAX);
  assert.equal(addSaved(addSaved([], "a", long, snap()), "b", long, snap())[1].name.length, NAME_MAX);
  assert.equal(renameSaved(list, "a", " 새 이름 ")[0].name, "새 이름");
  assert.equal(renameSaved(list, "a", " ")[0].name, "부산 1박 2일");
  assert.equal(renameSaved(list, "a", "가".repeat(50))[0].name.length, NAME_MAX);
});

test("편집 일정의 savedId: 새로고침해도 남고, 저장본 안에는 안 들어감", () => {
  assert.equal(parsePlan(snap({ savedId: "a" }).plan).savedId, "a");
  assert.ok(!("savedId" in parsePlan(snap({ savedId: 3 }).plan)));
  assert.ok(!("savedId" in addSaved([], "a", "x", snap({ savedId: "old" }))[0].plan));
});

test("깨진 값: 그 항목만 버리고 나머지는 살림", () => {
  const [good] = addSaved([], "a", "x", snap());
  for (const raw of [null, "", "{", "null", "[]", '{"v":2,"plans":[]}', '{"v":1}']) assert.deepEqual(parseSaved(raw, ROUTES), []);
  const list = roundTrip([null, 3, { ...good, id: "b", plan: { v: 1 } }, good, { ...good }, { ...good, id: "c", items: "x", routes: null }]);
  assert.deepEqual(list.map((s) => s.id), ["a", "c"]);
  assert.deepEqual([list[1].items, list[1].routes.checked], [[], []]);
  // 없어진 루트·모르는 숙소
  assert.deepEqual(parseSaved(JSON.stringify({ v: 1, plans: [good] }), new Set())[0].routes.checked, []);
  assert.deepEqual(roundTrip([good], () => false)[0].plan.anchors, ["", "", ""]);
});

test("가장 많이 묵은 숙소", () => {
  assert.equal(mainAnchor(snap({ anchors: ["중구", "해운대구", "해운대구"] }).plan), "해운대구");
  assert.equal(mainAnchor(snap({ anchors: ["", "", ""] }).plan), "");
});
