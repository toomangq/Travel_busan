// 네이버 검색 API(지역)로 명소 165곳의 실제 위·경도를 조회해 캐시 파일로 저장합니다.
// 실행: node scripts/verify-locations/fetch-naver.mjs
// 필요: .env.local 에 NAVER_CLIENT_ID, NAVER_CLIENT_SECRET (developers.naver.com 검색 API)
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(import.meta.dirname, "naver-results.json");

function loadEnv() {
  const file = path.join(ROOT, ".env.local");
  if (!fs.existsSync(file)) throw new Error(".env.local 이 없습니다.");
  const env = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  if (!env.NAVER_CLIENT_ID || !env.NAVER_CLIENT_SECRET) {
    throw new Error(".env.local 에 NAVER_CLIENT_ID / NAVER_CLIENT_SECRET 이 필요합니다.");
  }
  return env;
}

function loadAttractions() {
  const src = fs.readFileSync(path.join(ROOT, "src/data/attractions.ts"), "utf8");
  return [...src.matchAll(/\{id: "(p\d+)", name: "([^"]+)", category: "([^"]+)"/g)].map((m) => ({
    id: m[1],
    name: m[2],
    category: m[3],
  }));
}

const norm = (s) =>
  s
    .replace(/<\/?b>/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/[\s·.,&()\-]/g, "")
    .toLowerCase();

/** 이름 유사도: 공통 2글자 조각 비율 */
function similarity(a, b) {
  const grams = (s) => new Set([...Array(Math.max(0, s.length - 1))].map((_, i) => s.slice(i, i + 2)));
  const A = grams(norm(a));
  const B = grams(norm(b));
  if (!A.size || !B.size) return norm(a) === norm(b) ? 1 : 0;
  let k = 0;
  for (const g of A) if (B.has(g)) k++;
  return (2 * k) / (A.size + B.size);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search(env, query) {
  const url = `https://openapi.naver.com/v1/search/local.json?query=${encodeURIComponent(query)}&display=5`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      headers: { "X-Naver-Client-Id": env.NAVER_CLIENT_ID, "X-Naver-Client-Secret": env.NAVER_CLIENT_SECRET },
    });
    if (res.status === 429) {
      await sleep(1000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`네이버 API 오류 ${res.status}: ${await res.text()}`);
    return (await res.json()).items ?? [];
  }
  throw new Error("네이버 API 호출 한도 초과(429)");
}

const env = loadEnv();
const attractions = loadAttractions();
const cache = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};

for (const a of attractions) {
  if (cache[a.id]?.name === a.name) continue;
  const queries = [`부산 ${a.name}`, a.name];
  let best = null;
  for (const q of queries) {
    const items = await search(env, q);
    await sleep(120);
    for (const it of items) {
      const inBusan = /부산|기장/.test(`${it.address} ${it.roadAddress}`);
      const score = similarity(a.name, it.title) + (inBusan ? 0.3 : -1);
      if (!best || score > best.score) {
        best = {
          score,
          title: it.title.replace(/<\/?b>/g, ""),
          category: it.category,
          address: it.address,
          roadAddress: it.roadAddress,
          // 지역 검색 API의 mapx/mapy 는 WGS84 경·위도 x 10^7
          lng: Number(it.mapx) / 1e7,
          lat: Number(it.mapy) / 1e7,
          query: q,
        };
      }
    }
    if (best && best.score >= 1.0) break;
  }
  cache[a.id] = { name: a.name, result: best };
  console.log(`${a.id} ${a.name} → ${best ? `${best.title} (${best.score.toFixed(2)}) ${best.roadAddress || best.address}` : "없음"}`);
  fs.writeFileSync(OUT, JSON.stringify(cache, null, 1));
}
console.log(`완료: ${OUT}`);
