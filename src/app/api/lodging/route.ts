import type { NextRequest } from "next/server";
import { ORIGINS } from "@/lib/planData";

const DISTRICTS = new Set(ORIGINS.map((o) => o.district));

/**
 * 숙소 이름 → 부산 구·군. 카카오 키워드 검색은 ID·URL 외에는 저장할 수 없으므로
 * 이름·주소는 고를 때 보여 주기만 하고, 앱은 우리 구·군 목록 값만 남긴다. 캐시하지 않는다.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 40) return Response.json({ error: "검색어는 2~40글자로 입력해 주세요" }, { status: 400 });
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return Response.json({ error: "숙소 검색이 아직 설정되지 않았어요" }, { status: 503 });

  // rect: 부산 전체 (서쪽·남쪽·동쪽·북쪽). 에어비앤비처럼 아파트·오피스텔 이름도 찾도록 분류는 제한하지 않음
  const params = new URLSearchParams({ query: q, rect: "128.75,34.88,129.32,35.40", size: "15" });
  try {
    const res = await fetch(`https://dapi.kakao.com/v2/local/search/keyword.json?${params}`, {
      headers: { Authorization: `KakaoAK ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Kakao ${res.status}`);
    const data = await res.json();
    const docs: Record<"place_name" | "address_name" | "road_address_name" | "category_group_code", string>[] = data.documents ?? [];
    const results = docs
      .map((d) => {
        // "부산 해운대구 우동 1408" → 해운대구
        const [city, district] = d.address_name.split(" ");
        return city?.startsWith("부산") && DISTRICTS.has(district)
          ? { name: d.place_name, address: d.road_address_name || d.address_name, district, lodging: d.category_group_code === "AD5" }
          : null;
      })
      .filter((r) => r !== null)
      // 숙박 분류를 먼저 (순서는 카카오 정확도 순 유지)
      .sort((a, b) => Number(b.lodging) - Number(a.lodging));
    return Response.json({ results }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("숙소 검색 실패:", e instanceof Error ? e.message : e);
    return Response.json({ error: "숙소를 찾지 못했어요. 잠시 뒤 다시 시도해 주세요" }, { status: 502 });
  }
}
