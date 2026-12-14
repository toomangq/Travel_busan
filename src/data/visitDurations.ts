/**
 * 명소별 추천 머무는 시간(분): relaxed 여유 · normal 중간 · packed 빡빡. 일정 자동 생성에 사용할 값.
 * 호텔·면세점은 방문지에서 뺌. source "search" 는 웹 검색에서 소요 시간을 확인한 곳,
 * "estimate" 는 장소 성격으로 정한 추정값(여유 ≈ 중간×1.35, 빡빡 ≈ 중간×0.7) — 확인되는 대로 고칠 것.
 */
export type VisitDuration = { relaxed: number; normal: number; packed: number; source: "search" | "estimate"; note?: string;
  /** 운영시간·휴무일: 한국관광공사 TourAPI 원문 (없으면 확인 못 한 곳) */
  hours?: string;
  closed?: string;
};

export const VISIT_DURATIONS: Record<string, VisitDuration> = {
  p001: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 용두산공원
  p002: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "[하절기(5~9월)] 09:00~18:00[동절기(10~4월)] 09:00~17:00", closed: "연중무휴" }, // UN기념공원
  p003: { relaxed: 120, normal: 90, packed: 60, source: "estimate" }, // 을숙도생태공원
  p004: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 삼락생태공원
  p005: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 대저생태공원
  p006: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 온천천시민공원
  p007: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "05:00~24:00", closed: "연중무휴" }, // 부산시민공원
  p008: { relaxed: 200, normal: 150, packed: 110, source: "estimate", hours: "케이블카 이용시간[3월~10월]- 평일 09:30~17:30- 주말 09:30~18:00[11월]- 평일 10:00~17:30- 주말 09:30~17:30[12월~2월]- 평일 10:00~17:00- 주말 09:30~17:30※ 이용시간은 변동될 수 있으므로 홈페이지 참고", closed: "- 공원 : 연중무휴- 케이블카 : 매주 월요일" }, // 금강공원
  p009: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "- 하절기 09:00~18:00 (입장마감 17:30) - 동절기 09:00~17:00 (입장마감 16:30)", closed: "매주 화요일 (단, 월요일이 공휴일인 경우 그 다음 평일) / 1월1일 / 설날·추석 당일" }, // 해운대수목원
  p010: { relaxed: 160, normal: 120, packed: 80, source: "estimate", hours: "09:00~18:00 (입장마감 17:00)※ 사전 예약 필수", closed: "연중무휴" }, // 아홉산 숲
  p011: { relaxed: 160, normal: 120, packed: 80, source: "estimate", hours: "08:00~17:00", closed: "설날·추석 당일" }, // 치유의 숲
  p012: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // APEC 나루공원
  p013: { relaxed: 80, normal: 60, packed: 40, source: "estimate" }, // 금강식물원
  p014: { relaxed: 40, normal: 30, packed: 20, source: "estimate", hours: "07:00~24:00", closed: "연중무휴※ 실개천, 바닥분수는 매주 월요일 휴무" }, // 송상현광장
  p015: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 암남공원
  p016: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "06:00~21:00", closed: "연중무휴" }, // 화명생태공원
  p017: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "- 하절기(3월~10월) 09:00~18:00 (입장 마감 17:00)- 동절기(11월~2월) 09:00~17:00 (입장 마감 16:00)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음날 휴무) / 설·추석 연휴 / 1월 1일" }, // 화명수목원
  p018: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 수영사적공원
  p019: { relaxed: 200, normal: 150, packed: 110, source: "estimate", note: "넓은 곳: 일부 코스만 도는 기준", hours: "상시 개방", closed: "연중무휴" }, // 이기대공원
  p020: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:00~18:00", closed: "매주 월요일 (단, 공휴일이 월요일인 경우 그 다음 평일 휴관) / 1월 1일 / 설·추석 당일" }, // 부산민주공원
  p021: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "09:00~18:00", closed: "매주 월요일 (단, 월요일이 공휴일시 정상운영, 다음날 휴무)" }, // 사상근린공원
  p022: { relaxed: 240, normal: 180, packed: 130, source: "estimate", note: "넓은 곳: 일부 코스만 도는 기준", hours: "상시 개방", closed: "연중무휴" }, // 금정산성
  p023: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 동래읍성
  p024: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 초량이바구길
  p025: { relaxed: 200, normal: 150, packed: 110, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 감천문화마을
  p026: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 흰여울문화마을
  p027: { relaxed: 40, normal: 30, packed: 20, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 40계단 문화관광테마거리
  p028: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "상가별로 상이함", closed: "연중무휴" }, // BIFF거리
  p029: { relaxed: 40, normal: 30, packed: 20, source: "estimate", hours: "09:00~18:00 (입장마감 17:00)", closed: "매주 월요일 / 1월 1일" }, // 아미산전망대
  p030: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:00~18:00", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음날) / 1월 1일" }, // 낙동강하구에코센터
  p031: { relaxed: 80, normal: 60, packed: 40, source: "estimate" }, // 황령산봉수대
  p032: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:00~18:00 (입장 마감 17:00)", closed: "매달 첫째 월요일" }, // 누리마루APEC하우스
  p033: { relaxed: 160, normal: 120, packed: 80, source: "estimate" }, // 동래온천
  p034: { relaxed: 40, normal: 30, packed: 20, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 죽성드림세트장
  p035: { relaxed: 240, normal: 180, packed: 130, source: "estimate", note: "넓은 곳: 일부 코스만 도는 기준" }, // 오시리아 관광단지
  p036: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 달맞이길
  p037: { relaxed: 160, normal: 120, packed: 80, source: "estimate", hours: "매년 6월~9월 09:00~18:00 ※ 자세한 사항은 홈페이지 참조", closed: "연중무휴" }, // 해운대해수욕장
  p038: { relaxed: 160, normal: 120, packed: 80, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 광안리해수욕장
  p039: { relaxed: 160, normal: 120, packed: 80, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 다대포해수욕장
  p040: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "06:00~23:00", closed: "연중무휴" }, // 송도해수욕장
  p041: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 송정해수욕장
  p042: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "- 상시 개방- 해수욕장 개장 09:00~18:00", closed: "연중무휴" }, // 일광해수욕장
  p043: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 임랑해수욕장
  p044: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "[봄·여름(4~8월)]- 평일 20:00~20:20- 주말 20:00~20:20 / 21:00~21:20[가을(9~10월)]- 평일 19:30~19:50- 주말 19:30~19:50 / 20:30~20:50[주간 물놀이분수(5월~9월)]- 14:00 / 15:00 / 16:00 / 17:00 (매 정각마다 20분 운영)[야간 체험분수(4월~10월)]- 음악분수 1부 공연 종료 후 10분 (2부 후에는 미운영)", closed: "매주 월요일" }, // 다대포 꿈의 낙조분수
  p045: { relaxed: 30, normal: 20, packed: 10, source: "estimate", note: "바깥에서 보는 곳", hours: "상시 개방", closed: "연중무휴" }, // 광안대교
  p046: { relaxed: 40, normal: 30, packed: 20, source: "estimate", note: "바깥에서 보는 곳", hours: "상시 개방", closed: "연중무휴" }, // 영도대교
  p047: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 청사포
  p048: { relaxed: 200, normal: 150, packed: 110, source: "estimate", note: "넓은 곳: 일부 코스만 도는 기준", hours: "[하절기(3월~10월)]04:00~24:00[동절기(11월~2월)]05:00~24:00※ 자세한 사항은 홈페이지 참조", closed: "연중무휴" }, // 태종대
  p049: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 동백섬
  p050: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "- 하절기(6월~9월) 09:00~19:00 (입장 마감 18:50)- 동절기(10월~5월) 09:00~18:00 (입장 마감 17:50)※ 설·추석 당일은 12:00부터 개방", closed: "연중무휴" }, // 오륙도스카이워크
  p051: { relaxed: 120, normal: 90, packed: 60, source: "estimate", note: "대기 시간에 따라 크게 달라짐", hours: "- 1월~2월/12월 09:00~20:00- 3월~6월/9월~11월 09:00~21:00- 7월~8월 09:00~22:00※ 탑승권 발권 : 폐장시간 30분 전※ 악천후 또는 불가피한 사정으로 운영시간은 변경될 수 있으니 사전 확인 필수", closed: "연중무휴※ 기상 악화시 휴무 (홈페이지를 통한 실시간 공지)" }, // 송도해상케이블카
  p052: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "[하절기 (3월~9월)]09:00~18:00 (입장 마감 17:30)[동절기 (10월~2월)]09:00~17:30 (입장 마감 17:00)", closed: "매월 첫째, 셋째 월요일 / 설·추석 당일※ 자세한 사항은 전화문의 요망" }, // 송도용궁구름다리
  p053: { relaxed: 50, normal: 40, packed: 30, source: "estimate" }, // 바다빛미술관
  p054: { relaxed: 40, normal: 30, packed: 20, source: "estimate", note: "바깥에서 보는 곳" }, // 수영만요트경기장
  p055: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 장림포구
  p056: { relaxed: 490, normal: 360, packed: 250, source: "estimate", hours: "- 평일 10:00~20:00- 주말 10:00~21:00※ 자세한 사항은 홈페이지 참조", closed: "연중무휴" }, // 롯데월드 어드벤처 부산
  p057: { relaxed: 160, normal: 120, packed: 80, source: "estimate", note: "대기 시간에 따라 크게 달라짐", hours: "이용시설·일자별 이용시간 상이하므로 홈페이지 참조", closed: "연중무휴" }, // 스카이라인 루지 부산
  p058: { relaxed: 120, normal: 90, packed: 60, source: "estimate", note: "대기 시간에 따라 크게 달라짐", hours: "[해운대 해변열차] - 동절기(11, 12, 1, 2월) 09:00~19:00 - 간절기(3, 4, 10월) 09:00~19:30 - 성수기(5, 6, 9월) 09:00~20:30 - 극성수기(7, 8월) 09:00~21:30 [해운대 스카이캡슐] - 동절기(11, 12, 1, 2월) 08:30~18:00 - 간절기(3, 4, 10월) 08:30~18:30 - 성수기(5, 6, 9월) 08:30~19:30 - 극성수기(7, 8월) 08:30~20:30 ※ 자세한 사항은 홈페이지 참조", closed: "연중무휴" }, // 해운대 블루라인파크
  p059: { relaxed: 160, normal: 120, packed: 80, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 부산어린이대공원
  p060: { relaxed: 140, normal: 100, packed: 70, source: "estimate", hours: "[평일]- 10:00~19:00 (입장 마감 18:00)[주말·공휴일]- 10:00~20:00 (입장 마감 19:00)", closed: "연중무휴" }, // 부산아쿠아리움
  p061: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "10:00~21:00 (발권 마감 20:30)", closed: "연중무휴" }, // 부산엑스더스카이
  p062: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:30~17:20 (휴게시간 11:30~12:30)※ 기상 여건 등에 따라 탑승 기간 조정됨으로 자세한 사항은 홈페이지 참조 및 전화 문의 요망", closed: "연중무휴 ※ 기상 여건 등에 따라 탑승 기간 조정됨으로 자세한 사항은 홈페이지 참조 및 전화 문의 요망" }, // 태종대 오션플라잉 테마파크
  p063: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "[월요일~목요일]10:30~20:00 (입장 마감 19:00)[금요일~일요일]10:30~20:30 (입장 마감 19:30)", closed: "설·추석 당일※ 롯데몰 메종 동부산 휴무일과 같음" }, // 브릭캠퍼스 부산
  p064: { relaxed: 240, normal: 180, packed: 130, source: "estimate", hours: "09:30~18:00", closed: "매주 월요일~목요일" }, // 렛츠런파크
  p065: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:00~18:00 (휴게시간 12:00~13:00)※ 사전 예약제 운영 (전달 첫째 주 화요일 오전 9시 예약 오픈)", closed: "매주 월요일" }, // 삼진어묵체험관
  p066: { relaxed: 160, normal: 120, packed: 80, source: "estimate", hours: "시설 별로 상이", closed: "※ 시설 별로 상이" }, // 스포원파크
  p067: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "08:00~24:00※ 시설 별로 상이함", closed: "연중무휴" }, // 더베이101
  p068: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "08:00~22:00※ 시설별로 상이하므로 홈페이지 참조", closed: "연중무휴" }, // KT&G 상상마당 부산
  p069: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "10:00~24:00", closed: "연중무휴" }, // 밀락더마켓
  p070: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "10:00~22:00", closed: "연중무휴" }, // 피아크
  p071: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "- 일요일~목요일 11:00~22:00- 금요일~토요일 11:00~22:30", closed: "연중무휴" }, // 삼정타워
  p072: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "매일 09:00~21:00※ 시설별 상이하므로 홈페이지 참고", closed: "※ 시설별 상이하므로 홈페이지 참고" }, // F1963
  p073: { relaxed: 80, normal: 60, packed: 40, source: "estimate" }, // 미식일상
  p074: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:00~21:00", closed: "연중무휴" }, // 비콘그라운드
  p075: { relaxed: 50, normal: 40, packed: 30, source: "estimate" }, // 사상인디스테이션
  p076: { relaxed: 40, normal: 30, packed: 20, source: "estimate", hours: "10:00~19:00", closed: "매주 월요일" }, // 동구 문화플랫폼
  p077: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 해리단길
  p078: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 망미단길
  p079: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "매장별로 상이함", closed: "매장별로 상이함" }, // 전포공구길
  p080: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 전포 카페거리
  p081: { relaxed: 80, normal: 60, packed: 40, source: "estimate" }, // 온천천 카페거리
  p082: { relaxed: 80, normal: 60, packed: 40, source: "estimate" }, // 봉산마을 마실길
  p083: { relaxed: 160, normal: 120, packed: 80, source: "estimate", note: "넓은 곳: 일부 코스만 도는 기준" }, // 다대 바다누리길
  p084: { relaxed: 200, normal: 150, packed: 110, source: "estimate", hours: "10:30~ 20:00", closed: "홈페이지 참조" }, // 신세계백화점 센텀시티점
  p085: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "10:30-20:00", closed: "명절" }, // 롯데백화점 센텀시티점
  p086: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "10:30~20:00", closed: "※ 매월 1회 지정 휴무가 있음으로 홈페이지 참조 및 전화 문의" }, // 롯데백화점 부산본점
  p087: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "10:30-20:00", closed: "명절" }, // 롯데백화점 동래점
  p088: { relaxed: 120, normal: 90, packed: 60, source: "estimate" }, // 롯데백화점 광복점
  p089: { relaxed: 120, normal: 90, packed: 60, source: "estimate", closed: "연중무휴" }, // 커넥트현대
  p090: { relaxed: 80, normal: 60, packed: 40, source: "estimate" }, // NC백화점 해운대점
  p091: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "10:30-21:00", closed: "명절, 격월 1회" }, // NC백화점 부산대점
  p092: { relaxed: 200, normal: 150, packed: 110, source: "estimate" }, // 이케아 동부산점
  p093: { relaxed: 200, normal: 150, packed: 110, source: "estimate" }, // 롯데 프리미엄 아울렛
  p094: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "07:00~22:00", closed: "연중무휴" }, // 기장시장
  p095: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "09:00~22:00※ 점포 별로 상이함", closed: "연중무휴※ 점포 별로 상이함" }, // 해운대시장
  p096: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "05:00~22:00", closed: "매월 첫째, 셋째, 다섯째 화요일" }, // 자갈치시장
  p097: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "09:00~20:00※ 점포 별로 상이함", closed: "매주 일요일※ 점포 별로 상이함" }, // 국제시장
  p098: { relaxed: 80, normal: 60, packed: 40, source: "estimate" }, // 부전시장
  p099: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "08:00~20:00", closed: "※ 점포마다 상이함" }, // 구포시장
  p100: { relaxed: 120, normal: 90, packed: 60, source: "estimate" }, // 부평깡통야시장
  p101: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "08:00~20:00", closed: "※ 점포 별로 상이함" }, // 동래시장
  p102: { relaxed: 160, normal: 120, packed: 80, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름", hours: "※ 이용시설마다 상이하므로 홈페이지 참조", closed: "연중무휴" }, // 벡스코
  p103: { relaxed: 80, normal: 60, packed: 40, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름", hours: "※ 영화 및 공연·전시별로 상이하므로 홈페이지 참고", closed: "연중무휴" }, // 영화의전당
  p104: { relaxed: 160, normal: 120, packed: 80, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름", hours: "09:00~22:00 (고객지원센터 09:00~18:00 / 공휴일 제외)", closed: "매주 월요일" }, // 부산문화회관
  p105: { relaxed: 160, normal: 120, packed: 80, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름", hours: "09:00~22:00-고객지원센터 09:00~18:00 (공휴일 제외)", closed: "매주 월요일" }, // 부산시민회관
  p106: { relaxed: 160, normal: 120, packed: 80, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름", hours: "※ 이용시설에 따라 상이하므로 전화문의 요망", closed: "매주 월요일" }, // 해운대문화회관
  p107: { relaxed: 160, normal: 120, packed: 80, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름", hours: "09:00~18:00※ 시설별로 상이함", closed: "매주 월요일" }, // 금정문화회관
  p108: { relaxed: 240, normal: 180, packed: 130, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름" }, // 드림씨어터
  p109: { relaxed: 160, normal: 120, packed: 80, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름", hours: "※ 공연별 상이하므로 홈페이지 참고", closed: "※ 공연별 상이하므로 홈페이지 참고" }, // 국립부산국악원
  p110: { relaxed: 200, normal: 150, packed: 110, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름" }, // CGV DRIVE IN 영도
  p111: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "- 운영시간 09:00~18:00 - 견학시간(매주 금요일) 14:00~17:00※ 자세한 사항은 홈페이지 참조", closed: "매주 토요일, 일요일" }, // 부산영화촬영스튜디오
  p112: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "※ 전화 문의 방문 요망", closed: "※ 전화 문의 방문 요망" }, // 수영민속예술관
  p113: { relaxed: 160, normal: 120, packed: 80, source: "estimate", note: "공연·행사·상영 관람 기준, 실제 시간은 프로그램에 따름", hours: "공연별로 상이함", closed: "매주 월요일 / 1월 1일" }, // 부산콘서트홀
  p114: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "09:30~17:30", closed: "매주 월요일 / 설날·추석 당일 / 1월 1일" }, // 낙동강문화관
  p115: { relaxed: 40, normal: 30, packed: 20, source: "estimate", hours: "09:00~18:00", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 다음날 휴관) / 1월1일" }, // 동삼동패총전시관
  p116: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:30~17:00 (입장 마감 16:30)", closed: "매주 월요일 / 법정공휴일 / 개교기념일" }, // 동아대학교 석당박물관
  p117: { relaxed: 40, normal: 30, packed: 20, source: "estimate", hours: "- 평일 10:00~18:00- 주말 10:00~17:00", closed: "매주 월요일 / 설·추석 연휴 / 법정공휴일 (단, 3·1절과 광복절은 개관)" }, // 백산기념관
  p118: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:00~18:00 (입장 마감 17:00)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음날 휴관) / 1월 1일" }, // 복천박물관
  p119: { relaxed: 140, normal: 100, packed: 70, source: "estimate", hours: "10:00~18:00 (입장 마감 17:30)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음날을 휴관일로 함) / 1월 1일" }, // 부산시립미술관
  p120: { relaxed: 140, normal: 100, packed: 70, source: "estimate", hours: "10:00~18:00 (입장 마감 17:30)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 다음 날 휴관) / 1월 1일" }, // 부산현대미술관
  p121: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "- 평일 10:00~19:00 (입장 마감 18:00)- 주말 10:00~20:00 (입장 마감 19:00)", closed: "연중무휴 ※ 휴관 시 공식 홈페이지를 통해 공지" }, // 뮤지엄원
  p122: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "09:00~18:00 (입장 마감 17:00)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 다음날 휴관) / 1월 1일" }, // 부산박물관
  p123: { relaxed: 240, normal: 180, packed: 130, source: "estimate", hours: "09:30~17:30 (입장 마감 16:30)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음날 휴관) / 1월 1일 / 설·추석 당일" }, // 국립부산과학관
  p124: { relaxed: 180, normal: 150, packed: 120, source: "search", note: "검색: 약 2~3시간", hours: "- 평일 09:00~18:00- 주말 09:00~19:00", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음날 휴관)" }, // 국립해양박물관
  p125: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "09:00~18:00", closed: "매주 월요일(단, 월요일이 법정공휴일인 경우 다음날 휴관) / 1월 1일" }, // 임시수도기념관
  p126: { relaxed: 70, normal: 50, packed: 40, source: "estimate", hours: "09:00~18:00 (입장 마감 17:00)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음날 휴관) / 1월 1일" }, // 부산어촌민속관
  p127: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "10:00~19:00", closed: "매주 월요일" }, // 부산커피박물관 (휴무: 웹 검색 ktriptips·동구청 안내, 2026 운영 종료 가능성 보도)
  p128: { relaxed: 90, normal: 75, packed: 60, source: "search", note: "검색: 1시간~1시간 30분", hours: "09:00~18:00 (입장 마감 17:00)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음날 휴관) / 1월 1일" }, // 부산해양자연사박물관
  p129: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "09:00~18:00 (입장 마감 17:30)", closed: "매주 월요일 (단, 월요일이 법정공휴일이면 그 다음 날 휴관) / 1월 1일 / 설·추석 연휴" }, // 사상생활사박물관
  p130: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "10:00~18:00 (입장 마감 17:30)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 개관 후 다음날 휴관) / 1월 1일 / 설∙추석 전날 및 당일" }, // UN평화기념관
  p131: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "09:00~18:00 (입장 마감 17:00)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 다음날 화요일 휴관) / 1월 1일" }, // 부산근현대역사관
  p132: { relaxed: 180, normal: 140, packed: 120, source: "search", note: "검색: 약 2~3시간", hours: "10:00~20:00 (입장 마감 19:00)", closed: "연중무휴" }, // 아르떼뮤지엄
  p133: { relaxed: 110, normal: 80, packed: 60, source: "estimate", hours: "09:00~18:00 (입장 마감 17:30)", closed: "매주 월요일(단, 월요일이 공휴일인 경우 정상 개관) / 설·추석 연휴" }, // 수산과학관
  p134: { relaxed: 80, normal: 60, packed: 40, source: "estimate", closed: "매주 월요일 / 1월 1일 / 설·추석 당일" }, // 오륜대한국순교자박물관 (휴무: 웹 검색 yugacrew, 공공데이터 2024 기준)
  p135: { relaxed: 40, normal: 30, packed: 20, source: "estimate" }, // 부산광복기념관
  p136: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:00~18:00", closed: "매주 월요일 (단, 공휴일이 월요일인 경우 그 다음 평일 휴관) / 1월 1일 / 설·추석 당일" }, // 민주항쟁기념관 (휴무: 웹 검색 ktriptips 민주공원)
  p137: { relaxed: 140, normal: 100, packed: 70, source: "estimate", hours: "09:30~17:30 (입장 마감 17:00)", closed: "매주 월요일 (단, 월요일이 공휴일인 경우 그 다음 날) / 1월 1일 / 설·추석 당일" }, // 국립일제강제동원역사관
  p138: { relaxed: 120, normal: 90, packed: 60, source: "estimate", hours: "08:00~17:00", closed: "연중무휴" }, // 범어사
  p139: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 삼광사
  p140: { relaxed: 50, normal: 40, packed: 30, source: "estimate", hours: "[하절기(4월~9월)]09:00~21:00[동절기(10월~3월)]09:00~20:00", closed: "연중무휴" }, // 충렬사
  p141: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 장안사
  p142: { relaxed: 40, normal: 30, packed: 20, source: "estimate", hours: "상시 개방", closed: "연중무휴" }, // 복천사
  p143: { relaxed: 80, normal: 60, packed: 40, source: "estimate", hours: "09:00~17:30", closed: "연중무휴" }, // 홍법사
  p144: { relaxed: 110, normal: 80, packed: 60, source: "estimate", hours: "04:30~20:30", closed: "연중무휴" }, // 해동용궁사
  p165: { relaxed: 320, normal: 240, packed: 170, source: "estimate", note: "넓은 곳: 일부 코스만 도는 기준", hours: "상시 개방", closed: "연중무휴" }, // 가덕도
  p166: { relaxed: 40, normal: 30, packed: 20, source: "estimate" }, // 칠암항
  p167: { relaxed: 80, normal: 60, packed: 40, source: "estimate" }, // 대변항
  p168: { relaxed: 30, normal: 20, packed: 10, source: "estimate" }, // 오랑대
  p169: { relaxed: 30, normal: 20, packed: 10, source: "estimate" }, // 흰여울전망대
};
