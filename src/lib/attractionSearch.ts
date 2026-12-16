import type { Attraction } from "@/types/attraction";

/** 검색 결과 한 건. range는 이름에서 일치한 부분 [시작, 끝) (원래 이름 기준 글자 위치) */
export type SearchHit<A extends Attraction = Attraction> = { attraction: A; score: number; range: [number, number] | null };

const CHOSUNG = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
/** 초성 검색은 이 글자 수부터 (한 글자는 결과가 너무 많음) */
const MIN_CHOSUNG_LEN = 2;

/** 검색에서 무시하는 글자: 공백·가운뎃점·하이픈 등 기호 */
const IGNORED = /[\s·・.,\-_()[\]'"~!/]/;

/** 정규화한 문자열과, 그 각 글자가 원래 문자열의 몇 번째 글자였는지 */
function indexed(s: string, map: (ch: string) => string = (ch) => ch) {
  let text = "";
  const pos: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (IGNORED.test(ch)) continue;
    text += map(ch.toLowerCase());
    pos.push(i);
  }
  return { text, pos };
}

function chosungOf(ch: string) {
  const code = ch.charCodeAt(0);
  if (code < HANGUL_START || code > HANGUL_END) return ch;
  return CHOSUNG[Math.floor((code - HANGUL_START) / 588)];
}

/** 공백·기호를 빼고 소문자로 */
export function normalize(s: string) {
  return indexed(s).text;
}

/** 한글 음절을 초성으로 (그 외 글자는 그대로) */
export function toChosung(s: string) {
  return Array.from(s, chosungOf).join("");
}

function isChosungOnly(s: string) {
  return s.length > 0 && Array.from(s).every((ch) => CHOSUNG.includes(ch));
}

/** 이름에서 q가 처음 나오는 곳 → 점수와 원래 이름 기준 범위 */
function matchName(name: string, q: string, chosung: boolean): { score: number; range: [number, number] } | null {
  const { text, pos } = indexed(name, chosung ? chosungOf : undefined);
  const at = text.indexOf(q);
  if (at < 0) return null;
  const score = text === q ? 100 : at === 0 ? 80 : 60;
  return { score, range: [pos[at], pos[at + q.length - 1] + 1] };
}

/**
 * 명소 이름 검색. 띄어쓰기·대소문자·기호는 무시하고, 초성만 입력하면 초성으로 비교.
 * 점수: 이름 완전 일치 100 > 앞부분 일치 80 > 포함 60 > 주소 포함 30.
 * 외국어 화면에서는 한국어 이름·주소로도 찾음(같은 점수, 표시할 범위는 없음).
 * 같은 점수면 주요 명소 → 짧은 이름 → 가나다 순.
 */
export function searchAttractions<A extends Attraction & { ko?: { name: string; address?: string } }>(query: string, list: readonly A[], limit = 8, locale = "ko"): SearchHit<A>[] {
  const q = normalize(query);
  if (!q) return [];
  const chosung = isChosungOnly(q);
  if (chosung && q.length < MIN_CHOSUNG_LEN) return [];

  const hits: SearchHit<A>[] = [];
  for (const a of list) {
    const m = matchName(a.name, q, chosung);
    const ko = a.ko && matchName(a.ko.name, q, chosung);
    if (m && m.score >= (ko?.score ?? 0)) {
      hits.push({ attraction: a, score: m.score, range: m.range });
    } else if (ko) {
      hits.push({ attraction: a, score: ko.score, range: m?.range ?? null });
    } else if (!chosung && [a.address, a.ko?.address].some((x) => x && normalize(x).includes(q))) {
      hits.push({ attraction: a, score: 30, range: null });
    }
  }

  hits.sort(
    (p, r) =>
      r.score - p.score ||
      Number(!!r.attraction.featured) - Number(!!p.attraction.featured) ||
      p.attraction.name.length - r.attraction.name.length ||
      p.attraction.name.localeCompare(r.attraction.name, locale),
  );
  return hits.slice(0, limit);
}
