## Travel Busan (부산 여행 설명 서비스)

## 프로젝트 개요
부산의 지도 중 명소를 표시해서 그 명소를 클릭하면 카드 형태의 정보가 보이는 서비스
각 카드 형태의 자료는 사진정보, 특징, 추천도, 주소, 위치정보 를 포함

## 기술 스택
- Next.js 16 (App Router)
- Tailwind CSS
- MongoDB Atlas (클릭 수 저장)
- Vercel (배포)

## 주요 기능
- 명소 Searching 기능
- 각 명소를 지역으로 선택하는 선택 Tree
- 지도를 확대해서 각 명소를 클릭하는 기능
- 최종 위의 방법으로 클릭하면 카드형태의 정보가 팝업 형태로 뜨는 기능

## 코드 규칙
- TypeScript 사용
- 컴포넌트는 src/components/ 아래에 작성
- 환경 변수는 .env.local에 저장 (절대 커밋하지 않음)
- 모바일 우선 반응형 디자인

## 지도
- 지도 API를 사용하지 않음. `2025_BUSANMAP.pdf` 1페이지(부산관광지도)에서 해안선·녹지를 추출해 일러스트 풍 SVG로 다시 그림
- 좌표계: viewBox `0 0 1600 1446` (PDF 1페이지 좌표 pt 기준 x-290, y-28). 명소·구 이름도 같은 좌표계
- 데이터: `src/data/busanMapPaths.ts`(해안선·녹지), `attractions.ts`(PDF 색인 목록 165곳), `districts.ts`(15구 1군), `categories.ts`(색인 분류 13개·색)
- 명소 데이터의 원본은 엑셀 `data/attractions.xlsx`(시트: 명소·분류·사용법). `src/data/attractions.ts`는 `npm run data:import`(`scripts/excel/import.mjs`)가 만드는 자동 생성 파일이라 직접 고치지 말 것 — 좌표 수정도 엑셀에서. `predev`/`prebuild`에서 자동 실행됨. 엑셀 열 구성은 `scripts/excel/schema.mjs`. 코드로 고친 내용을 엑셀에 되돌릴 때만 `npm run data:export -- --force`
- 카드(AttractionPopup) 순서: 분류 → 제목 → 정사각형 사진(+사진 출처) → 추천도 → 특징 → 주소·전화 → 카카오맵 링크(위도·경도). 주소·위경도 초기값은 카카오 장소 검색 결과. 원본 지도 격자(구역)는 엑셀에만 두고 카드에는 표시하지 않음
- 명소 사진: `public/images/attractions/<명소 이름>.jpg|jpeg|png|webp`. 엑셀 '사진' 칸이 비어 있으면 `data:import`가 이 파일을 자동으로 찾음(파일 이름 규칙은 `scripts/excel/schema.mjs`의 `photoBase`). 사진만 같은 이름으로 바꿔 넣으면 카드 사진이 바뀜
- 사진 수집: `scripts/photos/fetch-photos.mjs` — 한국관광공사 TourAPI(`.env.local`의 `TOURAPI_KEY`, 공공누리) 먼저, 없으면 위키미디어 공용(자유 라이선스, 한국어 위키백과 대표 사진). 저작권 때문에 일반 웹 검색 사진은 쓰지 않음. 출처는 엑셀 '사진 출처'에 기록해 카드에 표시. 받은 사진의 해시를 `photo-results.json`에 남겨, 직접 바꿔 넣은 사진은 덮어쓰지 않음. 엉뚱한 사진은 같은 파일에 `rejected: true`(모든 출처) 또는 `wikiRejected: true`로 표시해 다시 받지 않음. TourAPI 검색은 띄어쓰기를 구분하고 "갤럭시 OO백화점"처럼 안쪽 매장이 잡히므로, 이름 앞뒤에 지역명 외의 말이 붙은 결과는 받지 않음(`isSubPlace`)
- 명소 좌표 출처: PDF 1페이지 이름표 위치 → 없으면 2페이지 확대 지도에서 변환 → 그래도 없으면 주변 지명으로 추정(`approximate: true`, 17곳)
- 위치 검증: `scripts/verify-locations/` (카카오 로컬 API `fetch-kakao.mjs`(키: `.env.local`의 `KAKAO_REST_API_KEY`) 또는 OpenStreetMap `fetch-osm.mjs` 조회 → `analyze.mjs --source kakao|osm`으로 비교). 네이버 검색 API는 신규 앱 등록 목록에 없어 사용 못 함. 관광지도 자체가 도심을 과장한 그림 지도라 실제 좌표와 30~40 정도 차이는 정상. 기준은 원본 PDF의 아이콘 위치이고, 큰 차이가 나면 원본과 겹쳐 보고 판단할 것
- 컴포넌트: `src/components/map/` — BusanMap(본체), AttractionLayer(마커·이름표 겹침 처리), AttractionPopup, MapDecorations, useMapViewport(확대/이동)
- 주요 명소: 엑셀 '주요 명소' 열(Y, 원본 PDF 색인에서 형광펜 표시한 41곳). 지도에서 큰 원+흰 별 마커, 파란 이름표(`FEATURED_COLOR`, 이름표 배치 우선), 카드 제목도 파란색+오른쪽 '★ 추천' 배지
- 확대 단계: 축소 상태에서는 구·군 이름만, 화면 1px당 지도 0.85단위보다 확대하면 마커+이름표 (`AttractionLayer.tsx`의 `MARKER_U`/`LABEL_U`)
- 이동·확대 성능: 드래그·핀치·휠·flyTo 중에는 SVG를 다시 그리지 않음. 화면보다 사방 50%(모바일 640px 미만은 20%, `overscanFor`) 넓게 그려 둔 그림판 div를 CSS transform으로만 밀고 늘리고(`live` 카메라, ref), 손을 떼거나 휠이 멈추거나(160ms) 여백을 벗어나거나 2배 넘게 늘어나면 `cam` 상태로 한 번 다시 그림(`useMapViewport.ts`). 움직이는 동안 컨테이너에 `data-moving`이 붙어 장식 애니메이션이 멈춤(`globals.css`). 명소 이름표는 여백까지 포함한 `renderSize` 기준으로 계산
- 글자·테두리는 확대 배율과 관계없이 화면에서 일정한 크기가 되도록 `u`(1px당 지도 단위)를 곱해서 그림
- 도로: `src/data/busanRoads.ts`(일반 도로·큰 도로, 육지 위만). `scripts/map-extract/roads.mjs`가 PDF 벡터 선(회색 #9b9c9f 0.35pt = 일반 도로 중심선, 주황 #ff9358 1.15pt·#ffba75 2.3pt = 큰 도로)에서 뽑음. 흰 선은 글자 테두리와 섞여 있어 안 씀. 큰 도로가 낙동강을 건너는 짧은 물 위 구간(x≤760, 길이≤90)은 끊지 않고 이어 `ROAD_BRIDGE_PATH`로 다리 상판을 그림. 지도에서는 녹지 위·장식 아래에 여린 색으로 그림. 수영강·온천천(`busanRivers.ts`)을 따라 달리는 도로는 `pushFromRivers`가 강변(강 폭/2 + 4~4.5)으로 밀어내고, 짧게 건너는 곳은 다리(큰 도로 `ROAD_BRIDGE_PATH`, 일반 도로 길이 30 이하 `ROAD_MINOR_BRIDGE_PATH`)로 그림. 강 좌표를 바꾸면 `roads.mjs`를 다시 실행
- 도시철도: `src/data/busanSubway.ts`(노선 6개 선 + 역 127곳). `scripts/map-extract/subway.mjs`가 PDF의 1.15pt 노선 색 선과 역 원 안의 번호 글자(글꼴 g_d0_f8)에서 뽑음. 환승역(태극 기호)은 번호가 없어 스크립트의 `TRANSFERS` 표(원본 오른쪽 아래 노선도 기준)로 채움("119·219"처럼 노선별 번호). 원본 오타(경전철 불암이 109로 인쇄)는 `LABEL_FIX`로 110. 그리기는 `SubwayLayer.tsx` — 노선 선은 도로 묶음 바로 위에 흐린 노선 색, 역 점은 `STATION_U`(0.85)보다, 역 번호는 `STATION_LABEL_U`(0.42)보다 확대하면 보임. 역 이름은 스크립트의 `NAMES` 표(노선도 기준, 노선도 글자에 있는지 자동 확인) → 번호가 보이는 단계에서 역에 커서를 대면(모바일은 탭, 2.5초 뒤 닫힘) `StationTooltip` 말풍선으로 "OO역 + 노선". 원본 밖의 역(월내)은 `SubwayLayer.tsx`의 `EXTRA_STATIONS`에 손으로 추가. 명소 이름표는 지도 오른쪽 끝(`MAP_WIDTH`)을 넘으면 마커 왼쪽에 둠
- 동백섬·해운대 해변(페이지 2x 좌표 x 2760~3000, y 1620~1860)은 원본에서 연한 확대 박스로 덧칠돼 있고 섬 목이 좁아 일반 처리(close 7)로는 바다로 메워짐 → `seg.cjs`에서 이 구역만 색으로 따로 분류(파랑=바다, 분홍·베이지·초록빛=육지, 흰 글씨·도로는 가까운 쪽)
- 강줄기: 수영강·온천천은 원본에서 가늘고 도로·글씨에 가려 육지 구멍으로는 조각난 가짜 호수가 됨 → `seg.cjs`의 `NO_WATER` 상자에서 물을 지우고, `src/data/busanRivers.ts`(원본 강 그림을 따라 손으로 짚은 중심선·폭)로 따로 그림. 육지 모양(`land-clip`)으로 잘라 바다·회동수원지와 이어짐. 강물은 바다와 같은 그라데이션(`#sea`, 지도 좌표 기준)으로 칠하고, 강 자리는 육지·해안선을 마스크(`river-cut`)로 비우며, 강어귀(`RIVER_MOUTHS`) 둘레는 해안 물결·밝은 테두리·그림자를 흐리게 지워(`mouth-cut`) 강과 바다 사이에 경계선이 안 생김. 강 좌표를 바꾸면 `RIVER_MOUTHS`(중심선이 해안선과 만나는 점)도 다시 구할 것. 센텀 쪽 명소(영화의전당·신세계·롯데 센텀·APEC나루공원·뮤지엄원)는 실제처럼 강 동쪽에 둠
- 명소 마커는 육지 위에 있어야 함(다리·케이블카·구름다리·스카이워크·요트경기장 제외). 해안선을 바꾸면 바다 위로 밀린 명소가 없는지 다시 확인하고, 좌표는 엑셀에서 고칠 것. 강변 명소는 가장 가까운 육지가 강 건너편일 수 있으니 방향을 확인
- 추출 스크립트: `scripts/map-extract/` (pdfjs-dist, @napi-rs/canvas, sharp, potrace 필요 — 프로젝트 의존성 아님)
- 교통 거점: `src/data/transportHubs.ts`(부산역·부전역 KTX, 김해공항, 부산종합버스터미널 — 카카오 로컬 API 좌표를 같은 곳 도시철도 역 좌표에 맞춰 지도 좌표로 환산) + `TransportHubLayer.tsx`. 카드 없이 지도에만 표시. 확대 x5 미만은 애니메이션 일러스트(KTX·비행기·버스)+이름표, x5 이상은 그림이 사라지고 다른 명소처럼 점+이름표(`HUB_ART_MAX_ZOOM`). 애니메이션은 `globals.css`의 `hub-*`
- 해안선 수작업 보정: 부산역 동쪽에서 원본 PDF의 "KORAIL 부산역" 글자 때문에 바다가 육지 쪽으로 가늘게 파고든 갈고리 모양이 생겨, `busanMapPaths.ts`의 `LAND_PATH`에서 그 구간(x 703~735, y 1014~1032) 4개 곡선을 직선에 가까운 곡선 하나로 직접 바꿈. `seg.cjs`→`build.cjs`로 해안선을 다시 만들면 이 보정이 사라지니 다시 적용할 것. 같은 이유로 `busanRoads.ts`의 일반 도로도 이 구간(부산역~중앙대로, x 676~737·y 979~1100)을 `roads.mjs` 재생성 결과에 예전 선을 덧붙여 보정함(재생성만 하면 이 구간 도로가 끊김 → 재생성 뒤 예전 선과 비교해 다시 붙일 것)

## 검색
- 명소 이름 검색은 앱 안 165곳만 대상(카카오 장소 검색 안 씀). 로직은 `src/lib/attractionSearch.ts`(순수 함수: 띄어쓰기·대소문자·기호 무시, 초성 2글자부터, 점수 = 완전 100 > 앞부분 80 > 포함 60 > 주소 30, 최대 8개), 화면은 `src/components/search/AttractionSearch.tsx`(combobox, BusanMap 안 — 데스크톱 오른쪽 위, 모바일 제목 아래). 결과를 고르면 마커 클릭과 같은 `select()`를 부름
- 검색 로직 확인: `npm run check:search` (`scripts/check-search.mjs`, Node의 TS 실행으로 실제 데이터에 돌림). 지도 휠·드래그 핸들러는 `<svg>`에만 붙어 있어 검색창 위 조작은 지도로 넘어가지 않음

- 지도에 없는 곳: 검색창의 `더 찾아보기` → `src/app/api/places/route.ts`(한국관광공사 TourAPI `searchKeyword2`, 부산만, 키는 `.env.local`의 `TOURAPI_KEY` — 배포 환경에도 필요). 결과는 `PlaceResults.tsx`, 담으면 버킷 항목의 `place`에 저장. 지도에는 `PlaceLayer.tsx`가 📍 핀으로 표시(`src/lib/mapProjection.ts`가 가까운 명소 10곳 기준으로 위도·경도 → 지도 좌표 환산, 대략적인 위치). 카카오 로컬 검색 결과는 약관상 ID·URL만 저장 가능해서 쓰지 않음(카카오맵은 링크로만)

## 일정 만들기
- 버킷리스트 `일정 만들기` → `src/components/plan/`(패널·지도 동선). 계산은 `src/lib/itinerary.ts`(순수 함수), 데이터 변환은 `src/lib/planData.ts`, 구·군→생활권 6개는 `src/lib/zones.ts`
- 여행 Style 하루 기준(`DAY_LIMIT`, 사용자 결정): 여유 9.5h·5곳, 중간 11h·8곳, 빽빽 14h·11곳. 하루 시간에 점심·저녁 식사 포함(합계 여유 3h, 중간 2.5h, 빽빽 2h, 아침 제외) → 관람+이동은 그만큼 뺀 시간 안에서
- 날짜 나누기(`planTrip`): 예전 방식(`legacyPlanTrip`, 한 줄로 잇고 순서대로 자르기)의 날 수를 넘지 않게, 동네로 묶은 시작안 → 날짜 사이 옮기기·바꾸기로 날마다 고르게·동네 적게·이동 짧게. 날마다 숙소에서 나가 숙소로 돌아오는 고리로 순서를 정함. 점수 가중치는 `WEIGHTS`(이동 몇 분과 같은 무게). 같은 방문지면 담은 순서와 관계없이 같은 결과(id 정렬, 난수 없음). 계획·측정은 `.omc/plans/itinerary-optimization.md`
- 모바일 일정 시트(여행 일정·자세히 편집하기 공통 `sheetClass`·`SheetHandle`, `PlanDay.tsx`): 최대 85dvh로 펼쳐지고, 지도 빈 곳 탭(마커·드래그·두 번 탭 제외, `BusanMap`의 `onMapClick`)이나 손잡이·제목을 누르면 제목 줄만 남기고 접힘/다시 펼침. 펼친 동안 모바일 검색창은 숨김(`hideOnMobile`), 지도 맞추기(`planInset`)는 접힌 상태 기준. 명소 카드는 모바일에서 검색창 아래까지만 높아짐(`max-sm:max-h`)
- 일정 로직 확인: `npm run check:itinerary` (`scripts/check-itinerary.mjs`, 실제 데이터로 무작위 여행을 예전·새 방식으로 돌려 비교·규칙 확인). 로직을 고치면 꼭 돌릴 것
- 자세히 편집하기: 자동 일정 패널의 `✏️ 자세히 편집하기` → `plan/PlanEditor.tsx`(같은 패널 자리). 데이터·순수 함수는 `src/lib/planEdit.ts`, localStorage `travel-busan:plan`에 방문지 id·구·군 id만 저장(숙소 이름·좌표·카카오 값 저장 안 함). 숙소는 날 경계마다 하나(`anchors`, 길이 = 날 수 + 1, Day d = `anchors[d]→anchors[d+1]`, 가운데가 밤별 숙소). 숙소를 바꾸면 그 앞뒤 두 날만 순서를 다시 짬(`routeDay`, 양 끝 고정 편도) — 날짜 배정까지 다시 나누기는 아직 없음(사용자 결정, 계획 B단계: `.omc/plans/itinerary-edit-lodging.md`). 편집 후 버킷에서 뺀 곳은 일정에서 빠지고, 새로 담은 곳은 `아직 안 넣은 곳`으로. 확인: `npm run check:plan-edit`. Day 카드는 자동·편집 공통 `plan/PlanDay.tsx`. 편집 화면의 `← 여행 일정으로 돌아가기`는 고친 내용을 그대로 두고 여행 일정 패널로 돌아감 — 고친 일정이 있으면 여행 일정 패널도 그 일정(밤별 숙소·날짜)을 보여 주고 Style·방법·숙소 고르기는 숨김. 여행 일정 패널의 `↺ 초기화`는 고친 일정을 지우고 코드가 짠 자동 일정으로(설정은 고친 일정의 Style·방법과 가장 많이 묵은 숙소를 이어받음 — 자동 패널 설정은 저장되지 않으므로). 편집 화면의 `↺ 초기화`는 편집 화면에 남은 채 자동 일정으로 다시 채움(편집 화면의 Style·방법 + 자동 패널의 숙소, 시작 날짜 유지)
- 휴무일: 공휴일 달력 `src/data/holidays.ts`는 `npm run data:holidays`(`scripts/holidays/build-holidays.mjs`)가 만드는 자동 생성 파일. 2026~2030을 고정 공휴일 + 음력 표(`LUNAR`, 설·추석·부처님오신날) + 대체공휴일 규칙으로 계산하고, 공공데이터포털 "특일 정보"(한국천문연구원) 키(`HOLIDAY_API_KEY` 또는 `TOURAPI_KEY`, 활용 신청 필요)가 되면 받아진 해를 공식 목록으로 덮어씀 — 대체·임시공휴일·선거일 때문에 해마다 한 번 다시 돌릴 것. 판단은 `src/lib/closures.ts` `closureOn`(휴무 글자 → 규칙, 박물관·문화공간은 설·추석 연휴 3일 "휴무일 수 있음" — 사용자 결정). 확인 `npm run check:closures`. 화면: 시작 날짜가 있으면 `src/lib/planClosures.ts`가 날마다 판단 → `PlanDay` 방문지 줄 빨강(휴무)·주황 점선(휴무일 수 있음)+작은 안내, Day 제목에 🎌 공휴일·`휴무 N곳`, 패널 위 `ClosureAlert`(누르면 그날로), 지도 번호 원에 빨간 고리. 자동 일정이 휴무를 피해 배정하는 건 아직 없음(`.omc/plans/closure-warnings.md`)
- 이동시간은 카카오 경로 API 값. 값은 저장·AI 전달이 어렵다는 담당자 답변이 있어 메모리에만 두고 일정 창을 닫으면 버림(저장·캐시 금지). 일정은 직선거리 추정으로 바로 보여 주고, 패널 아래 `🔄 카카오 이동시간 반영`을 눌렀을 때만 조회(사용자 결정 — 전 조합을 미리 받아 코드에 넣는 방식은 저장 제한·호출량 때문에 안 함). 쿼터 때문에 전 조합은 조회하지 않음: 직선거리 추정으로 짠 일정에 든 구간만 조회 → 그 값으로 다시 짜기(최대 3회) → 남은 구간은 순서를 둔 채 조회(`src/lib/legTimes.ts`, `plan/useKakaoTrip.ts`, 사용자 결정). 일정 한 번에 최대 150번, 연달아 5번 실패하면 나머지는 추정. 계산 함수(`planTrip`·`buildDay`·`routeDay`)는 구간 시간 함수 `LegFn`을 받음. 조회값으로 늘어난 날은 하루 기준을 넘을 수 있고 화면에 경고가 뜸. 대중교통은 검색 시간 × 1.15(대기 포함), 자동차는 × 1.2, 편집 화면의 시작 날짜상 토·일이면 × 1.5(1.2에 곱하지 않음, 공휴일은 해당 없음) — 추정값에도 같은 자동차 배수. 도보를 포함한 모든 이동시간은 5분 단위 올림(`roundUp5`) — 모두 사용자 결정. 조회 전 추정식은 `estimateLeg`(카카오 표본에 맞춘 √km 식). 배포에는 `KAKAO_REST_API_KEY` 필요. 확인 `npm run check:leg-times`
- 숙소 위치는 구·군 단위. 모르는 사람은 `숙소 이름으로 찾기`(`plan/LodgingSearch.tsx` → `src/app/api/lodging/route.ts`, 카카오 키워드 검색, 부산 rect, 숙박 분류 먼저)로 찾고, 고르면 주소의 구·군만 `originId`로 넘김. 숙소 이름·주소·좌표는 저장하지 않음(사용자 결정)

## 폰트
- Pretendard. Google Fonts에 없어서 jsDelivr CDN으로 `src/app/layout.tsx`에서 불러옴

## 임시 미리보기 주소 (모바일·외부 확인용)
사용자가 "임시 주소"를 달라고 하면 **Cloudflare 퀵 터널**로 만든다 (localtunnel은 비밀번호 화면·끊김 문제가 있어 쓰지 않음)
1. 개발 서버: `npx next dev -p 3100` (3000번은 사용자가 쓰는 서버일 수 있으니 피함. 이미 3100이 떠 있으면 `netstat -ano | grep 3100`으로 확인)
2. 터널: `"/c/Program Files (x86)/cloudflared/cloudflared.exe" tunnel --url http://localhost:3100` 를 백그라운드로 실행하고 로그에서 `https://*.trycloudflare.com` 주소를 찾아 알려줌 (계정·로그인 불필요, 비밀번호 화면 없음)
3. `next.config.ts`의 `allowedDevOrigins`에 `*.trycloudflare.com`이 있어야 함 (없으면 개발 서버가 외부 도메인 요청을 막아 지도가 안 뜨고 파란 화면만 나옴)
4. 알려주기 전에 헤드리스 Edge(`msedge.exe --headless=new --window-size=420,800 --virtual-time-budget=25000 --screenshot=<절대경로>`)로 모바일 크기 캡처를 떠서 지도가 실제로 뜨는지 확인
5. 주소는 PC가 켜져 있고 터널 프로세스가 살아 있는 동안만 유효, 주소를 아는 누구나 접속 가능하다고 함께 안내. 확인이 끝나면 터널·서버 프로세스를 정리
