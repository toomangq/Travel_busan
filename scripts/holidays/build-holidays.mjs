// 공휴일 달력 만들기: npm run data:holidays  →  src/data/holidays.ts (자동 생성 파일, 직접 고치지 말 것)
//
// 1) 기본 달력 (2026~2030, 키 없이): 양력 고정 공휴일 + 설·추석 연휴 3일 + 부처님오신날 + 대체공휴일 규칙으로 계산.
//    음력 날짜(설·추석·부처님오신날)는 아래 LUNAR 표 — 계산값이라 API로 확인되기 전까지 "computed"로 표시.
//    선거일·임시공휴일은 기본 달력에 없음 (정부가 그때그때 정함).
// 2) 공식 목록으로 덮어쓰기: .env.local 의 HOLIDAY_API_KEY(없으면 TOURAPI_KEY)로 한국천문연구원 특일 정보
//    (공공데이터포털 "특일 정보" 활용 신청 필요)를 불러, 받아진 해는 API 목록으로 통째로 바꾸고 "api"로 표시.
//    대체·임시공휴일·선거일은 보통 전년도에 발표되므로 해마다 한 번 다시 돌릴 것.
import { readFileSync, writeFileSync } from "node:fs";

const YEARS = [2026, 2027, 2028, 2029, 2030];
const OUT = new URL("../../src/data/holidays.ts", import.meta.url);

/** 음력으로 정해지는 날의 양력 날짜 (설날 = 음력 1/1, 부처님오신날 = 4/8, 추석 = 8/15) */
const LUNAR = {
  2026: { seollal: "02-17", buddha: "05-24", chuseok: "09-25" },
  2027: { seollal: "02-07", buddha: "05-13", chuseok: "09-15" },
  2028: { seollal: "01-27", buddha: "05-02", chuseok: "10-03" },
  2029: { seollal: "02-13", buddha: "05-20", chuseok: "09-22" },
  2030: { seollal: "02-03", buddha: "05-09", chuseok: "09-12" },
};
const FIXED = [
  ["01-01", "1월 1일", false],
  ["03-01", "삼일절", true],
  ["05-05", "어린이날", "kids"],
  ["06-06", "현충일", false],
  ["08-15", "광복절", true],
  ["10-03", "개천절", true],
  ["10-09", "한글날", true],
  ["12-25", "기독탄신일", true],
];

const day = (s) => new Date(`${s}T00:00:00Z`);
const iso = (d) => d.toISOString().slice(0, 10);
const add = (s, n) => iso(new Date(day(s).getTime() + n * 86400000));
const dow = (s) => day(s).getUTCDay(); // 0 일 … 6 토

/** 키 없이 계산한 한 해 공휴일. 값: 이름 */
function computed(y) {
  const h = new Map();
  const put = (date, name) => h.set(date, h.has(date) ? `${h.get(date)}·${name}` : name);
  const { seollal, buddha, chuseok } = LUNAR[y];
  const periods = [
    ["설날", `${y}-${seollal}`],
    ["추석", `${y}-${chuseok}`],
  ].map(([name, d]) => ({ name, days: [add(d, -1), d, add(d, 1)] }));
  for (const p of periods) p.days.forEach((d) => put(d, `${p.name} 연휴`));
  // 설 연휴가 전년도 12/31 에 걸치는 경우는 2026~2030 에 없음
  const weekendSub = []; // 토·일과 겹치면 대체 (삼일절·광복절·개천절·한글날·부처님오신날·성탄절)
  const kids = [];
  for (const [md, name, sub] of FIXED) {
    const d = `${y}-${md}`;
    put(d, name);
    if (sub === true) weekendSub.push(d);
    if (sub === "kids") kids.push(d);
  }
  put(`${y}-${buddha}`, "부처님오신날");
  weekendSub.push(`${y}-${buddha}`);

  const base = new Set(h.keys());
  const nextFree = (from) => {
    let d = add(from, 1);
    while (h.has(d) || dow(d) === 0 || dow(d) === 6) d = add(d, 1);
    return d;
  };
  // 설·추석: 연휴가 일요일이나 다른 공휴일과 겹치면 연휴 다음 첫 평일
  for (const p of periods) {
    const clash = p.days.some((d) => dow(d) === 0 || h.get(d).includes("·"));
    if (clash) put(nextFree(p.days[2]), `대체공휴일(${p.name})`);
  }
  // 어린이날: 토·일 또는 다른 공휴일과 겹치면
  for (const d of kids) if (dow(d) === 0 || dow(d) === 6 || h.get(d).includes("·")) put(nextFree(d), "대체공휴일(어린이날)");
  // 나머지: 토·일과 겹치면
  for (const d of weekendSub) if (base.has(d) && (dow(d) === 0 || dow(d) === 6)) put(nextFree(d), `대체공휴일(${h.get(d).split("·")[0]})`);
  return h;
}

function envKey() {
  try {
    const env = readFileSync(new URL("../../.env.local", import.meta.url), "utf8");
    const get = (k) => env.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1]?.trim().replace(/^"|"$/g, "");
    return get("HOLIDAY_API_KEY") || get("TOURAPI_KEY") || "";
  } catch {
    return "";
  }
}

/** 한국천문연구원 특일 정보: 그 해 공휴일. 실패하면 null (기본 달력 유지) */
async function fromApi(y, key) {
  const url = new URL("https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo");
  url.search = new URLSearchParams({ serviceKey: key, solYear: String(y), numOfRows: "100", _type: "json" }).toString();
  try {
    const res = await fetch(url);
    const data = await res.json();
    const body = data?.response?.body;
    if (data?.response?.header?.resultCode !== "00" || !body) return { error: data?.OpenAPI_ServiceResponse?.cmmMsgHeader?.errMsg ?? `HTTP ${res.status}` };
    const items = [body.items?.item ?? []].flat().filter((i) => i.isHoliday === "Y");
    if (!items.length) return { error: "목록 없음 (아직 발표 전)" };
    const h = new Map();
    for (const i of items) {
      const s = String(i.locdate);
      const d = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
      const name = /설/.test(i.dateName) ? "설날 연휴" : /추석/.test(i.dateName) ? "추석 연휴" : i.dateName;
      h.set(d, h.has(d) ? `${h.get(d)}·${name}` : name);
    }
    return { h };
  } catch (e) {
    return { error: e.message };
  }
}

const key = envKey();
const all = new Map();
const source = {};
for (const y of YEARS) {
  let h = computed(y);
  source[y] = "computed";
  if (key) {
    const r = await fromApi(y, key);
    if (r.h) {
      // 공식 목록과 계산값 차이를 보여 줌 (음력 표 확인용)
      const diff = [...new Set([...h.keys(), ...r.h.keys()])].filter((d) => h.has(d) !== r.h.has(d)).sort();
      console.log(`${y}: API ${r.h.size}일 (계산 ${h.size}일)${diff.length ? `, 다른 날: ${diff.join(", ")}` : ", 계산과 같음"}`);
      h = r.h;
      source[y] = "api";
    } else console.log(`${y}: API 못 씀 (${r.error}) → 계산값`);
  } else console.log(`${y}: 키 없음 → 계산값`);
  for (const [d, n] of h) all.set(d, n);
}

const lines = [...all].sort(([a], [b]) => (a < b ? -1 : 1)).map(([d, n]) => `  "${d}": ${JSON.stringify(n)},`);
writeFileSync(
  OUT,
  `// 자동 생성 파일 — 직접 고치지 말 것. npm run data:holidays (scripts/holidays/build-holidays.mjs)
// computed: 고정 공휴일 + 음력 표 + 대체공휴일 규칙으로 계산 (선거일·임시공휴일 없음), api: 한국천문연구원 특일 정보
export const HOLIDAY_SOURCE: Record<number, "api" | "computed"> = ${JSON.stringify(source)};

/** 공휴일 (날짜 → 이름). 설·추석은 연휴 3일 모두 "설날 연휴"·"추석 연휴" */
export const HOLIDAYS: Record<string, string> = {
${lines.join("\n")}
};
`,
);
console.log(`→ src/data/holidays.ts (${all.size}일)`);
