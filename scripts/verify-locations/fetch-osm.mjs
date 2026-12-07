// OpenStreetMap(Nominatim)으로 명소 165곳의 실제 위·경도를 조회해 캐시 파일로 저장합니다. 키 불필요.
// 실행: node scripts/verify-locations/fetch-osm.mjs
// Nominatim 이용 규칙: 초당 1건 이하, 앱을 식별하는 User-Agent, 결과 캐시
// https://operations.osmfoundation.org/policies/nominatim/
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(import.meta.dirname, "osm-results.json");
const UA = "travel-busan-location-check/1.0";
// 부산(+가덕도, 기장) 범위
const VIEWBOX = "128.75,35.42,129.35,34.98";

// OSM 에 다른 이름으로 올라가 있는 곳
const ALIASES = {
  부산아쿠아리움: ["씨라이프 부산아쿠아리움", "SEA LIFE 부산아쿠아리움"],
  부산엑스더스카이: ["부산 엑스더스카이", "BUSAN X the SKY", "엘시티 랜드마크타워"],
  누리마루APEC하우스: ["누리마루 APEC 하우스", "누리마루"],
  "해운대 블루라인파크": ["블루라인파크", "미포정거장"],
  "롯데월드 어드벤처 부산": ["롯데월드 어드벤처 부산", "롯데월드"],
  "BIFF거리": ["BIFF광장", "비프광장"],
  "40계단 문화관광테마거리": ["40계단"],
  UN기념공원: ["재한유엔기념공원", "유엔기념공원"],
  UN평화기념관: ["유엔평화기념관"],
  "다대포 꿈의 낙조분수": ["꿈의 낙조분수"],
  오륙도스카이워크: ["오륙도 스카이워크"],
  광안대교: ["광안대교"],
  동래온천: ["허심청", "동래온천"],
  가덕도: ["가덕도"],
  "오시리아 관광단지": ["오시리아"],
  "CGV DRIVE IN 영도": ["CGV 드라이브 인 영도", "태종대 자동차극장"],
  "그랜드조선 부산": ["그랜드 조선 부산"],
  "웨스틴 조선 부산": ["웨스틴조선부산", "웨스틴 조선"],
  "시그니엘부산": ["시그니엘 부산"],
  "파크 하얏트 부산": ["파크하얏트 부산"],
  "아난티 앳 부산 코브": ["아난티 코브"],
  "아난티 앳 부산 빌라쥬": ["아난티 빌라쥬"],
  "롯데 프리미엄 아울렛": ["롯데프리미엄아울렛 동부산점", "롯데몰 동부산점"],
  "부산어린이대공원": ["어린이대공원"],
  "수영만요트경기장": ["수영만 요트경기장", "요트경기장"],
  "국립부산과학관": ["국립부산과학관"],
  "부산시민공원": ["부산시민공원"],
};

function loadAttractions() {
  const src = fs.readFileSync(path.join(ROOT, "src/data/attractions.ts"), "utf8");
  return [...src.matchAll(/\{id: "(p\d+)", name: "([^"]+)"/g)].map((m) => ({ id: m[1], name: m[2] }));
}

const norm = (s) =>
  (s ?? "")
    .replace(/\(.*?\)/g, "")
    .replace(/[\s·.,&()\-]/g, "")
    .replace(/^(주)/, "")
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
let last = 0;

async function search(q) {
  const wait = 1100 - (Date.now() - last);
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const url =
    "https://nominatim.openstreetmap.org/search?" +
    new URLSearchParams({
      q,
      format: "jsonv2",
      countrycodes: "kr",
      viewbox: VIEWBOX,
      bounded: "1",
      namedetails: "1",
      addressdetails: "0",
      limit: "5",
      "accept-language": "ko",
    });
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`Nominatim 오류 ${res.status}`);
  return res.json();
}

const attractions = loadAttractions();
const cache = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};

for (const a of attractions) {
  if (cache[a.id]?.name === a.name) continue;
  const queries = [...new Set([a.name, ...(ALIASES[a.name] ?? [])])];
  let best = null;
  for (const q of queries) {
    const items = await search(q);
    for (const it of items) {
      const names = Object.entries(it.namedetails ?? {})
        .filter(([k]) => k === "name" || k.startsWith("name:ko") || k.startsWith("alt_name") || k.startsWith("official_name"))
        .map(([, v]) => v);
      const title = it.namedetails?.["name:ko"] ?? it.namedetails?.name ?? it.name;
      const score = Math.max(similarity(a.name, title), ...names.map((n) => similarity(q, n)), ...names.map((n) => similarity(a.name, n)));
      if (!best || score > best.score) {
        best = {
          score,
          title,
          category: `${it.category}/${it.type}`,
          address: it.display_name,
          lat: Number(it.lat),
          lng: Number(it.lon),
          query: q,
        };
      }
    }
    if (best && best.score >= 0.85) break;
  }
  cache[a.id] = { name: a.name, result: best };
  console.log(`${a.id} ${a.name} → ${best ? `${best.title} (${best.score.toFixed(2)}) ${best.category}` : "없음"}`);
  fs.writeFileSync(OUT, JSON.stringify(cache, null, 1));
}
console.log(`완료: ${OUT}`);
