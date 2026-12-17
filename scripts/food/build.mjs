// 부산맛집정보 서비스(공공데이터포털) → public/data/food/<언어>.json
// 실행: npm run data:food  (.env.local 의 TOURAPI_KEY — 공공데이터포털 키는 계정 공통)
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "../../public/data/food");
const LANGS = { ko: "Kr", en: "En", ja: "Ja", "zh-TW": "Zht", "zh-CN": "Zhs" };

// API 에는 분류 칸이 없어서 가게 이름·대표 메뉴로 나누고, 틀리는 곳만 아래 표(UC_SEQ)로 지정
const CAFE_WORDS = /카페|커피|아메리카노|라떼|라테|에스프레소|핸드드립|베이커리|빵|케이크|디저트|빙수|과자점|제과|파티쓰|파티세/;
const OVERRIDES = {
  158: "restaurant", // 파니니브런치본점 (메뉴에 아메리카노, 식사 위주)
  245: "cafe", // 초량1941
  920: "cafe", // 에테르
  1446: "cafe", // 큐제
  1450: "cafe", // 초량온당
  1461: "cafe", // 아데초이
  1463: "cafe", // 브리타니
  1629: "cafe", // 무슈뱅상
  1815: "cafe", // 칙투칙
};

// 대표 메뉴에 섞인 가격(￦·원·KRW·ウォン·韩元·시가 등)은 쓰지 않기로 해서 메뉴 이름만 남김 (사용자 결정)
const PRICE = [
  /\s*[（(][^()（）]{0,6}?\s*(?:[￦₩]\s*(?:\d{1,3}(?:,\d{3})+|\d+)|(?:\d{1,3}(?:,\d{3})+|\d+)\s*(?:원|ウォン|韩元|韓元))\s*[)）]/g,
  /[￦₩]\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\s*[-~/]\s*(?:\d{1,3}(?:,\d{3})+|\d+))*/g,
  /(?:각\s*)?(?:[小中大]\s*)?(?:\d{1,3}(?:,\d{3})+|\d+)\s*원(?:\s*(?:부터|~|이상))?/g,
  /\s시가(?![가-힣])|시가\s*$/g,
  /(?:KRW|[Ww]on)\s*(?:\d{1,3}(?:,\d{3})+|\d+)|(?:\d{1,3}(?:,\d{3})+|\d+)\s*(?:KRW|[Ww]on\b)/g,
  /\s*[(（]\s*market price\s*[)）]|\s*market price\b/gi,
  /(?:各\s*)?(?:\d{1,3}(?:,\d{3})+|\d+)\s*(?:ウォン|韩元|韓元|韓圜)/g,
  /\s*[(（]\s*(?:時価|时价|時價)\s*[)）]/g,
];
function stripPrice(menu) {
  const out = [];
  for (const line of menu.split("\n")) {
    let n = line;
    for (const p of PRICE) n = n.replace(p, "");
    if (n !== line) {
      n = n.replace(/\s*\/\s*(?=[,/、，]|$)/g, "").replace(/\s*[,/]\s*(?=[,/])/g, "");
      n = n.replace(/^[\s,/、，]+|[\s,/、，]+$/g, "").replace(/[:：]?\s*小\s*\/\s*中\s*\/\s*大/g, "");
      n = n.replace(/\s*\+\s*$|各\s*(?=[,、，]|$)/g, "").replace(/\s+([,、，])/g, "$1");
      n = n.replace(/([,、，])\s*(?=[,、，]|$)/g, "").replace(/[\s:：]+$/, "").replace(/[ \t]{2,}/g, " ").trim();
      if (!n || n.includes("콜키지") || /^[-\s]*(국밥류.*추가|.*주문 시.*추가)$/.test(n)) continue;
    }
    out.push(n);
  }
  return out.join("\n");
}

// 폴더를 인자로 주면 API 대신 그 안의 food-<Kr|En|…>.json (응답의 item 배열)로 만듦
const from = process.argv[2];
let key = process.env.TOURAPI_KEY?.trim();
if (!from && !key) throw new Error(".env.local 에 TOURAPI_KEY 가 없습니다");
if (key && !key.includes("%")) key = encodeURIComponent(key);

async function fetchAll(api) {
  if (from) return JSON.parse(fs.readFileSync(path.join(from, `food-${api}.json`), "utf8"));
  const url = `https://apis.data.go.kr/6260000/FoodService/getFood${api}?serviceKey=${key}&pageNo=1&numOfRows=2000&resultType=json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${api}: HTTP ${res.status}`);
  const body = (await res.json())[`getFood${api}`];
  if (body?.header?.code !== "00") throw new Error(`${api}: ${JSON.stringify(body?.header)}`);
  if (body.item.length !== body.totalCount) throw new Error(`${api}: ${body.totalCount}곳 중 ${body.item.length}곳만 받음`);
  return body.item;
}

const clean = (v) => String(v ?? "").trim();
// 외국어 TITLE 은 "번역 이름 (한국어 이름)" 꼴 → 뒤의 한국어는 떼고 koName 으로 따로 보여 줌
const title = (v) => clean(v).replace(/\s*[(（][^()（）]*[가-힣][^()（）]*[)）]\s*$/, "");

const raw = {};
for (const [lang, api] of Object.entries(LANGS)) raw[lang] = await fetchAll(api);
if (raw.ko.length < 400) throw new Error(`한국어 ${raw.ko.length}곳 — 너무 적어 덮어쓰지 않음`);

// 같은 가게가 두 번 올라온 것(이름 같고 150m 안)은 나중에 등록된 것만
const same = (a, b) =>
  clean(a.MAIN_TITLE).replace(/\s/g, "") === clean(b.MAIN_TITLE).replace(/\s/g, "") &&
  Math.hypot((a.LAT - b.LAT) * 111, (a.LNG - b.LNG) * 91) < 0.15;
const kept = [];
for (const r of [...raw.ko].sort((a, b) => b.UC_SEQ - a.UC_SEQ)) {
  if (!(r.LAT > 34 && r.LAT < 36 && r.LNG > 128 && r.LNG < 130)) continue;
  if (!kept.some((k) => same(k, r))) kept.push(r);
}
kept.sort((a, b) => a.UC_SEQ - b.UC_SEQ);

fs.mkdirSync(OUT, { recursive: true });
for (const [lang, items] of Object.entries(raw)) {
  const byId = new Map(items.map((i) => [i.UC_SEQ, i]));
  const out = kept.map((ko) => {
    const t = byId.get(ko.UC_SEQ) ?? ko; // 번역이 없는 가게는 한국어로
    const pick = (f) => clean(t[f]) || clean(ko[f]);
    const koName = clean(ko.MAIN_TITLE);
    return {
      id: ko.UC_SEQ,
      cat: OVERRIDES[ko.UC_SEQ] ?? (CAFE_WORDS.test(`${koName} ${ko.RPRSNTV_MENU}`) ? "cafe" : "restaurant"),
      lat: ko.LAT,
      lng: ko.LNG,
      name: lang === "ko" ? koName : title(t.TITLE) || koName,
      address: pick("ADDR1"),
      ...(lang !== "ko" && { koName, koAddress: clean(ko.ADDR1) }),
      phone: clean(ko.CNTCT_TEL),
      hours: pick("USAGE_DAY_WEEK_AND_TIME"),
      menu: stripPrice(pick("RPRSNTV_MENU")),
      image: clean(ko.MAIN_IMG_THUMB),
    };
  });
  fs.writeFileSync(path.join(OUT, `${lang}.json`), JSON.stringify(out));
  if (lang === "ko") console.log(`${out.length}곳 (중복 ${raw.ko.length - out.length}곳 제외) · 카페&베이커리 ${out.filter((o) => o.cat === "cafe").length}`);
  else console.log(`${lang}: 번역 ${kept.filter((k) => byId.has(k.UC_SEQ)).length}곳, 나머지는 한국어`);
}
