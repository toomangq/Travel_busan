import type { NextRequest } from "next/server";
import { isLang, type Lang } from "@/i18n/config";
import type { Place } from "@/types/place";

/**
 * 한국관광공사 언어별 서비스. 외국어 서비스는 공공데이터포털에서 따로 활용 신청해야 하고(같은 키),
 * 신청 전이거나 결과가 없으면 한국어 서비스로 다시 찾음. 종류 번호도 한국어와 외국어가 다름.
 * type 은 일정 계산·저장에 쓰이므로 어느 서비스든 한국어로 돌려주고 화면에서 번역함
 */
const SERVICE: Record<Lang, string> = { ko: "KorService2", en: "EngService2", ja: "JpnService2", "zh-TW": "ChtService2", "zh-CN": "ChsService2" };
// 25(여행코스)는 장소가 아니라서 뺌. 앞은 한국어, 뒤는 외국어 서비스 번호
const TYPES: Record<string, string> = {
  "12": "관광지", "76": "관광지",
  "14": "문화시설", "78": "문화시설",
  "15": "축제·행사", "85": "축제·행사",
  "28": "레포츠", "75": "레포츠",
  "32": "숙박", "80": "숙박",
  "38": "쇼핑", "79": "쇼핑",
  "39": "음식점", "82": "음식점",
};

/** 화면에 보여 줄 최대 개수 */
const MAX = 20;
/** 외국어 서비스에 많이 섞여 나오는 사후면세점 매장(편의점·다이소 등). 관광지가 밀려나지 않게 맨 아래로 보냄 */
const TAX_REFUND = /tax refund shop|事[後后]免[税稅]店/i;

type TourItem = Record<"contentid" | "contenttypeid" | "title" | "addr1" | "addr2" | "mapx" | "mapy" | "firstimage", string>;

async function search(lang: Lang, q: string, key: string): Promise<Place[]> {
  const params = new URLSearchParams({
    // 공공데이터포털의 인코딩 키·디코딩 키 둘 다 받음
    serviceKey: key.includes("%") ? decodeURIComponent(key) : key,
    MobileOS: "ETC",
    MobileApp: "TravelBusan",
    _type: "json",
    keyword: q,
    lDongRegnCd: "26", // 부산
    numOfRows: lang === "ko" ? String(MAX) : "100", // 외국어는 넉넉히 받아 매장을 뒤로 보낸 뒤 자름
    pageNo: "1",
  });
  const res = await fetch(`https://apis.data.go.kr/B551011/${SERVICE[lang]}/searchKeyword2?${params}`, { signal: AbortSignal.timeout(lang === "ko" ? 8000 : 4000) });
  const data = await res.json();
  if (data.response?.header?.resultCode !== "0000") throw new Error(`TourAPI ${lang} ${data.response?.header?.resultCode ?? res.status}`);
  const items: TourItem[] = [data.response.body.items?.item ?? []].flat();
  return items
    .filter((it) => TYPES[it.contenttypeid] && Number(it.mapx) && Number(it.mapy))
    .sort((a, b) => Number(TAX_REFUND.test(a.title)) - Number(TAX_REFUND.test(b.title)))
    .slice(0, MAX)
    .map((it) => ({
      id: `tour:${it.contentid}`,
      name: it.title,
      type: TYPES[it.contenttypeid],
      address: [it.addr1, it.addr2].filter(Boolean).join(" "),
      lat: Number(it.mapy),
      lng: Number(it.mapx),
      image: it.firstimage ? it.firstimage.replace(/^http:/, "https:") : undefined,
      lang,
    }));
}

/** 부산 안에서 장소 이름 검색. TourAPI 키는 서버에만 둔다. korean: 한국어 서비스에서 찾은 결과인지 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const wanted = request.nextUrl.searchParams.get("lang");
  const lang: Lang = isLang(wanted) ? wanted : "ko";
  if (q.length < 2 || q.length > 40) return Response.json({ code: "error.query" }, { status: 400 });

  const key = process.env.TOURAPI_KEY;
  if (!key) return Response.json({ code: "error.placesOff" }, { status: 503 });

  if (lang !== "ko") {
    try {
      const places = await search(lang, q, key);
      if (places.length) return Response.json({ places, korean: false });
    } catch (e) {
      // 요청 주소에는 키가 들어 있으므로 메시지만 남김
      console.error("외국어 장소 검색 실패, 한국어로 다시 찾음:", e instanceof Error ? e.message : e);
    }
  }
  try {
    return Response.json({ places: await search("ko", q, key), korean: true });
  } catch (e) {
    console.error("장소 검색 실패:", e instanceof Error ? e.message : e);
    return Response.json({ code: "error.places" }, { status: 502 });
  }
}
