// 휴무일 판단 확인: npm run check:closures (실제 휴무 글자 + 공휴일 달력)
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTRACTIONS } from "../src/data/attractions.ts";
import { HOLIDAYS } from "../src/data/holidays.ts";
import { VISIT_DURATIONS } from "../src/data/visitDurations.ts";
import { closureOn, parseClosed } from "../src/lib/closures.ts";

const on = (closed, date, category) => closureOn({ closed, category }, date, HOLIDAYS);

test("매주·매월 요일", () => {
  assert.equal(on("매주 월요일", "2027-03-08")?.level, "closed"); // 월
  assert.equal(on("매주 월요일", "2027-03-09"), null);
  assert.deepEqual(parseClosed("매주 월요일~목요일").weekly, [1, 2, 3, 4]);
  assert.deepEqual(parseClosed("매주 토요일, 일요일").weekly, [6, 0]);
  assert.equal(on("매월 첫째, 셋째 월요일", "2027-03-15")?.level, "closed");
  assert.equal(on("매월 첫째, 셋째 월요일", "2027-03-08"), null);
});

test("월요일이 공휴일이면 다음 날", () => {
  const t = "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음날 휴관) / 1월 1일";
  assert.equal(on(t, "2027-10-04"), null); // 개천절 대체공휴일(월) → 엶
  assert.equal(on(t, "2027-10-05")?.level, "closed"); // 화 휴관
  assert.equal(on(t, "2027-01-01")?.level, "closed");
  assert.equal(on("매주 월요일(단, 월요일이 공휴일인 경우 정상 개관) / 설·추석 연휴", "2027-10-04"), null);
  assert.equal(on("매주 월요일(단, 월요일이 공휴일인 경우 정상 개관) / 설·추석 연휴", "2027-10-05"), null);
  assert.equal(on("매주 월요일", "2027-10-04")?.level, "closed"); // 예외 없으면 그대로
});

test("설·추석", () => {
  // 2027 설: 2/6 전날 · 2/7 당일 · 2/8 다음날
  assert.equal(on("설·추석 당일", "2027-02-07")?.level, "closed");
  assert.equal(on("설·추석 당일", "2027-02-06"), null);
  assert.equal(on("매주 월요일 / 1월 1일 / 설∙추석 전날 및 당일", "2027-02-06")?.level, "closed");
  assert.equal(on("명절", "2027-02-08")?.level, "closed");
  // 박물관은 글자에 없어도 연휴 3일 "휴무일 수 있음", 연중무휴면 아님
  assert.equal(on("매주 월요일", "2027-09-14", "museums")?.level, "maybe");
  assert.equal(on("연중무휴", "2027-09-14", "museums"), null);
  assert.equal(on(undefined, "2027-09-15", "culture-spaces")?.level, "maybe");
  assert.equal(on(undefined, "2027-09-15", "beaches"), null);
});

test("일부 시설·연중무휴·법정공휴일", () => {
  assert.equal(on("- 공원 : 연중무휴- 케이블카 : 매주 월요일", "2027-03-08")?.level, "maybe");
  assert.equal(on("연중무휴", "2027-03-08"), null);
  assert.equal(on("매주 월요일 / 법정공휴일 / 개교기념일", "2027-08-16")?.level, "closed");
  // 괄호 안의 "월요일이 법정공휴일이면"은 공휴일마다 쉰다는 뜻이 아님
  const moved = "매주 월요일(단, 월요일이 법정공휴일인 경우 다음날 휴관) / 1월 1일";
  assert.equal(on(moved, "2026-12-25"), null);
  assert.equal(on(moved, "2026-10-05"), null);
  assert.equal(on(moved, "2026-10-06")?.level, "closed");
  const except = "매주 월요일 / 설·추석 연휴 / 법정공휴일 (단, 3·1절과 광복절은 개관)";
  assert.equal(on(except, "2026-12-25")?.level, "closed");
  assert.equal(on(except, "2027-08-15"), null);
  assert.equal(on(except, "2026-03-01"), null);
  assert.equal(on("※ 시설별 상이하므로 홈페이지 참고", "2027-02-07"), null);
});

test("실제 데이터: 요일 규칙 40곳 안팎을 읽고, 오류 없이 2026~2030 모든 날 계산", () => {
  const withRule = Object.values(VISIT_DURATIONS).filter((v) => v.closed && (parseClosed(v.closed).weekly.length || parseClosed(v.closed).monthly.length));
  console.log(`  요일 규칙을 읽은 곳: ${withRule.length}`);
  assert.ok(withRule.length >= 38, String(withRule.length));
  const cat = new Map(ATTRACTIONS.map((a) => [a.id, a.category]));
  let count = 0;
  for (let t = Date.UTC(2026, 0, 1); t <= Date.UTC(2030, 11, 31); t += 86400000) {
    const d = new Date(t).toISOString().slice(0, 10);
    for (const [id, v] of Object.entries(VISIT_DURATIONS)) if (closureOn({ closed: v.closed, category: cat.get(id) }, d, HOLIDAYS)) count++;
  }
  console.log(`  2026~2030 휴무(가능) 명소·날 수: ${count}`);
});
