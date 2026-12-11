// 명소 검색 로직 확인: node scripts/check-search.mjs
// (Node 22.18+ 의 TypeScript 실행 지원으로 src 의 .ts 파일을 그대로 불러옴)
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTRACTIONS } from "../src/data/attractions.ts";
import { normalize, searchAttractions, toChosung } from "../src/lib/attractionSearch.ts";

const names = (q, limit) => searchAttractions(q, ATTRACTIONS, limit).map((h) => h.attraction.name);

test("정규화·초성 변환", () => {
  assert.equal(normalize(" APEC 나루·공원 "), "apec나루공원");
  assert.equal(toChosung("감천문화마을"), "ㄱㅊㅁㅎㅁㅇ");
});

test("해운대: 이름이 해운대로 시작하는 곳이 앞에", () => {
  const hits = searchAttractions("해운대", ATTRACTIONS);
  assert.ok(hits.length > 0);
  assert.ok(hits.every((h) => h.score >= 30));
  const firstNonPrefix = hits.findIndex((h) => h.score < 80);
  const lastPrefix = hits.findLastIndex((h) => h.score >= 80);
  assert.ok(firstNonPrefix === -1 || lastPrefix < firstNonPrefix);
  assert.ok(hits[0].attraction.name.startsWith("해운대"));
});

test("띄어쓰기·대소문자 무시", () => {
  assert.equal(names("apec나루")[0], "APEC 나루공원");
  assert.equal(names("APEC 나루")[0], "APEC 나루공원");
});

test("일치 범위는 원래 이름 기준", () => {
  const [hit] = searchAttractions("apec나루", ATTRACTIONS);
  assert.deepEqual(hit.range, [0, 7]); // "APEC 나루"
});

test("초성 검색", () => {
  assert.ok(names("ㄱㅊㅁㅎ").includes("감천문화마을"));
  assert.deepEqual(names("ㄱ"), []); // 한 글자 초성은 검색 안 함
});

test("주소 일치는 이름 일치 뒤에", () => {
  const hits = searchAttractions("기장", ATTRACTIONS, 200);
  const addr = hits.filter((h) => h.score === 30);
  assert.ok(addr.length > 0, "주소로만 걸린 명소가 있어야 함");
  assert.ok(addr.every((h) => !h.attraction.name.includes("기장")));
  assert.ok(hits.findIndex((h) => h.score === 30) > hits.findLastIndex((h) => h.score > 30));
});

test("결과 없음·빈 검색어", () => {
  assert.deepEqual(names("zzzz"), []);
  assert.deepEqual(names("   "), []);
});

test("결과는 최대 8개", () => {
  assert.ok(names("공원").length <= 8);
});
