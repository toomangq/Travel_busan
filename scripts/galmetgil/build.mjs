// 갈맷길 안내도(Galmetgil.pdf 1페이지)를 화면용 지도 타일로 만듦 — 한 번만 실행하고 결과(public/galmetgil/)를 커밋
// 실행: node scripts/galmetgil/build.mjs [Galmetgil.pdf 경로]
//
// PDF 1페이지는 벡터가 아니라 CMYK JPEG 사진 한 장(8976×6130)이라, PDF를 그리지 않고 그 JPEG를 그대로 꺼냄
// (pdfjs는 이 큰 CMYK 그림을 Node에서 끝까지 그리지 못함). sharp(next에 딸린 것)로 sRGB 변환 후
//  - 왼쪽 띠(관광안내소·문화관광해설사 표, 갈맷길 로고)를 잘라 낸 지도 → 딥줌 타일(map_files/<레벨>/<열>_<행>.webp)
//  - 미리보기 한 장(preview.webp, 열자마자 보이는 흐린 바탕)
//  - 왼쪽 띠 아래 '갈맷길을 이끄는 표식 안내' 판 → signs.webp
//  - 2페이지(코스 안내)에서 코스마다 그 칸들을 잘라 붙인 그림 → courses/<코스>.webp (지도 구간 표식을 누르면 뜨는 카드)
//    칸 배치·지도 표식 자리는 src/data/galmetgilCourses.ts
//  - 크기·레벨 정보 → src/data/galmetgilMap.ts
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PDF = process.argv[2] ?? path.join(ROOT, "Galmetgil.pdf");
const OUT = path.join(ROOT, "public/galmetgil");
const DATA = path.join(ROOT, "src/data/galmetgilMap.ts");
const { STRIP_W, COURSE_GRID, GALMETGIL_COURSES } = await import(pathToFileURL(path.join(ROOT, "src/data/galmetgilCourses.ts")).href);

// 원본 그림(8976×6130) 기준 자를 자리 — 띠 오른쪽 끝(STRIP_W, galmetgilCourses.ts)은 x 1122 색 경계 바로 뒤, 표식 안내 판은 초록 띠 y 4089부터 끝까지
const SIGNS = { left: 0, top: 4089, width: 1122, height: 2041 };
const TILE = 512;
const OVERLAP = 1;
const PREVIEW_W = 1600;

/** PDF 안의 그림(XObject Image) 스트림을 나오는 순서대로 꺼냄 — 첫 번째가 1페이지(지도) */
function pdfImages(buf) {
  const text = buf.toString("latin1");
  const re = /\/Subtype\s*\/Image[^]*?>>\s*stream\r?\n/g;
  const out = [];
  for (let m; (m = re.exec(text)); ) {
    const dictStart = text.lastIndexOf("<<", m.index);
    const dict = text.slice(dictStart, m.index + m[0].length);
    const len = Number(/\/Length\s+(\d+)/.exec(dict)?.[1]);
    const w = Number(/\/Width\s+(\d+)/.exec(dict)?.[1]);
    const h = Number(/\/Height\s+(\d+)/.exec(dict)?.[1]);
    if (!/DCTDecode/.test(dict) || !len) throw new Error("JPEG가 아닌 그림이 있음: " + dict.slice(0, 200));
    const start = m.index + m[0].length;
    out.push({ w, h, jpeg: buf.subarray(start, start + len) });
  }
  return out;
}

const buf = fs.readFileSync(PDF);
const [map, page2] = pdfImages(buf);
if (!map || map.w !== 8976 || map.h !== 6130) throw new Error(`1페이지 그림 크기가 예상(8976×6130)과 다름: ${map?.w}×${map?.h}`);
console.log(`1페이지 그림 ${map.w}×${map.h}, JPEG ${(map.jpeg.length / 1e6).toFixed(1)}MB`);

const src = () => sharp(map.jpeg, { limitInputPixels: false }).toColourspace("srgb");
const W = map.w - STRIP_W;
const H = map.h;

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// 잘라 낸 지도를 한 번 무손실 버퍼로 만든 뒤 타일·미리보기에 씀
const cropped = await src().extract({ left: STRIP_W, top: 0, width: W, height: H }).raw().toBuffer({ resolveWithObject: true });
const fromRaw = () => sharp(cropped.data, { raw: cropped.info, limitInputPixels: false });

await fromRaw()
  .webp({ quality: 80 })
  .tile({ size: TILE, overlap: OVERLAP, layout: "dz", container: "fs" })
  .toFile(path.join(OUT, "map.dz"));
fs.rmSync(path.join(OUT, "map.dzi"), { force: true }); // 크기 정보는 TS 파일로 씀
fs.rmSync(path.join(OUT, "map_files/vips-properties.xml"), { force: true });
await fromRaw().resize(PREVIEW_W).webp({ quality: 70 }).toFile(path.join(OUT, "preview.webp"));
await src().extract(SIGNS).resize(800).webp({ quality: 82 }).toFile(path.join(OUT, "signs.webp"));

// 코스 안내: 코스마다 칸(1122×2043)을 줄별로 가로로 잇고, 줄이 여럿이면(6코스) 위아래로 붙임 → 절반 크기
if (!page2 || page2.w !== 8976 || page2.h !== 6130) throw new Error(`2페이지 그림 크기가 예상과 다름: ${page2?.w}×${page2?.h}`);
fs.mkdirSync(path.join(OUT, "courses"), { recursive: true });
const p2 = await sharp(page2.jpeg, { limitInputPixels: false }).toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
const { col: CW, row: RH, scale } = COURSE_GRID;
let courseBytes = 0;
for (const c of GALMETGIL_COURSES) {
  const cols = Math.max(...c.parts.map((p) => p.cols.length));
  const pieces = [];
  for (const [i, part] of c.parts.entries()) {
    for (const [j, col] of part.cols.entries()) {
      const piece = await sharp(p2.data, { raw: p2.info, limitInputPixels: false }).extract({ left: col * CW, top: part.row * RH, width: CW, height: RH }).png().toBuffer();
      pieces.push({ input: piece, left: j * CW, top: i * RH });
    }
  }
  const full = await sharp({ create: { width: cols * CW, height: c.parts.length * RH, channels: 3, background: "#ffffff" } })
    .composite(pieces)
    .png()
    .toBuffer();
  const out = path.join(OUT, "courses", `${c.course}.webp`);
  await sharp(full)
    .resize(Math.round(cols * CW * scale), Math.round(c.parts.length * RH * scale))
    .webp({ quality: 72 })
    .toFile(out);
  courseBytes += fs.statSync(out).size;
}
console.log(`코스 안내 ${GALMETGIL_COURSES.length}장 ${(courseBytes / 1e6).toFixed(2)}MB`);

const maxLevel = Math.ceil(Math.log2(Math.max(W, H)));
const signsMeta = await sharp(path.join(OUT, "signs.webp")).metadata();
fs.writeFileSync(
  DATA,
  `// 자동 생성 파일 — scripts/galmetgil/build.mjs (직접 고치지 말 것)
// 갈맷길 안내도(Galmetgil.pdf 1페이지, 부산광역시) 딥줌 타일 정보. 타일: /galmetgil/map_files/<레벨>/<열>_<행>.webp
export const GALMETGIL_MAP = {
  width: ${W},
  height: ${H},
  tileSize: ${TILE},
  overlap: ${OVERLAP},
  maxLevel: ${maxLevel},
  tileBase: "/galmetgil/map_files",
  preview: "/galmetgil/preview.webp",
  signs: { src: "/galmetgil/signs.webp", width: ${signsMeta.width}, height: ${signsMeta.height} },
  /** 코스 안내 그림: courseBase/<코스 번호>.webp (크기는 galmetgilCourses.ts 의 칸 수 × COURSE_GRID) */
  courseBase: "/galmetgil/courses",
} as const;
`,
);

// 용량 보고
let files = 0;
let bytes = 0;
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else {
      files++;
      bytes += fs.statSync(p).size;
    }
  }
};
walk(OUT);
console.log(`지도 ${W}×${H}, 레벨 0~${maxLevel}, 파일 ${files}개 ${(bytes / 1e6).toFixed(1)}MB → ${path.relative(ROOT, OUT)}`);
