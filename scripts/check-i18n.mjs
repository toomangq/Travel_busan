// 5개 언어가 서로 맞는지 확인: npm run check:i18n  (npm run build 전에도 자동 실행)
//   빠진 번역, 남은 한글, 번체·간체 섞임, {자리} 빠짐, 한국어만 고치고 번역은 그대로인 곳을 찾음.
// 한국어를 고치고 4개 언어도 모두 고쳤으면: npm run i18n:baseline  (지금 한국어를 '번역 기준'으로 기록)
//   ※ 명소 이름·주소·특징은 엑셀의 '번역 기준' 칸으로 따로 확인함 (npm run data:import)
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "..");
const BASE = path.join(ROOT, "src/i18n/ko-baseline.json");
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const LANGS = [["en", "en"], ["ja", "ja"], ["zh-TW", "zhTW"], ["zh-CN", "zhCN"]];
const problems = [];

const { ko } = await load("src/i18n/messages/ko.ts");
const { CATEGORIES } = await load("src/data/categories.ts");
const { ROUTES, ROUTE_GROUPS } = await load("src/data/routes.ts");
const { DISTRICTS } = await load("src/data/districts.ts");
const { SUBWAY_STATIONS, SUBWAY_LINES } = await load("src/data/busanSubway.ts");
const { TRANSPORT_HUBS } = await load("src/data/transportHubs.ts");
const { FOOT_BRIDGES } = await load("src/data/busanRivers.ts");
const { GALMETGIL_SEGMENTS } = await load("src/data/galmetgilCourses.ts");
const { HOLIDAYS } = await load("src/data/holidays.ts");
const { VISIT_DURATIONS } = await load("src/data/visitDurations.ts");
const { ATTRACTIONS } = await load("src/data/attractions.ts");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const own = (list) => Object.fromEntries([...new Set(list)].map((s) => [s, s]));
const named = (p, re) => [...read(p).matchAll(re)].map((m) => m[1]);

/** 번역해야 하는 한국어: 칸 → (키 → 한국어) */
const ROUTE_FIELDS = ["title", "description", "period", "audience", "durationNote", "start", "startNote", "end"];
const source = {
  categories: Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])),
  routeGroups: Object.fromEntries(ROUTE_GROUPS.map((g) => [g.id, g.label])),
  districts: own(DISTRICTS.map((d) => d.name)),
  stations: own([...SUBWAY_STATIONS.map((s) => s.name), ...named("src/components/map/SubwayLayer.tsx", /EXTRA_STATIONS.*?name: "([^"]+)"/g)]),
  lines: Object.fromEntries(SUBWAY_LINES.map((l) => [l.id, l.name])),
  hubs: Object.fromEntries(TRANSPORT_HUBS.map((h) => [h.id, h.name])),
  bridges: own([...FOOT_BRIDGES.map((b) => b.name), ...named("src/components/map/MapDecorations.tsx", /\{ name: "([^"]+)", from:/g)]),
  trailPlaces: own(GALMETGIL_SEGMENTS.flatMap((s) => [s.from, s.to])),
  holidays: own(Object.values(HOLIDAYS).flatMap((h) => h.split("·").map((x) => x.replace(/^대체공휴일\((.+)\)$/, "$1")))),
  visitNotes: own(Object.values(VISIT_DURATIONS).flatMap((v) => v.note ?? [])),
  placeTypes: own(named("src/app/api/places/route.ts", /"\d+": "([^"]+)"/g)),
};
const routeText = (r) => ({ ...Object.fromEntries(ROUTE_FIELDS.flatMap((f) => (r[f] ? [[f, r[f]]] : []))), ...(r.sections?.some((s) => s.label) && { sections: r.sections.map((s) => s.label) }) });

// ── 한국어가 바뀌었는지 ─────────────────────────────────
const current = { messages: ko, ...source, routes: Object.fromEntries(ROUTES.map((r) => [r.id, JSON.stringify(routeText(r))])) };
const baseline = process.argv.includes("--baseline");
if (baseline) {
  // 기록은 아래 확인을 모두 통과한 뒤에 함 (맨 끝)
} else if (!fs.existsSync(BASE)) problems.push("src/i18n/ko-baseline.json 이 없습니다. npm run i18n:baseline 을 실행하세요.");
else {
  const base = JSON.parse(fs.readFileSync(BASE, "utf8"));
  for (const [part, dict] of Object.entries(current))
    for (const [k, v] of Object.entries(dict)) if (base[part]?.[k] !== v) problems.push(`한국어가 바뀜 — 4개 언어도 고친 뒤 npm run i18n:baseline: ${part} / ${k}`);
}

// ── 컴포넌트에 직접 쓴 한국어 ──────────────────────────
// 화면 글자는 t("키")로 써야 함. 일부러 둔 한국어만 파일별로 허용
const ALLOWED = { "AttractionPopup.tsx": ["한국어"], "NearbyFood.tsx": ["한국어"],"SubwayLayer.tsx": ["월내"], "MapDecorations.tsx": Object.keys(source.bridges), "AttractionSearch.tsx": ["[구군]"], "PlaceResults.tsx": ["^부산광역시", "(부산|"] };
for (const dir of ["src/components", "src/app"])
  for (const f of fs.readdirSync(path.join(ROOT, dir), { recursive: true })) {
    if (!f.endsWith(".tsx")) continue;
    const code = read(path.join(dir, f)).replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, "")).replace(/(^|[^:])\/\/.*$/gm, "$1");
    code.split("\n").forEach((line, i) => {
      const left = (ALLOWED[path.basename(f)] ?? []).reduce((s, w) => s.replaceAll(w, ""), line);
      // 개발자용 오류, 5개 언어를 함께 적은 언어 선택 화면 소개는 제외
      if (/throw new Error\(|부산 여행 지도 · Busan/.test(line)) return;
      if (/[가-힣]/.test(left)) problems.push(`한국어를 직접 씀 — messages 로 옮기고 t("키") 사용: ${dir}/${f}:${i + 1} ${line.trim().slice(0, 80)}`);
    });
  }

// ── 언어마다 ───────────────────────────────────────────
const HANGUL = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/;
// 한쪽 글자체에서만 쓰는 자주 나오는 글자
const ONLY_SIMPLIFIED = /[们这个为来对时说国会学实点现东车马门问间关开无电话请选择规划线历览馆园区广场桥龙庙乡镇岛湾滩缆艺术剧乐宾饭馆购买卖价钱应该还没让谁给从头发难题图书报纸鱼鸟风云飞机铁处务业产专质见观觉识议论设计订单边达过运进远连适逻随隐险]/;
const ONLY_TRADITIONAL = /[們這個為來對時說國會學實點現東車馬門問間關開無電話請選擇規劃線歷覽館園區廣場橋龍廟鄉鎮島灣灘纜藝術劇樂賓飯購買賣價錢應該還沒讓誰給從頭發難題圖書報紙魚鳥風雲飛機鐵處務業產專質見觀覺識議論設計訂單邊達過運進遠連適邏隨隱險]/;
const holes = (s) => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort().join();

for (const [lang, name] of LANGS) {
  const bad = (where, why) => problems.push(`${lang} ${where}: ${why}`);
  const text = (where, v, { korean = false } = {}) => {
    if (typeof v !== "string" || !v.trim()) return bad(where, "번역이 없음");
    if (!korean && HANGUL.test(v)) bad(where, `한글이 남음 → ${v}`);
    if (lang === "zh-TW" && ONLY_SIMPLIFIED.test(v)) bad(where, `간체 '${v.match(ONLY_SIMPLIFIED)[0]}' → ${v}`);
    if (lang === "zh-CN" && ONLY_TRADITIONAL.test(v)) bad(where, `번체 '${v.match(ONLY_TRADITIONAL)[0]}' → ${v}`);
  };
  const messages = (await load(`src/i18n/messages/${lang}.ts`))[name];
  const names = (await load(`src/i18n/names/${lang}.ts`))[name];
  const { TEXTS } = await load(`src/data/i18n/attractions.${lang}.ts`);

  for (const [k, v] of Object.entries(ko)) {
    if (v === "" && messages[k] === "") continue;
    text(`문구 ${k}`, messages[k]);
    if (messages[k] && holes(messages[k]) !== holes(v)) bad(`문구 ${k}`, `{자리}가 다름 (${holes(v)} ↔ ${holes(messages[k])})`);
    if (messages[k] && (messages[k].split("**").length - 1) % 2) bad(`문구 ${k}`, "** 짝이 안 맞음");
  }
  for (const k of Object.keys(messages)) if (!(k in ko)) bad(`문구 ${k}`, "한국어에 없는 문구");
  for (const [k, n] of [["time.week", 7], ["time.months", 12]]) if (messages[k]?.split(",").length !== n) bad(`문구 ${k}`, `${n}개여야 함`);

  for (const [part, dict] of Object.entries(source)) {
    for (const k of Object.keys(dict)) text(`${part} / ${k}`, names[part]?.[k]);
    for (const k of Object.keys(names[part] ?? {})) if (!(k in dict) && part !== "holidays") bad(`${part} / ${k}`, "원본에 없는 이름");
  }
  for (const r of ROUTES) {
    const want = routeText(r);
    const got = names.routes[r.id] ?? {};
    for (const f of Object.keys(want)) {
      if (f !== "sections") text(`루트 ${r.id}.${f}`, got[f]);
      else want.sections.forEach((s, i) => s && text(`루트 ${r.id}.sections[${i}]`, got.sections?.[i]));
    }
  }
  for (const a of ATTRACTIONS) {
    for (const f of ["name", "address", "description"]) if (a[f]) text(`명소 ${a.id}.${f}`, TEXTS[a.id]?.[f]);
    if (a.imageCredit) {
      const credit = Object.entries(names.credits).sort((x, y) => y[0].length - x[0].length).reduce((s, [from, to]) => s.replaceAll(from, to), a.imageCredit);
      // '/' 앞은 찍은 사람 이름이라 한글이 남아도 됨
      if (HANGUL.test(credit.split(" / ").slice(1).join() || (credit.includes(" / ") ? "" : credit))) bad(`사진 출처 ${a.id}`, credit);
    }
  }
  const dup = new Map();
  for (const [id, t] of Object.entries(TEXTS)) dup.set(t.name, [...(dup.get(t.name) ?? []), id]);
  for (const [n, ids] of dup) if (ids.length > 1) bad(`명소 ${ids.join("·")}`, `이름이 같음 → ${n}`);
}

if (problems.length) {
  console.error(`고칠 곳 ${problems.length}개`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
if (baseline) {
  const before = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, "utf8")) : {};
  const changed = Object.entries(current).flatMap(([part, dict]) => Object.keys(dict).filter((k) => before[part]?.[k] !== dict[k]).map((k) => `${part} / ${k}`));
  fs.writeFileSync(BASE, JSON.stringify(current, null, 1) + "\n");
  console.log(`지금 한국어를 번역 기준으로 기록했습니다. 바뀐 한국어 ${changed.length}개${changed.length ? " (4개 언어도 고쳤는지 확인):\n  - " + changed.join("\n  - ") : ""}`);
}
console.log(`5개 언어 확인 끝: 문구 ${Object.keys(ko).length}개 · 명소 ${ATTRACTIONS.length}곳 · 루트 ${ROUTES.length}개, 빠진 곳 없음`);
