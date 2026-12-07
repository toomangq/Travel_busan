import type { Category, CategoryId } from "@/types/attraction";

export const CATEGORIES: Category[] = [
  { id: "sights", label: "관광명소", color: "#ff2e17", icon: "★", priority: 1 },
  { id: "beaches", label: "해수욕장/바다", color: "#00abe7", icon: "≈", priority: 2 },
  { id: "parks", label: "공원/숲", color: "#3dbc75", icon: "♣", priority: 3 },
  { id: "themeparks", label: "테마파크/레저/체험", color: "#fc72b6", icon: "◆", priority: 4 },
  { id: "museums", label: "박물관/미술관/기념관", color: "#b4603d", icon: "▣", priority: 5 },
  { id: "performance", label: "전시/공연/영화", color: "#b62c98", icon: "♪", priority: 6 },
  { id: "temples", label: "사찰", color: "#548861", icon: "卍", priority: 7 },
  { id: "markets", label: "재래시장", color: "#e18375", icon: "●", priority: 8 },
  { id: "streets", label: "골목/거리", color: "#5c853a", icon: "▲", priority: 9 },
  { id: "culture-spaces", label: "복합문화공간", color: "#a22a25", icon: "■", priority: 10 },
  { id: "shopping", label: "백화점/쇼핑센터", color: "#4c2795", icon: "◇", priority: 11 },
  { id: "duty-free", label: "면세점", color: "#7a4fc9", icon: "◇", priority: 12 },
  { id: "hotels", label: "호텔", color: "#0065b7", icon: "H", priority: 13 },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  Category
>;
