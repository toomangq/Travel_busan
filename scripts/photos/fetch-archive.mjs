// 부산관광아카이브(visitbusan.net/archive, 부산관광공사)에서 고른 사진을 내려받습니다.
// 자동 검색(fetch-photos.mjs)으로 못 찾은 명소를 눈으로 골라 PICKS 에 적어 둔 것.
// 공공누리 제1유형(출처표시)인지 내려받을 때마다 확인하고, 아니면 받지 않습니다.
// 실행: node scripts/photos/fetch-archive.mjs   → 이어서 node scripts/photos/fetch-photos.mjs --only 없음 --skip-wiki (엑셀 '사진 출처' 채우기 + 앱 반영)
// 이미 사진이 있는 명소는 건너뜀 (바꾸려면 사진 파일을 먼저 지울 것)
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { PHOTO_DIR, PHOTO_EXTS, ROOT, photoBase } from "../excel/schema.mjs";

/** 명소 id → 아카이브 자료 번호 */
const PICKS = {
  p012: "METADATA004421", // APEC나루공원
  p028: "METADATA011947", // BIFF거리
  p029: "METADATA004286", // 아미산전망대
  p031: "METADATA016557", // 황령산봉수대
  p035: "METADATA007607", // 오시리아 해안산책로 전경
  p052: "METADATA017834", // 송도용궁구름다리
  p075: "METADATA006202", // 사상인디스테이션
  p082: "METADATA001097", // 봉산마을
  p083: "METADATA000044", // 다대포 바다누리길
  p098: "METADATA004319", // 부전시장
  p110: "METADATA001337", // 태종대 자동차극장
  p130: "METADATA004265", // 유엔평화기념관
  p147: "METADATA014011", // 아난티 앳 부산 빌라쥬 엘피크리스탈 (같은 단지)
  p168: "METADATA005496", // 오랑대
  p169: "METADATA013411", // 흰여울전망대
};
const SITE = "https://visitbusan.net";
const CACHE = path.join(import.meta.dirname, "photo-results.json");
const UA = { headers: { "User-Agent": "TravelBusanPhotoFetcher/1.0 (local build script)" } };
const { ATTRACTIONS } = await import(pathToFileURL(path.join(ROOT, "src/data/attractions.ts")).href);
const cache = JSON.parse(fs.readFileSync(CACHE, "utf8"));

for (const [id, dataSid] of Object.entries(PICKS)) {
  const a = ATTRACTIONS.find((x) => x.id === id);
  if (!a) throw new Error(`${id}: 앱에 없는 명소`);
  const base = photoBase(a.name);
  if (PHOTO_EXTS.some((e) => fs.existsSync(path.join(PHOTO_DIR, base + e)))) continue;
  const page = `${SITE}/archive/dataSearch/view.nm?dataSid=${dataSid}`;
  const html = await (await fetch(page, UA)).text();
  const body = html.slice(Math.max(0, html.indexOf('id="thumbnail"') - 200));
  const type = body.match(/공공누리 제(\d)유형/)?.[1];
  const src = body.match(/id="thumbnail" src="([^"]+)"/)?.[1];
  if (type !== "1" || !src) {
    console.log(`${a.name}: 받지 않음 (공공누리 유형 ${type ?? "표시 없음"})`);
    continue;
  }
  const res = await fetch(SITE + src, UA);
  if (!res.ok) throw new Error(`${a.name}: 내려받기 실패 ${res.status}`);
  const buf = await sharp(Buffer.from(await res.arrayBuffer())).flatten({ background: "#fff" }).resize({ width: 1000, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  fs.writeFileSync(path.join(PHOTO_DIR, `${base}.jpg`), buf);
  cache[id] = {
    name: a.name,
    source: "archive",
    file: `${base}.jpg`,
    credit: "부산관광공사 부산관광아카이브 (공공누리 제1유형)",
    match: html.match(/<title>([^<]*)/)?.[1].split(">").pop().trim(),
    url: SITE + src,
    page,
    sha1: crypto.createHash("sha1").update(buf).digest("hex"),
  };
  fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  console.log(`${a.name}: ${cache[id].match} (${Math.round(buf.length / 1024)}KB)`);
  await new Promise((r) => setTimeout(r, 800));
}
