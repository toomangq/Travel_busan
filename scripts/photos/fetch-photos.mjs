// 명소 대표 사진을 찾아 public/images/attractions/<명소 이름>.<확장자> 로 내려받고,
// 엑셀(data/attractions.xlsx)의 '사진 출처' 칸을 채운 뒤 앱 데이터에 반영합니다.
// 실행: node scripts/photos/fetch-photos.mjs [--only 이름,이름] [--skip-wiki]
//
// 출처 (무료로 써도 되는 사진만)
//  1) 한국관광공사 관광정보 API(TourAPI, 공공누리) — .env.local 의 TOURAPI_KEY 가 있을 때
//  2) 위키미디어 공용(자유 라이선스) — 한국어 위키백과 문서의 대표 사진
//
// photo-results.json 에서 wikiRejected: true 인 곳은 위키 사진이 엉뚱해서 뺀 곳 (다시 받지 않음)
// 이미 있는 사진 파일은 이 스크립트가 받은 그대로일 때만 바꿈 (직접 바꿔 넣은 사진은 건드리지 않음)
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import ExcelJS from "exceljs";
import { COLUMNS, MAIN_SHEET, PHOTO_DIR, PHOTO_EXTS, ROOT, XLSX_PATH, photoBase } from "../excel/schema.mjs";

const CACHE = path.join(import.meta.dirname, "photo-results.json");
const UA = "TravelBusanPhotoFetcher/1.0 (local build script)";
const argv = process.argv.slice(2);
const only = argv.includes("--only") ? new Set(argv[argv.indexOf("--only") + 1].split(",")) : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function envKey(name) {
  const file = path.join(ROOT, ".env.local");
  if (!fs.existsSync(file)) return null;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(new RegExp(`^\\s*${name}\\s*=\\s*["']?([^"'\\s]+)`));
    if (m) return m[1];
  }
  return null;
}
const TOUR_KEY = ((k) => (k?.includes("%") ? decodeURIComponent(k) : k))(envKey("TOURAPI_KEY")); // Encoding 키를 넣어도 동작

const norm = (s) => (s ?? "").replace(/\(.*?\)|<[^>]+>/g, "").replace(/[\s·.,&()\-_]/g, "").toLowerCase();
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
  return (2 * k) / (A.size + B.size || 1);
}

async function getJson(url, headers = {}) {
  for (let i = 0; i < 6; i++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, ...headers } });
    if (res.status === 429 || res.status >= 500) {
      await sleep(4000 * (i + 1));
      continue;
    }
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`JSON 아님 (${res.status}): ${text.slice(0, 200)}`);
    }
  }
  throw new Error(`요청 실패: ${url}`);
}

// ── 1) 한국관광공사 TourAPI ─────────────────────────────
/**
 * 검색 결과가 명소 안의 다른 시설인지 (예: "감천문화마을 어린왕자 전시관", "갤럭시 롯데백화점 광복점").
 * 이름 앞뒤에 붙은 말이 "부산", "해운대" 같은 짧은 지역명·브랜드면 같은 곳으로 봄
 */
function isSubPlace(name, title) {
  const n = norm(name);
  const t = norm(title);
  if (!t.includes(n)) return false;
  // 브랜드 매장("끌로에 …점"), 기념품숍, 축제 등을 막기 위해 허용 목록에 있는 말만 붙어도 됨
  return !/^(부산|광역시|해운대|기장|영도|씨라이프|국립|부산경남|bexco|호텔)*$/.test(t.replace(n, ""));
}
async function tourSearch(keyword) {
  const url =
    "https://apis.data.go.kr/B551011/KorService2/searchKeyword2?" +
    new URLSearchParams({ serviceKey: TOUR_KEY, MobileOS: "ETC", MobileApp: "TravelBusan", _type: "json", numOfRows: "30", pageNo: "1", keyword });
  const j = await getJson(url);
  const header = j.response?.header;
  if (header && header.resultCode !== "0000") throw new Error(`TourAPI 오류: ${header.resultCode} ${header.resultMsg}`);
  const items = j.response?.body?.items?.item ?? [];
  return (Array.isArray(items) ? items : [items]).filter((it) => it.firstimage && (it.addr1 ?? "").startsWith("부산"));
}
async function fromTour(a) {
  // 1차: 이름 그대로 (비슷한 이름도 허용)
  let best = (await tourSearch(a.name))
    .filter((it) => !isSubPlace(a.name, it.title))
    .map((it) => ({ it, score: similarity(a.name, it.title) }))
    .sort((x, y) => y.score - x.score)[0];
  if (best && best.score < 0.7) best = null;
  // 2차: TourAPI 검색은 띄어쓰기를 구분함 ("오륙도스카이워크" ≠ "오륙도 스카이워크") → 이름 앞부분으로 다시 찾되,
  //      띄어쓰기를 무시하고 이름이 같은 것(또는 지역명만 더 붙은 것)만 받음
  if (!best) {
    const core = a.name.replace(/^부산\s*/, "");
    const keys = [...new Set([core.split(/\s+/)[0], core.replace(/\s+/g, "").slice(0, 3), core.replace(/\s+/g, "").slice(0, 2)])].filter(
      (k) => k.length >= 2 && k !== a.name,
    );
    for (const k of keys) {
      await sleep(150);
      const hit = (await tourSearch(k)).find((it) => norm(it.title).includes(norm(a.name)) && !isSubPlace(a.name, it.title));
      if (hit) {
        best = { it: hit, score: 1 };
        break;
      }
    }
  }
  if (!best) return null;
  const type = { Type1: "제1유형", Type3: "제3유형" }[best.it.cpyrhtDivCd] ?? "";
  return {
    source: "tour",
    url: best.it.firstimage.replace(/^http:/, "https:"),
    credit: `한국관광공사${type ? ` (공공누리 ${type})` : ""}`,
    match: best.it.title,
    score: best.score,
  };
}

// ── 2) 위키미디어 공용 (한국어 위키백과 문서의 대표 사진) ─────
const FREE = /^(cc[ -]|public domain|pd|cc0|attribution|gfdl)/i;
const inBusan = (c) => c && c.lat > 34.85 && c.lat < 35.45 && c.lon > 128.7 && c.lon < 129.4;

// 위키미디어는 요청 수 제한이 엄격해서 한 번에 50개씩 묶어 조회함 (한 곳씩 검색하지 않음)
const chunk = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
/** 명소 이름으로 시도할 위키백과 문서 제목 (예: "부산민주공원" → "민주공원"도 시도) */
const wikiTitles = (name) => [...new Set([name, name.replace(/\s+/g, ""), name.replace(/^부산\s*/, "")])].filter((t) => t.length >= 2);
let wikiByName = null;
async function prefetchWiki(names) {
  wikiByName = new Map();
  const titleOf = new Map(); // 시도한 제목 → 최종 문서
  const all = [...new Set(names.flatMap(wikiTitles))];
  for (const part of chunk(all, 50)) {
    const j = await getJson(
      "https://ko.wikipedia.org/w/api.php?" +
        new URLSearchParams({ action: "query", format: "json", titles: part.join("|"), prop: "pageimages|coordinates", piprop: "name", colimit: "max", redirects: "1" }),
    );
    const follow = new Map();
    for (const n of j.query?.normalized ?? []) follow.set(n.from, n.to);
    for (const r of j.query?.redirects ?? []) follow.set(r.from, r.to);
    const pages = new Map(Object.values(j.query?.pages ?? {}).filter((p) => p.missing === undefined).map((p) => [p.title, p]));
    for (const t of part) {
      let cur = t;
      for (let i = 0; i < 3 && follow.has(cur); i++) cur = follow.get(cur);
      if (pages.has(cur)) titleOf.set(t, pages.get(cur));
    }
    await sleep(1500);
  }
  // 문서 → 대표 사진 (부산 밖 좌표면 제외)
  const files = new Map();
  for (const name of names) {
    for (const t of wikiTitles(name)) {
      const page = titleOf.get(t);
      if (!page?.pageimage) continue;
      const coord = page.coordinates?.[0];
      if (coord && !inBusan(coord)) continue;
      // 좌표가 없는 문서는 원래 이름과 같은 제목일 때만 ("민주공원"처럼 줄인 이름은 좌표로 확인)
      if (!coord && t !== name && t !== name.replace(/\s+/g, "")) continue;
      files.set(name, { file: page.pageimage, title: page.title });
      break;
    }
  }
  // 대표 사진의 라이선스 확인 (위키미디어 공용에 있는 자유 라이선스만)
  const infoOf = new Map();
  for (const part of chunk([...new Set([...files.values()].map((f) => f.file))], 50)) {
    const j = await getJson(
      "https://commons.wikimedia.org/w/api.php?" +
        new URLSearchParams({ action: "query", format: "json", titles: part.map((f) => `File:${f}`).join("|"), prop: "imageinfo", iiprop: "url|extmetadata|mime", iiurlwidth: "1000" }),
    );
    const follow = new Map((j.query?.normalized ?? []).map((n) => [n.from, n.to]));
    const pages = new Map(Object.values(j.query?.pages ?? {}).map((p) => [p.title, p]));
    for (const f of part) {
      const page = pages.get(follow.get(`File:${f}`) ?? `File:${f}`);
      const info = page?.imageinfo?.[0];
      if (!info || page.missing !== undefined) continue; // 위키백과에만 있는 사진(비자유일 수 있음) 제외
      const meta = info.extmetadata ?? {};
      const license = meta.LicenseShortName?.value ?? "";
      if (!FREE.test(license) || /non-free/i.test(license) || !/^image\/(jpeg|png|webp)$/.test(info.mime)) continue;
      const artist = (meta.Artist?.value ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() || "작가 미상";
      infoOf.set(f, { url: info.thumburl || info.url, credit: `${artist.slice(0, 60)} / ${license} (위키미디어 공용)`, page: info.descriptionurl });
    }
    await sleep(1500);
  }
  for (const [name, f] of files) if (infoOf.has(f.file)) wikiByName.set(name, { ...infoOf.get(f.file), match: f.title });
  console.log(`위키백과 문서 ${titleOf.size}개, 대표 사진 ${files.size}개, 자유 라이선스 사진 ${wikiByName.size}개`);
}
async function fromWiki(a) {
  const w = wikiByName?.get(a.name);
  return w ? { source: "wiki", ...w, score: 1 } : null;
}

// ── 내려받기 ──────────────────────────────────────────
const EXT = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
async function download(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`사진 내려받기 실패 ${res.status}`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0];
  const buf = Buffer.from(await res.arrayBuffer());
  const ext = EXT[type] ?? (buf[0] === 0xff ? ".jpg" : buf[0] === 0x89 ? ".png" : null);
  if (!ext || buf.length < 3000) throw new Error(`사진이 아님 (${type}, ${buf.length}바이트)`);
  return { buf, ext };
}
const sha1 = (buf) => crypto.createHash("sha1").update(buf).digest("hex");

// ── 실행 ─────────────────────────────────────────────
const { ATTRACTIONS } = await import(pathToFileURL(path.join(ROOT, "src/data/attractions.ts")).href);
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};
fs.mkdirSync(PHOTO_DIR, { recursive: true });
if (!TOUR_KEY) console.log("TOURAPI_KEY 가 없어 한국관광공사 사진은 건너뜁니다 (위키미디어만 찾음).");
if (!argv.includes("--skip-wiki")) await prefetchWiki(ATTRACTIONS.filter((a) => !only || only.has(a.name)).map((a) => a.name));

const stats = { tour: 0, wiki: 0, kept: 0, none: 0, own: 0 };
for (const a of ATTRACTIONS) {
  if (only && !only.has(a.name)) continue;
  const base = photoBase(a.name);
  const existing = PHOTO_EXTS.map((e) => path.join(PHOTO_DIR, base + e)).find((f) => fs.existsSync(f));
  const rec = cache[a.id];
  const ours = existing && rec?.sha1 === sha1(fs.readFileSync(existing));
  if (existing && !ours) {
    stats.own++;
    continue; // 직접 넣은 사진
  }
  if (ours && (rec.source !== "wiki" || !TOUR_KEY)) {
    stats.kept++;
    continue; // 이미 받은 사진 (관광공사 사진이 더 우선)
  }
  if (!existing && rec?.rejected) {
    stats.none++;
    continue; // 받은 사진이 엉뚱해서 뺀 곳 (photo-results.json 의 rejected: true) — 직접 넣어 주세요
  }
  if (!existing && rec?.source === "none" && rec.tried?.includes(TOUR_KEY ? "tour" : "wiki") && !only) {
    stats.none++;
    continue; // 전에 찾아봤지만 없던 곳
  }

  let found = null;
  const tried = [];
  try {
    if (TOUR_KEY) {
      tried.push("tour");
      found = await fromTour(a);
      await sleep(400);
    }
    if (!found && !ours && !rec?.wikiRejected && !argv.includes("--skip-wiki")) {
      tried.push("wiki");
      found = await fromWiki(a);
    }
  } catch (e) {
    console.log(`${a.name}: 오류 — ${e.message}`);
    if (/TourAPI 오류/.test(e.message)) break;
    continue;
  }
  if (!found) {
    if (!ours) cache[a.id] = { name: a.name, source: "none", tried, ...(rec?.wikiRejected && { wikiRejected: true }) };
    console.log(`${a.name}: ${ours ? "관광공사 사진 없음 (기존 사진 유지)" : "사진 없음"}`);
    stats.none++;
  } else {
    try {
      const { buf, ext } = await download(found.url);
      if (existing) fs.rmSync(existing);
      fs.writeFileSync(path.join(PHOTO_DIR, base + ext), buf);
      cache[a.id] = { name: a.name, source: found.source, file: base + ext, credit: found.credit, match: found.match, url: found.url, page: found.page, sha1: sha1(buf) };
      console.log(`${a.name}: ${found.source === "tour" ? "관광공사" : "위키"} ← ${found.match}`);
      stats[found.source]++;
    } catch (e) {
      console.log(`${a.name}: ${e.message}`);
    }
  }
  fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  if (found) await sleep(1200);
}

// ── 엑셀 '사진 출처' 칸 채우기 (비어 있거나 스크립트가 넣은 값일 때만) ──
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(XLSX_PATH);
const ws = wb.getWorksheet(MAIN_SHEET);
const col = {};
ws.getRow(1).eachCell((c, n) => (col[COLUMNS.find((x) => x.header === String(c.value).trim())?.key] = n));
const scriptCredits = new Set(Object.values(cache).map((r) => r.credit).filter(Boolean));
let changed = 0;
if (col.id && col.imageCredit) {
  for (let r = 2; r <= ws.rowCount; r++) {
    const id = String(ws.getCell(r, col.id).value ?? "").trim();
    const rec = cache[id];
    const file = rec?.file && path.join(PHOTO_DIR, rec.file);
    const stillOurs = file && fs.existsSync(file) && sha1(fs.readFileSync(file)) === rec.sha1;
    const cell = ws.getCell(r, col.imageCredit);
    const cur = String(cell.value ?? "").trim();
    const want = stillOurs ? rec.credit : "";
    // 스크립트가 넣은 형식의 출처인데 사진이 없어졌으면 지움
    const scriptStyle = scriptCredits.has(cur) || /\(위키미디어 공용\)$|^한국관광공사|^부산관광공사/.test(cur);
    if ((!cur || scriptStyle) && cur !== want) {
      cell.value = want || null;
      changed++;
    }
  }
  if (changed) {
    try {
      await wb.xlsx.writeFile(XLSX_PATH);
    } catch (e) {
      console.error(`엑셀을 저장하지 못했습니다 (엑셀에서 파일이 열려 있으면 닫아 주세요): ${e.message}`);
      process.exit(1);
    }
  }
} else console.warn("엑셀에 '사진 출처' 열이 없습니다. npm run data:export -- --force 로 새 양식을 만드세요.");

console.log(
  `\n관광공사 ${stats.tour} · 위키미디어 ${stats.wiki} · 그대로 둠 ${stats.kept} · 직접 넣은 사진 ${stats.own} · 못 찾음 ${stats.none} · 엑셀 출처 ${changed}칸 갱신`,
);
execFileSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(ROOT, "scripts/excel/import.mjs")], { stdio: "inherit" });
