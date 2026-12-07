// 카카오 로컬 API(키워드로 장소 검색)로 명소 165곳의 실제 위·경도를 조회해 캐시 파일로 저장합니다.
// 실행: node scripts/verify-locations/fetch-kakao.mjs
// 필요: .env.local 에 KAKAO_REST_API_KEY (developers.kakao.com → 내 애플리케이션 → 앱 키 → REST API 키)
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(import.meta.dirname, "kakao-results.json");
// 부산(+가덕도, 기장) 범위: 좌하단 경도,위도,우상단 경도,위도
const RECT = "128.75,34.98,129.35,35.42";

function loadKey() {
  const file = path.join(ROOT, ".env.local");
  if (!fs.existsSync(file)) throw new Error(".env.local 이 없습니다.");
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*KAKAO_REST_API_KEY\s*=\s*["']?([^"'\s]+)/);
    if (m) return m[1];
  }
  throw new Error(".env.local 에 KAKAO_REST_API_KEY 가 필요합니다.");
}

function loadAttractions() {
  const src = fs.readFileSync(path.join(ROOT, "src/data/attractions.ts"), "utf8");
  return [...src.matchAll(/\{id: "(p\d+)", name: "([^"]+)"/g)].map((m) => ({ id: m[1], name: m[2] }));
}

// 카카오에 다른 이름으로 올라가 있을 수 있는 곳 (원래 이름으로 못 찾으면 시도)
const ALIASES = {
  부산아쿠아리움: ["씨라이프 부산아쿠아리움"],
  부산엑스더스카이: ["부산엑스더스카이 엘시티"],
  "BIFF거리": ["BIFF광장"],
  "40계단 문화관광테마거리": ["40계단문화관"],
  UN평화기념관: ["유엔평화기념관"],
  UN기념공원: ["재한유엔기념공원"],
  "CGV DRIVE IN 영도": ["CGV 드라이브인 영도"],
  "롯데 프리미엄 아울렛": ["롯데프리미엄아울렛 동부산점"],
  "아난티 앳 부산 코브": ["아난티 코브"],
  "아난티 앳 부산 빌라쥬": ["빌라쥬 드 아난티"],
  "호텔롯데 시그니엘부산": ["시그니엘 부산"],
  "농심 호텔": ["호텔농심"],
  "부산커피박물관": ["부산커피박물관 커피"],
};

const norm = (s) =>
  (s ?? "")
    .replace(/\(.*?\)/g, "")
    .replace(/[\s·.,&()\-]/g, "")
    .replace(/^주/, "")
    .toLowerCase();

function similarity(a, b) {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.85;
  const grams = (s) => new Set([...Array(Math.max(0, s.length - 1))].map((_, i) => s.slice(i, i + 2)));
  const A = grams(na);
  const B = grams(nb);
  let k = 0;
  for (const g of A) if (B.has(g)) k++;
  return (2 * k) / (A.size + B.size);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(key, query) {
  const url =
    "https://dapi.kakao.com/v2/local/search/keyword.json?" + new URLSearchParams({ query, rect: RECT, size: "5" });
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `KakaoAK ${key}` } });
    if (res.status === 429) {
      await sleep(1000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`카카오 API 오류 ${res.status}: ${await res.text()}`);
    return (await res.json()).documents ?? [];
  }
  throw new Error("카카오 API 호출 한도 초과(429)");
}

const key = loadKey();
const attractions = loadAttractions();
const cache = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};

for (const a of attractions) {
  if (cache[a.id]?.name === a.name) continue;
  const queries = [...new Set([a.name, ...(ALIASES[a.name] ?? [])])];
  let best = null;
  for (const q of queries) {
    const docs = await search(key, q);
    await sleep(80);
    for (const d of docs) {
      const score = Math.max(similarity(a.name, d.place_name), similarity(q, d.place_name));
      if (!best || score > best.score) {
        best = {
          score,
          title: d.place_name,
          category: d.category_name,
          address: d.address_name,
          roadAddress: d.road_address_name,
          lng: Number(d.x),
          lat: Number(d.y),
          query: q,
        };
      }
    }
    if (best && best.score >= 0.85) break;
  }
  cache[a.id] = { name: a.name, result: best };
  console.log(`${a.id} ${a.name} → ${best ? `${best.title} (${best.score.toFixed(2)}) ${best.roadAddress || best.address}` : "없음"}`);
  fs.writeFileSync(OUT, JSON.stringify(cache, null, 1));
}
console.log(`완료: ${OUT}`);
