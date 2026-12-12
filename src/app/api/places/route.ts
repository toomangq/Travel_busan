import type { NextRequest } from "next/server";
import type { Place } from "@/types/place";

// 25(여행코스)는 장소가 아니라서 뺌
const TYPES: Record<string, string> = {
  "12": "관광지",
  "14": "문화시설",
  "15": "축제·행사",
  "28": "레포츠",
  "32": "숙박",
  "38": "쇼핑",
  "39": "음식점",
};

type TourItem = Record<"contentid" | "contenttypeid" | "title" | "addr1" | "addr2" | "mapx" | "mapy" | "firstimage", string>;

/** 부산 안에서 장소 이름 검색. TourAPI 키는 서버에만 둔다 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 40) return Response.json({ error: "검색어는 2~40글자로 입력해 주세요" }, { status: 400 });

  const raw = process.env.TOURAPI_KEY;
  if (!raw) return Response.json({ error: "장소 검색이 아직 설정되지 않았어요" }, { status: 503 });

  const params = new URLSearchParams({
    // 공공데이터포털의 인코딩 키·디코딩 키 둘 다 받음
    serviceKey: raw.includes("%") ? decodeURIComponent(raw) : raw,
    MobileOS: "ETC",
    MobileApp: "TravelBusan",
    _type: "json",
    keyword: q,
    lDongRegnCd: "26", // 부산
    numOfRows: "20",
    pageNo: "1",
  });

  try {
    const res = await fetch(`https://apis.data.go.kr/B551011/KorService2/searchKeyword2?${params}`, {
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    if (data.response?.header?.resultCode !== "0000") throw new Error(`TourAPI ${data.response?.header?.resultCode ?? res.status}`);

    const items: TourItem[] = [data.response.body.items?.item ?? []].flat();
    const places: Place[] = items
      .filter((it) => TYPES[it.contenttypeid] && Number(it.mapx) && Number(it.mapy))
      .map((it) => ({
        id: `tour:${it.contentid}`,
        name: it.title,
        type: TYPES[it.contenttypeid],
        address: [it.addr1, it.addr2].filter(Boolean).join(" "),
        lat: Number(it.mapy),
        lng: Number(it.mapx),
        image: it.firstimage ? it.firstimage.replace(/^http:/, "https:") : undefined,
      }));
    return Response.json({ places });
  } catch (e) {
    // 요청 주소에는 키가 들어 있으므로 메시지만 남김
    console.error("장소 검색 실패:", e instanceof Error ? e.message : e);
    return Response.json({ error: "장소를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요" }, { status: 502 });
  }
}
