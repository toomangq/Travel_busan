/**
 * 휴무일 판단 (순수 함수): 명소 휴무 글자(visitDurations 의 closed) + 날짜 → 그날 휴무인지.
 * 글자를 규칙으로 읽음: 매주 X요일, 매월 N째 X요일, "월요일이 공휴일이면 다음날", 1월 1일, 설·추석(당일·전날·연휴), 법정공휴일.
 * 설·추석 연휴 3일은 박물관·문화공간(사용자 결정)이면 글자에 없어도 "휴무일 수 있음".
 * 공휴일: src/data/holidays.ts (npm run data:holidays). 확인: npm run check:closures
 */

export type ClosureLevel = "closed" | "maybe";
/** 이유를 다른 언어로 보여 주기 위한 값 (localizer.ts 의 closure). holiday 는 한국어 공휴일 이름 */
export type ClosureCode = { kind: "weekly" | "monthly" | "moved" | "newYear" | "holiday" | "lunar" | "lunarMaybe"; day?: number; nth?: number; holiday?: string; partial?: true };
/** reason 은 한국어 설명 (확인 스크립트용). 화면에는 code 로 만든 문구를 씀 */
export type Closure = { level: ClosureLevel; reason: string; code: ClosureCode };

const DAYS = "일월화수목금토";
const NTH: Record<string, number> = { 첫째: 1, 둘째: 2, 셋째: 3, 넷째: 4, 다섯째: 5 };
/** 설·추석 연휴에 문을 닫을 수 있는 실내 관람 시설 분류 */
export const HOLIDAY_SENSITIVE = new Set(["museums", "culture-spaces"]);

type Rule = {
  weekly: number[];
  monthly: { nth: number[]; day: number }[];
  /** 정기 휴무일이 공휴일이면: next = 그날은 열고 다음 날(평일·비공휴일) 휴무, open = 그날 열기, 없으면 그대로 휴무 */
  onHoliday?: "next" | "open";
  newYear: boolean;
  /** 설·추석: eve = 전날+당일, day = 당일, all = 연휴 3일 */
  lunar?: "eve" | "day" | "all";
  publicHolidays: boolean;
  /** 법정공휴일 휴무지만 여는 날 (예: "단, 3·1절과 광복절은 개관") */
  openHolidays: string[];
  /** 시설 일부만 휴무 (예: 공원은 무휴, 케이블카만 월요일) → maybe */
  partial: boolean;
  alwaysOpen: boolean;
};

const ymd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(ymd(s).getTime() + n * 86400000));

const parseCache = new Map<string, Rule>();
/** 휴무 글자 → 규칙 */
export function parseClosed(text: string): Rule {
  const hit = parseCache.get(text);
  if (hit) return hit;
  const t = text.replace(/\s+/g, " ");
  // 괄호 안의 "월요일이 법정공휴일이면 다음 날"은 공휴일마다 쉰다는 뜻이 아님
  const outside = t.replace(/\([^)]*\)/g, "");
  const exception = t.match(/단,? ([^)]*)[은는] 개관/)?.[1] ?? "";
  const rule: Rule = { weekly: [], monthly: [], newYear: /1월\s*1일/.test(t), publicHolidays: /법정\s*공휴일/.test(outside), openHolidays: [/3·1절|삼일절/.test(exception) && "삼일절", /광복절/.test(exception) && "광복절"].filter((x) => x !== false), partial: false, alwaysOpen: false };
  // 매주 월요일~목요일 / 매주 토요일, 일요일 / 매주 월요일
  for (const m of t.matchAll(/매주 ([월화수목금토일]요일(?:\s*[~,·]\s*[월화수목금토일]요일)*)/g)) {
    const range = m[1].match(/([월화수목금토일])요일\s*~\s*([월화수목금토일])요일/);
    if (range) {
      for (let i = DAYS.indexOf(range[1]); ; i = (i + 1) % 7) {
        rule.weekly.push(i);
        if (i === DAYS.indexOf(range[2])) break;
      }
    } else for (const d of m[1].matchAll(/([월화수목금토일])요일/g)) rule.weekly.push(DAYS.indexOf(d[1]));
  }
  // 매월(매달) 첫째, 셋째 월요일
  for (const m of t.matchAll(/매[월달] ((?:(?:첫째|둘째|셋째|넷째|다섯째)\s*,?\s*)+)([월화수목금토일])요일/g)) {
    rule.monthly.push({ nth: [...m[1].matchAll(/첫째|둘째|셋째|넷째|다섯째/g)].map((x) => NTH[x[0]]), day: DAYS.indexOf(m[2]) });
  }
  if (/공휴일/.test(t) && /다음\s*(날|평일)/.test(t)) rule.onHoliday = "next";
  else if (/공휴일인 경우 정상/.test(t)) rule.onHoliday = "open";
  // (?<!시)설: "시설별 상이"를 설날로 읽지 않게
  if (/명절/.test(t) || /((?<!시)설|추석)[^/]*연휴/.test(t)) rule.lunar = "all";
  else if (/전날/.test(t) && /((?<!시)설|추석)/.test(t)) rule.lunar = "eve";
  else if (/((?<!시)설|추석)/.test(t)) rule.lunar = "day";
  // "연중무휴※ … 매주 월요일 휴무", "- 공원 : 연중무휴- 케이블카 : 매주 월요일" → 일부 시설만
  rule.alwaysOpen = /연중무휴/.test(t);
  rule.partial = rule.alwaysOpen && (rule.weekly.length > 0 || rule.monthly.length > 0);
  parseCache.set(text, rule);
  return rule;
}

/** 날짜(YYYY-MM-DD) 그날 쉬는지. 모르면 null */
export function closureOn(info: { closed?: string; category?: string }, date: string, holidays: Record<string, string>): Closure | null {
  const rule = info.closed ? parseClosed(info.closed) : null;
  const dow = ymd(date).getUTCDay();
  const holiday = holidays[date];
  const lunarName = holiday?.match(/(설날|추석) 연휴/)?.[1];
  const label = (d: number) => `${DAYS[d]}요일 휴무`;

  if (rule) {
    const regular = (s: string) => {
      const w = ymd(s).getUTCDay();
      const nth = Math.ceil(ymd(s).getUTCDate() / 7);
      return rule.weekly.includes(w) || rule.monthly.some((m) => m.day === w && m.nth.includes(nth));
    };
    if (regular(date)) {
      const monthly = rule.monthly.some((m) => m.day === dow) && !rule.weekly.includes(dow);
      const nth = Math.ceil(ymd(date).getUTCDate() / 7);
      const reason = monthly ? `매월 ${nth}째 ${label(dow)}` : label(dow);
      const code: ClosureCode = monthly ? { kind: "monthly", day: dow, nth } : { kind: "weekly", day: dow };
      if (rule.partial) return { level: "maybe", reason: `일부 시설 ${reason}`, code: { ...code, partial: true } };
      if (!holiday || !rule.onHoliday) return { level: "closed", reason, code };
      // 공휴일이면 열고(다음 날로 미룸) 또는 그냥 엶
    }
    // 바로 앞 정기 휴무일이 공휴일이라 오늘로 미뤄졌는지 (공휴일이 이어지면 그다음 평일)
    if (rule.onHoliday === "next" && !holiday && !rule.partial) {
      for (let back = 1; back <= 5; back++) {
        const prev = addDays(date, -back);
        if (!holidays[prev]) break;
        if (regular(prev)) return { level: "closed", reason: `${label(ymd(prev).getUTCDay())}이 공휴일이라 다음 날 휴무`, code: { kind: "moved", day: ymd(prev).getUTCDay() } };
      }
    }
    if (rule.newYear && date.endsWith("-01-01")) return { level: "closed", reason: "1월 1일 휴무", code: { kind: "newYear" } };
    if (rule.publicHolidays && holiday && !rule.openHolidays.includes(holiday)) return { level: "closed", reason: `공휴일(${holiday}) 휴무`, code: { kind: "holiday", holiday } };
    if (lunarName && rule.lunar) {
      // 연휴 몇째 날인지 (0 전날, 1 당일, 2 다음날)
      const tag = `${lunarName} 연휴`;
      let pos = 0;
      while (pos < 3 && holidays[addDays(date, -(pos + 1))]?.includes(tag)) pos++;
      if (rule.lunar === "all" || (rule.lunar === "eve" && pos <= 1) || (rule.lunar === "day" && pos === 1))
        return { level: "closed", reason: `${lunarName} 휴무`, code: { kind: "lunar", holiday: lunarName } };
    }
  }
  // 박물관·문화공간은 설·추석 연휴에 쉴 수 있음 (연중무휴라고 적힌 곳 제외)
  if (lunarName && info.category && HOLIDAY_SENSITIVE.has(info.category) && !rule?.alwaysOpen) return { level: "maybe", reason: `${lunarName} 연휴 휴무일 수 있음`, code: { kind: "lunarMaybe", holiday: lunarName } };
  return null;
}
