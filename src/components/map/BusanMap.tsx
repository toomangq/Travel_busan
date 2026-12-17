"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import LanguageSwitcher from "../i18n/LanguageSwitcher";
import { GREEN_PATH, LAND_PATH, MAP_HEIGHT, MAP_WIDTH } from "@/data/busanMapPaths";
import { FOOT_BRIDGES, RIVER_MOUTHS, RIVERS, riverPath } from "@/data/busanRivers";
import { ROAD_BRIDGE_PATH, ROAD_MAJOR_PATH, ROAD_MINOR_BRIDGE_PATH, ROAD_MINOR_PATH } from "@/data/busanRoads";
import { DISTRICTS } from "@/data/districts";
import type { SubwayStation } from "@/data/busanSubway";
import type { Attraction } from "@/types/attraction";
import AttractionLayer, { MARKER_U } from "./AttractionLayer";
import AttractionPopup from "./AttractionPopup";
import PlaceLayer, { type PlacedPlace } from "./PlaceLayer";
import PlacePopup from "./PlacePopup";
import FoodLayer, { useBucketFood, type FoodAnchor, type PlacedFood } from "./FoodLayer";
import { FoodPopup } from "./NearbyFood";
import PlanLayer from "../plan/PlanLayer";
import PlanPanel, { type PlanSettings } from "../plan/PlanPanel";
import { planTrip, type DayPlan, type LegFn, type Stop, type TravelMode } from "@/lib/itinerary";
import { PLAN_KEY, fromAuto, loadPlan, loadPlanRaw, mainAnchor, savePlan, setStyle, syncWithBucket, type EditedPlan } from "@/lib/planEdit";
import { planClosures } from "@/lib/planClosures";
import PlanEditor from "../plan/PlanEditor";
import useKakaoTrip from "../plan/useKakaoTrip";
import type { DayEnds } from "../plan/PlanLayer";
import { ORIGINS, editedTrip, toStops } from "@/lib/planData";
import { latLngToMap } from "@/lib/mapProjection";
import AttractionSearch from "../search/AttractionSearch";
import BucketPanel from "../bucket/BucketPanel";
import { useBucket } from "../bucket/BucketContext";
import { Compass, LandDecorations, SeaDecorations, SkyDecorations } from "./MapDecorations";
import TransportHubLayer from "./TransportHubLayer";
import SubwayStations, { STATION_LABEL_U, StationTooltip, SubwayLines } from "./SubwayLayer";
import { useMapViewport } from "./useMapViewport";
import { ROUTE_BY_ID, ROUTES, type Route } from "@/data/routes";
import { blockedReason } from "@/lib/routeStorage";
import MyPlansPanel, { MyPlansButton } from "../saved/MyPlansPanel";
import PlanReport from "../saved/PlanReport";
import SavePlanDialog from "../saved/SavePlanDialog";
import type { LoginProvider } from "@/auth";
import { useSavedPlans } from "../saved/useSavedPlans";
import { type PlanSnapshot, type SavedPlan } from "@/lib/savedPlans";
import RouteCard from "../routes/RouteCard";
import RouteLayer from "../routes/RouteLayer";
import RoutePanel from "../routes/RoutePanel";
import { useRouteSelection } from "../routes/useRouteSelection";

type PlanResult = {
  days: DayPlan[];
  ends: DayEnds[];
  mode: TravelMode;
  weekend?: boolean[];
  skipped: string[];
  stops: Stop[];
  unplaced: Stop[];
  edited: EditedPlan | null;
};
const NO_PLAN: PlanResult = { days: [], ends: [], mode: "transit", skipped: [], stops: [], unplaced: [], edited: null };

/** 바다 사각형 (지도보다 넉넉히) */
const SEA_RECT = { x: -2000, y: -2000, w: MAP_WIDTH + 4000, h: MAP_HEIGHT + 4000 };
const riverPaths = Object.fromEntries(RIVERS.map((r) => [r.name, riverPath(r.points)]));

export default function BusanMap({ title, logins }: { title: React.ReactNode; logins: LoginProvider[] }) {
  const { t, attractions, district, bridge } = useI18n();
  const { containerRef, stageRef, svgRef, cam, size, renderSize, stageStyle, viewBox, ready, zoom, zoomIn, zoomOut, reset, flyTo, fitTo, wasDrag, repaint, handlers } =
    useMapViewport({ width: MAP_WIDTH, height: MAP_HEIGHT });
  const [selected, setSelected] = useState<Attraction | null>(null);
  const { items: bucketItems, remove, replace: replaceBucket } = useBucket();
  /** 핀을 눌러 연 '지도에 없는 곳' */
  const [placeId, setPlaceId] = useState<string | null>(null);
  /** all: 전체 명소 / bucket: 내가 담은 곳만 */
  const [viewMode, setViewMode] = useState<"all" | "bucket">("all");
  const bucketOrder = useMemo(() => new Map(bucketItems.map((b, i) => [b.id, String(i + 1)])), [bucketItems]);
  // 담은 곳 중 지도에 없는 곳은 위도·경도를 그림 지도 좌표로 환산해 핀으로 표시
  const places = useMemo<PlacedPlace[]>(
    () => bucketItems.flatMap((b) => (b.place ? [{ ...b.place, ...latLngToMap(b.place.lat, b.place.lng) }] : [])),
    [bucketItems],
  );
  const openPlace = places.find((p) => p.id === placeId) ?? null;
  // 버킷에서 빠져 카드가 사라졌으면 id 도 지움 (나중에 다시 담을 때 카드가 저절로 열리지 않게)
  if (placeId !== null && !openPlace) setPlaceId(null);
  // 담은 곳 주위 500m 맛집 마커. 누르면 작은 카드 (그곳을 버킷에서 빼면 마커와 함께 사라짐)
  const foodAnchors = useMemo<FoodAnchor[]>(
    () => [...attractions.filter((a) => bucketOrder.has(a.id)), ...places],
    [attractions, bucketOrder, places],
  );
  const foods = useBucketFood(foodAnchors);
  const [foodId, setFoodId] = useState<number | null>(null);
  const openFood = foods.find((f) => f.id === foodId) ?? null;
  if (foodId !== null && !openFood) setFoodId(null);
  const closeFood = useCallback(() => setFoodId(null), []);
  // 모아보기 중에 버킷리스트가 비면 빈 지도가 남지 않게 전체 지도로
  if (viewMode === "bucket" && bucketItems.length === 0) setViewMode("all");
  /** 추천 루트: 체크한 루트는 지도에 경로선(새로고침해도 유지), routeId 는 카드가 열린 루트 */
  const { selection: routeSelection, checked: checkedRoutes, toggle: toggleRouteSelection, reset: resetRoutes, restore: restoreRoutes } = useRouteSelection();
  const [routeId, setRouteId] = useState<string | null>(null);
  /** 추천 루트 목록 열림. 루트 카드의 ✕ 를 누르면 다시 목록으로 */
  const [routePanelOpen, setRoutePanelOpen] = useState(false);
  /** 체크·해제 때 버킷리스트에 담고 뺀 결과 안내 (카드에 표시) */
  const [routeNotice, setRouteNotice] = useState<{ routeId: string; text: string; key: number; warn?: boolean } | null>(null);
  // 담기·빼기 안내는 2초만 (globals.css 의 hint-bubble-short 길이와 같게). 새 안내가 오면 다시 셈
  useEffect(() => {
    if (!routeNotice) return;
    const t = setTimeout(() => setRouteNotice(null), 2000);
    return () => clearTimeout(t);
  }, [routeNotice]);
  const openRoute = routeId ? (ROUTE_BY_ID.get(routeId) ?? null) : null;
  const shownRoutes = useMemo(() => ROUTES.filter((r) => checkedRoutes.has(r.id)), [checkedRoutes]);
  // 지도에 선을 그릴 루트: 체크한 루트 + 카드를 열어 둘러보는 루트
  const drawnRoutes = useMemo(() => ROUTES.filter((r) => r.path.length && (checkedRoutes.has(r.id) || r.id === routeId)), [checkedRoutes, routeId]);
  // 일정 만들기에 넣을 걷기 루트 (체크된 것): 루트마다 묶음 방문지 하나 (planData.walkStop)
  const planWalks = useMemo(() => shownRoutes.filter((r) => r.group === "walking"), [shownRoutes]);
  // 체크한 루트가 여행 Style·방법을 고정하면 (놓칠 수 없는 명소 루트마다 다름) 그 값으로 일정을 짬
  const styleLock = shownRoutes.find((r) => r.planStyle)?.planStyle ?? null;
  // 일정 만들기: 설정이 바뀌거나 담은 곳이 바뀌면 다시 계산
  const [planOpen, setPlanOpen] = useState(false);
  /** 숙소 위치 안내 말풍선: 일정 화면을 열 때 한 번 */
  const [originHint, setOriginHint] = useState(false);
  const hideOriginHint = useCallback(() => setOriginHint(false), []);
  const [planDay, setPlanDay] = useState<number | null>(null);
  const [planSettings, setPlanSettings] = useState<PlanSettings>({ intensity: "normal", mode: "transit", originId: "" });
  /** 화면과 계산에 쓰는 설정. 고정이 풀리면 사용자가 골랐던 planSettings 로 돌아감 */
  const settings = useMemo<PlanSettings>(() => (styleLock ? { ...planSettings, ...styleLock } : planSettings), [planSettings, styleLock]);
  /** 자세히 편집하기에서 고친 일정 (일정 만들기를 열 때 불러옴). 있으면 여행 일정 화면도 이 일정을 보여 줌. editing 이면 편집 화면 */
  const [edited, setEdited] = useState<EditedPlan | null>(null);
  const [editing, setEditing] = useState(false);
  /** 이 탭이 마지막으로 읽거나 쓴 편집 일정 저장값 (다른 탭이 바꿨는지 확인용) */
  const planRaw = useRef<string | null>(null);
  /** 모바일: 일정 시트를 접어 지도를 봄 (지도를 탭하거나 손잡이를 눌러 접기·펼치기) */
  const [planCollapsed, setPlanCollapsed] = useState(false);
  /** 일정 저장 창 (연 순간의 일정), 내 일정 목록, 보고서로 연 저장본 id */
  const [saving, setSaving] = useState<PlanSnapshot | null>(null);
  /** 자동 일정을 그대로 저장했을 때의 저장본 id: 이어서 고치거나 다시 저장하면 덮어쓰기를 고를 수 있게 */
  const [autoSavedId, setAutoSavedId] = useState<string | null>(null);
  const [myPlansOpen, setMyPlansOpen] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  const { list: savedPlans } = useSavedPlans();
  const [loginFailed, setLoginFailed] = useState(false);
  // 로그인하고 돌아오면(?plans) 또는 취소·실패하면(?error) 내 일정을 다시 열어 줌
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (!q.has("plans") && !q.has("error")) return;
    const id = requestAnimationFrame(() => {
      window.history.replaceState(null, "", window.location.pathname); // 새로고침해도 다시 열리지 않게
      setLoginFailed(q.has("error"));
      setMyPlansOpen(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const report = savedPlans.find((s) => s.id === reportId) ?? null;
  const lastMapTap = useRef(0);
  const togglePlan = () => setPlanCollapsed((c) => !c);
  /** 접힌 일정 시트(제목 줄) 위로 지도 버튼·배율 표시를 올림 (모바일) */
  const aboveSheet = planOpen ? "max-sm:bottom-[calc(4.25rem+env(safe-area-inset-bottom))]" : "";
  /** 지도 빈 곳을 누르면 열린 카드(명소·장소·루트)를 닫음. 열린 카드가 없고 일정이 열려 있으면 시트 접기·펼치기(모바일만, 두 번 탭 확대는 제외) */
  const onMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (wasDrag() || (e.target as Element).closest("[data-marker]")) return;
    if (selected || openPlace || openFood || (openRoute && !planOpen)) {
      setFoodId(null);
      setSelected(null);
      setPlaceId(null);
      setRouteId(null);
      setRouteNotice(null);
      lastMapTap.current = performance.now();
      return;
    }
    if (!planOpen || window.innerWidth >= 640) return;
    const now = performance.now();
    const double = now - lastMapTap.current < 300;
    lastMapTap.current = now;
    if (!double) togglePlan();
  };
  // 구간 시간을 받아 일정을 만드는 함수. 카카오 조회는 useKakaoTrip 이 맡음
  const computePlan = useMemo(() => {
    if (!planOpen) return null;
    return (leg: LegFn, weekendLeg: LegFn): PlanResult => {
      if (edited) {
        const { stops, skipped } = toStops(bucketItems, styleLock?.intensity ?? edited.intensity, planWalks);
        const origin = (id: string) => ORIGINS.find((o) => o.id === id) ?? null;
        // 고정값과 다르게 고쳐 둔 일정은 날짜 배정은 두고 Style·방법만 바꿈
        const base =
          styleLock && (edited.intensity !== styleLock.intensity || edited.mode !== styleLock.mode)
            ? setStyle(edited, styleLock, { stops, anchorOf: origin, leg })
            : edited;
        // 버킷에서 뺀 곳은 일정에서도 빠지고, 새로 담은 곳은 "아직 안 넣은 곳"으로
        const { plan: synced, unplaced } = syncWithBucket(base, stops);
        const { days, ends, weekend } = editedTrip(synced, stops, leg, weekendLeg);
        return { days, ends, mode: synced.mode, weekend, skipped, stops, unplaced, edited: synced };
      }
      const { stops, skipped } = toStops(bucketItems, settings.intensity, planWalks);
      const origin = ORIGINS.find((o) => o.id === settings.originId) ?? null;
      const days = planTrip(stops, settings.intensity, settings.mode, origin, leg);
      return { days, ends: days.map(() => ({ start: origin, end: origin })), mode: settings.mode, skipped, stops, unplaced: [], edited: null };
    };
  }, [planOpen, edited, bucketItems, settings, styleLock, planWalks]);
  const { trip, leg, ...kakao } = useKakaoTrip(computePlan);
  const plan = trip ?? NO_PLAN;
  const closedIds = useMemo(
    () => new Set((planClosures(plan.days, plan.edited?.startDate) ?? []).flatMap((c) => Object.keys(c.stops))),
    [plan.days, plan.edited?.startDate],
  );
  // 버킷과 맞춘 결과(빠진 곳 제거)를 저장해 둠: 뺐다가 다시 담은 곳은 원래 날이 아니라 "아직 안 넣은 곳"으로
  // 명소 루트가 고정한 Style·방법(plan.edited 에 들어 있음)은 저장하지 않음: 루트를 풀면 원래 고른 값과 순서로
  const editedSynced = plan.edited && edited ? syncWithBucket(edited, plan.stops).plan : null;
  useEffect(() => {
    // 다른 탭이 편집 일정을 바꿨으면 덮어쓰지 않음 (아래 storage 이벤트로 곧 그 일정을 불러옴)
    if (!editedSynced || editedSynced === edited || loadPlanRaw() !== planRaw.current) return;
    savePlan(editedSynced);
    planRaw.current = loadPlanRaw();
    setEdited(editedSynced);
  }, [editedSynced, edited]);
  // 다른 탭에서 편집 일정이 바뀌면(저장한 일정 다시 수정하기 등) 이 탭도 그 일정으로
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== PLAN_KEY) return;
      const next = loadPlan((id) => ORIGINS.some((o) => o.id === id));
      planRaw.current = loadPlanRaw();
      setEdited(next);
      if (!next) setEditing(false);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const editedNow = useRef(edited);
  useEffect(() => {
    editedNow.current = edited;
  }, [edited]);
  const updateEdited = (p: EditedPlan | null) => {
    setEdited(p);
    savePlan(p);
    planRaw.current = loadPlanRaw();
  };
  const activeDay = planDay !== null && planDay < plan.days.length ? planDay : null;
  // 모아보기에서는 담은 순서 번호, 전체 보기에서는 담김 표시(✓)
  const bucketBadges = useMemo(
    () => (viewMode === "bucket" ? bucketOrder : new Map(bucketItems.map((b) => [b.id, "✓"]))),
    [viewMode, bucketOrder, bucketItems],
  );
  const shown = useMemo(
    () => (viewMode === "bucket" ? attractions.filter((a) => bucketOrder.has(a.id)) : attractions),
    [viewMode, bucketOrder, attractions],
  );
  // 커서를 댄(터치는 탭한) 역 → 역 이름 말풍선
  const [station, setStation] = useState<{ s: SubwayStation; touch: boolean } | null>(null);
  const hoverStation = useCallback((s: SubwayStation | null, touch = false) => setStation(s ? { s, touch } : null), []);
  useEffect(() => {
    if (!station?.touch) return;
    const timer = setTimeout(() => setStation(null), 2500); // 터치로 띄운 말풍선은 잠시 뒤 닫음
    return () => clearTimeout(timer);
  }, [station]);

  // 모바일: 화면(일정 창·편집 화면·접기·Day·명소 카드)이 바뀔 때마다 다시 그리게 함
  useEffect(() => {
    if (window.innerWidth < 640) repaint();
  }, [repaint, planOpen, editing, planCollapsed, planDay, viewMode, checkedRoutes, kakao.loading, plan.days]);
  // 카드(명소·장소·맛집·루트)는 열 때만, 투명도를 건드리지 않는 가벼운 방식으로 다시 그림 (닫을 때는 안 함: 전체가 깜빡이지 않게)
  const cardOpen = selected !== null || placeId !== null || foodId !== null || routeId !== null;
  useEffect(() => {
    if (cardOpen && window.innerWidth < 640) repaint(true);
  }, [repaint, cardOpen, selected, placeId, foodId, routeId]);

  const u = cam.u;
  // 역 번호가 사라질 만큼 축소하면 말풍선도 지움 (다시 확대했을 때 엉뚱한 곳에 남지 않게)
  if (station && u >= STATION_LABEL_U) setStation(null);
  // 축소 상태에서는 구·군 이름만, 확대하면 명소 마커로 자연스럽게 전환
  /** 축소 상태 기준 굵기(지도 단위)와, 확대했을 때 화면에서의 최대 굵기(px) 중 작은 값 */
  const px = (base: number, maxPx: number) => Math.min(base, maxPx * u);
  const dotScale = Math.min(1, u);
  const districtOpacity = Math.min(1, Math.max(0, (u - (MARKER_U - 0.05)) / 0.15));

  const showBucketOnMap = () => {
    const pts = [...attractions.filter((a) => bucketOrder.has(a.id)), ...places];
    if (!pts.length) return;
    setRouteId(null);
    setSelected(null);
    setPlaceId(null);
    setFoodId(null);
    setViewMode("bucket");
    fitTo(pts);
  };
  /** 일정 패널이 가리는 영역: 좁은 화면은 접었을 때 남는 제목 줄(시트를 접으면 지도가 맞춰져 있게), 넓은 화면은 왼쪽 384px */
  const planInset = () => (window.innerWidth < 640 ? { bottom: 72 } : { left: 384 });
  const openPlan = () => {
    setRouteId(null);
    setSelected(null);
    setPlaceId(null);
    setFoodId(null);
    setPlanDay(null);
    setViewMode("bucket");
    setPlanOpen(true);
    setPlanCollapsed(false);
    const saved = loadPlan((id) => ORIGINS.some((o) => o.id === id));
    planRaw.current = loadPlanRaw();
    setEdited(saved);
    setAutoSavedId(null);
    setOriginHint(!saved && !planSettings.originId);
    setEditing(false);
    const origin = ORIGINS.find((o) => o.id === planSettings.originId);
    const pts = [...attractions.filter((a) => bucketOrder.has(a.id)), ...places, ...(origin ? [origin] : [])];
    fitTo(pts, planInset());
  };
  /** 고른 날(없으면 전체)의 방문지 + 그날 출발·도착 숙소로 지도 맞추기 */
  const showDay = (d: number | null) => {
    setPlanDay(d);
    const idx = d === null ? plan.days.map((_, i) => i) : [d];
    const pts = idx.flatMap((i) => [...plan.days[i].stops, ...[plan.ends[i]?.start, plan.ends[i]?.end].filter((o) => o != null)]);
    if (pts.length) fitTo(pts, planInset());
  };
  /** 지금 자동 일정을 편집·저장할 모양으로 */
  const autoPlan = (): EditedPlan => ({
    ...fromAuto(plan.days, settings.originId, settings.intensity, settings.mode),
    ...(autoSavedId && { savedId: autoSavedId }),
  });
  /** 자세히 편집하기: 고친 일정이 있으면 그대로 이어서, 없으면 자동 일정을 복사해 시작 */
  const startEdit = () => {
    if (!edited) updateEdited(autoPlan());
    setEditing(true);
    setPlanDay(null);
  };
  /** 일정 저장 창 열기: 지금 화면의 일정 + 버킷·루트 체크. 고친 적 없으면 자동 일정을 그대로 저장 */
  const openSave = () =>
    setSaving({
      plan: plan.edited ?? autoPlan(),
      items: bucketItems,
      routes: routeSelection,
    });
  /** 저장한 일정을 다시 수정: 버킷·루트 체크·편집 일정을 저장 당시로 되돌리고 편집 화면을 엶 (사용자 결정). 잃는 게 있으면 먼저 확인 */
  const editSaved = (s: SavedPlan) => {
    const key = (p: EditedPlan) => JSON.stringify([p.intensity, p.mode, p.days, p.anchors, p.startDate ?? ""]);
    const ids = (list: string[]) => [...list].sort().join();
    const current = plan.edited ?? edited ?? loadPlan();
    const same =
      (!bucketItems.length || ids(bucketItems.map((b) => b.id)) === ids(s.items.map((b) => b.id))) &&
      (!checkedRoutes.size || ids([...checkedRoutes]) === ids(s.routes.checked)) &&
      (!current || [s, ...savedPlans].some((x) => key(x.plan) === key(current)));
    if (!same && !window.confirm(t("saved.replaceConfirm"))) return;
    replaceBucket(s.items);
    restoreRoutes(s.routes);
    updateEdited({ ...s.plan, savedId: s.id });
    setPlanSettings((p) => ({ ...p, originId: mainAnchor(s.plan) }));
    setReportId(null);
    setMyPlansOpen(false);
    setRouteId(null);
    setRouteNotice(null);
    setSelected(null);
    setPlaceId(null);
    setFoodId(null);
    setPlanDay(null);
    setViewMode("bucket");
    setPlanCollapsed(false);
    setOriginHint(false);
    setEditing(true);
    setPlanOpen(true);
    const inBucket = new Set(s.items.map((b) => b.id));
    const pts = [
      ...attractions.filter((a) => inBucket.has(a.id)),
      ...s.items.flatMap((b) => (b.place ? [latLngToMap(b.place.lat, b.place.lng)] : [])),
      ...ORIGINS.filter((o) => s.plan.anchors.includes(o.id)),
    ];
    if (pts.length) fitTo(pts, planInset());
  };
  const exitBucketView = () => {
    setRouteId(null);
    setSelected(null);
    setPlaceId(null);
    setFoodId(null);
    setViewMode("all");
  };

  /** 루트 카드 열기 + 경로가 카드에 가리지 않게 지도 맞추기 */
  const selectRoute = (r: Route) => {
    if (planOpen) return;
    setSelected(null);
    setPlaceId(null);
    setFoodId(null);
    setRouteId(r.id);
    // 경로선이 없는 루트는 경유 명소 전체가 보이게
    const stops = new Set(r.stops);
    fitTo(
      r.path.length ? r.path.map(([x, y]) => ({ x, y })) : attractions.filter((a) => stops.has(a.id)),
      window.innerWidth < 640 ? { bottom: Math.round(size.h * 0.6) } : { left: 340 },
    );
  };
  /** 체크: 경유 명소를 버킷리스트에 담음 / 해제: 그때 담긴 곳만 뺌. 카드는 열거나 닫지 않음 (사용자 결정) */
  const toggleRoute = (id: string, on: boolean) => {
    const blocked = on ? blockedReason(checkedRoutes, id, ROUTE_BY_ID) : null;
    if (blocked) {
      setRouteNotice({ routeId: id, text: t(blocked), key: Date.now(), warn: true });
      return;
    }
    const res = toggleRouteSelection(id, on);
    const r = ROUTE_BY_ID.get(id);
    if (on && r) {
      const parts: string[] = [];
      if (res.added.length) parts.push(t(r.path.length ? "route.addedVia" : "route.addedMain", { n: res.added.length }));
      if (res.skipped.length) parts.push(t("route.skipped", { n: res.skipped.length }));
      if (!res.added.length && !res.skipped.length) parts.push(t(r.path.length ? "route.alreadyVia" : "route.alreadyMain"));
      if (res.added.length) parts.push(t("route.undoNote"));
      setRouteNotice({ routeId: id, text: parts.join(" · "), key: Date.now() });
    } else if (!on) {
      setRouteNotice(res.removed.length ? { routeId: id, text: t("route.removedCount", { n: res.removed.length }), key: Date.now() } : null);
    }
  };

  /** 버킷리스트 전체 비우기: 루트 체크를 모두 풀고 루트 카드도 닫음. 편집하던 일정도 지움 (사용자 결정, 저장한 일정은 남음) */
  const clearRoutes = () => {
    resetRoutes();
    setRouteNotice(null);
    setRouteId(null);
    updateEdited(null);
    setAutoSavedId(null);
    setEditing(false);
    setPlanDay(null);
  };

  /** 카드를 연 곳으로 이동. 일정이 열려 있으면 모바일은 시트를 접고, 넓은 화면은 일정 패널·카드 오른쪽에 보이게 */
  const focusOn = (x: number, y: number) => {
    const nu = Math.min(u, 0.5);
    const left = !planOpen || size.w < 640 ? 0 : size.w < 900 ? 384 : 730;
    if (planOpen) setPlanCollapsed(true);
    flyTo(x - (left / 2) * nu, y, nu);
  };

  const selectFood = (f: PlacedFood) => {
    setRouteId(null);
    setSelected(null);
    setPlaceId(null);
    setFoodId(f.id);
    if (planOpen) setPlanCollapsed(true);
  };

  const selectPlace = (p: PlacedPlace) => {
    setFoodId(null);
    setRouteId(null);
    setSelected(null);
    setPlaceId(p.id);
    focusOn(p.x, p.y);
  };

  const select = (a: Attraction) => {
    setFoodId(null);
    setRouteId(null);
    setPlaceId(null);
    setSelected(a);
    focusOn(a.x, a.y);
  };

  return (
    <div className="flex h-full w-full flex-col">
    {/* 제목·검색창: 지도 밖 위쪽 띠 (확대해도 지도 북쪽을 가리지 않게) */}
    <header className="relative z-[52] flex shrink-0 flex-col items-center gap-2 bg-[#fff3d6] px-3 pb-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] sm:flex-row sm:justify-between max-[480px]:px-2">
      {/* 모바일: 제목 줄 오른쪽 끝 / 넓은 화면: 검색창 오른쪽(맨 끝)에 언어 변경 버튼 */}
      <div className="flex w-full items-center justify-between gap-2 sm:contents">
        {title}
        <LanguageSwitcher className="sm:order-last" />
      </div>
      {/* 검색 결과 목록이 띠를 늘리지 않고 지도 위로 펼쳐지게 자리만 잡아 둠 */}
      <div className="relative h-[50px] w-full sm:ml-auto sm:w-80 max-[480px]:h-[46px]">
        <AttractionSearch
          hideOnMobile={planOpen && !planCollapsed}
          onSelect={(a) => {
            setViewMode("all"); // 검색한 곳은 전체 지도에서 보여줌
            select(a);
          }}
        />
      </div>
    </header>
    {/* overflow-clip: hidden 은 화면 밖 마커에 초점이 가면(Tab) 브라우저가 이 상자를 스크롤해 버튼·카드까지 밀려남 */}
    <div ref={containerRef} data-sheet-up={(planOpen && !planCollapsed) || undefined} data-plan-open={planOpen || undefined} className="relative min-h-0 w-full flex-1 overflow-hidden supports-[overflow:clip]:overflow-clip bg-[#7cc8ec]">
      {/* 그림판: 화면보다 넓게 그려 두고, 움직이는 동안에는 이 div만 CSS transform으로 밀고 늘림 (useMapViewport) */}
      {/* 모바일에서는 항상 떠 있는 큰 레이어를 만들지 않음: 지도 조각이 일정 시트 위에 덮여 그려지는 문제 */}
      <div ref={stageRef} data-stage className="absolute origin-center sm:will-change-transform" style={stageStyle}>
      <svg
        ref={svgRef}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        className={`block h-full w-full touch-none select-none outline-none cursor-grab active:cursor-grabbing transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}
        role="application"
        aria-label={t("map.aria")}
        tabIndex={0}
        {...handlers}
        onClick={onMapClick}
      >
        <defs>
          {/* 바다 색. 강물도 같은 그라데이션을 써서 강어귀에서 색이 이어지게 지도 좌표 기준으로 둠 (예전 바다 사각형 기준 70%·70%·80%와 같음) */}
          <radialGradient
            id="sea"
            gradientUnits="userSpaceOnUse"
            cx={SEA_RECT.x + SEA_RECT.w * 0.7}
            cy={SEA_RECT.y + SEA_RECT.h * 0.7}
            r={SEA_RECT.w * 0.8}
            gradientTransform={`translate(0 ${SEA_RECT.y + SEA_RECT.h * 0.7}) scale(1 ${SEA_RECT.h / SEA_RECT.w}) translate(0 ${-(SEA_RECT.y + SEA_RECT.h * 0.7)})`}
          >
            <stop offset="0%" stopColor="#5bb4e5" />
            <stop offset="100%" stopColor="#8fd5f2" />
          </radialGradient>
          <pattern id="land-dots" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform={`scale(${dotScale})`}>
            <circle cx="6" cy="6" r="1.6" fill="#f0d9b0" />
            <circle cx="20" cy="20" r="1.6" fill="#f0d9b0" />
          </pattern>
          <pattern id="green-dots" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform={`scale(${dotScale})`}>
            <circle cx="5" cy="5" r="2" fill="#86c46d" />
            <circle cx="16" cy="15" r="2" fill="#86c46d" />
          </pattern>
          {/* 강줄기 자리: 육지·해안선을 비워 강과 바다(호수)가 이어지게 */}
          <mask id="river-cut" maskUnits="userSpaceOnUse" x={SEA_RECT.x} y={SEA_RECT.y} width={SEA_RECT.w} height={SEA_RECT.h}>
            <rect x={SEA_RECT.x} y={SEA_RECT.y} width={SEA_RECT.w} height={SEA_RECT.h} fill="#fff" />
            {RIVERS.map((r) => (
              <path key={r.name} d={riverPaths[r.name]} fill="none" stroke="#000" strokeWidth={r.width} strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </mask>
          {/* 강어귀 둘레: 해안 물결·밝은 테두리·그림자를 흐리게 지움 */}
          <filter id="mouth-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <mask id="mouth-cut" maskUnits="userSpaceOnUse" x={SEA_RECT.x} y={SEA_RECT.y} width={SEA_RECT.w} height={SEA_RECT.h}>
            <rect x={SEA_RECT.x} y={SEA_RECT.y} width={SEA_RECT.w} height={SEA_RECT.h} fill="#fff" />
            <g filter="url(#mouth-blur)">
              {RIVER_MOUTHS.map((m) => (
                <circle key={m.name} cx={m.x} cy={m.y} r={m.r} fill="#000" />
              ))}
            </g>
          </mask>
          {/* 강줄기를 육지 안에서만 그리기 위한 육지 모양 */}
          <clipPath id="land-clip">
            <path d={LAND_PATH} clipRule="evenodd" />
          </clipPath>
        </defs>

        {/* 바다 */}
        <rect x={SEA_RECT.x} y={SEA_RECT.y} width={SEA_RECT.w} height={SEA_RECT.h} fill="url(#sea)" />
        <SeaDecorations />

        {/* 강줄기 자리는 비움 (강과 바다가 만나는 곳에 해안선이 생기지 않게) */}
        <g mask="url(#river-cut)">
          <g mask="url(#mouth-cut)">
            {/* 해안 물결(흰 거품 테두리) */}
            <path className="map-foam" d={LAND_PATH} fill="none" stroke="#ffffff" strokeWidth={px(26, 18)} strokeLinejoin="round" opacity="0.45" />
            <path d={LAND_PATH} fill="none" stroke="#bfe9fb" strokeWidth={px(12, 9)} strokeLinejoin="round" />
            {/* 육지 그림자 */}
            <path d={LAND_PATH} fill="#2d6f96" fillRule="evenodd" opacity="0.35" transform={`translate(${px(7, 5)} ${px(11, 7)})`} />
          </g>
          {/* 육지 본체 → 질감 */}
          <path d={LAND_PATH} fill="#fff1d6" fillRule="evenodd" stroke="#4a3426" strokeWidth={px(4, 3)} strokeLinejoin="round" />
          <path d={LAND_PATH} fill="url(#land-dots)" fillRule="evenodd" />
        </g>

        {/* 녹지(산·공원) */}
        <path d={GREEN_PATH} fill="#a6dc86" stroke="#6fae58" strokeWidth={px(3, 2)} strokeLinejoin="round" />
        <path d={GREEN_PATH} fill="url(#green-dots)" />

        {/* 강줄기 (수영강·온천천): 테두리 → 물. 바다·호수와 만나는 끝은 육지 모양으로 잘라 이어지게 */}
        <g clipPath="url(#land-clip)" fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" aria-hidden="true">
          {RIVERS.map((r) => (
            <path key={r.name} d={riverPaths[r.name]} stroke="#4a3426" strokeWidth={r.width + 2 * px(2, 1.5)} />
          ))}
          {RIVERS.map((r) => (
            <path key={r.name} d={riverPaths[r.name]} stroke="url(#sea)" strokeWidth={r.width} />
          ))}
          {/* 물빛 (강어귀에서는 흐려지며 사라짐) */}
          <g mask="url(#mouth-cut)">
            {RIVERS.map((r) => (
              <path key={r.name} d={riverPaths[r.name]} stroke="#bfe9fb" strokeWidth={r.width * 0.28} opacity="0.6" />
            ))}
          </g>
        </g>

        {/* 도로 (원본 지도의 도로를 여리게) */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" aria-hidden="true">
          {/* 일반 도로가 수영강·온천천을 건너는 작은 다리: 테두리 → 상판 → 도로 */}
          <path d={ROAD_MINOR_BRIDGE_PATH} stroke="#4a3426" strokeWidth={px(4.2, 4.6)} strokeLinecap="butt" opacity="0.7" />
          <path d={ROAD_MINOR_BRIDGE_PATH} stroke="#fff6e3" strokeWidth={px(2.6, 3)} strokeLinecap="butt" />
          <path d={ROAD_MINOR_PATH} stroke="#d9bf94" strokeWidth={px(1.3, 1.8)} opacity="0.55" />
          {/* 큰 도로가 강(낙동강·수영강)을 건너는 다리: 테두리 → 상판 */}
          <path d={ROAD_BRIDGE_PATH} stroke="#4a3426" strokeWidth={px(6.5, 7)} strokeLinecap="butt" opacity="0.8" />
          <path d={ROAD_BRIDGE_PATH} stroke="#fff6e3" strokeWidth={px(4.2, 4.6)} strokeLinecap="butt" />
          <path d={ROAD_MAJOR_PATH} stroke="#f3a86b" strokeWidth={px(2.6, 3.4)} opacity="0.5" />
        </g>

        {/* 보행 다리 (걷기 루트가 강을 건너는 곳, 예: 수영2호교): 테두리 → 상판 → 난간 점선, 확대하면 이름 */}
        <g pointerEvents="none" aria-hidden="true">
          {FOOT_BRIDGES.map((b) => {
            const d = `M${b.from[0]} ${b.from[1]} L${b.to[0]} ${b.to[1]}`;
            const [mx, my] = [(b.from[0] + b.to[0]) / 2, (b.from[1] + b.to[1]) / 2];
            return (
              <g key={b.name}>
                <path d={d} stroke="#4a3426" strokeWidth={px(7, 9)} strokeLinecap="round" />
                <path d={d} stroke="#fff6e3" strokeWidth={px(4.6, 6)} strokeLinecap="round" />
                <path d={d} stroke="#c9a77a" strokeWidth={px(1, 1.3)} strokeDasharray={`${px(1.6, 2)} ${px(1.6, 2)}`} />
                {u < 0.45 && (
                  <text
                    x={mx}
                    y={my}
                    dx={-14 * u}
                    dy={-10 * u}
                    textAnchor="end"
                    fontSize={11 * u}
                    fontWeight={700}
                    fill="#6b5240"
                    stroke="#fffaf0"
                    strokeWidth={3 * u}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                  >
                    {bridge(b.name)}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {/* 도시철도 노선 (도로처럼 여리게) */}
        <SubwayLines px={px} />

        <LandDecorations />

        {/* 구·군 이름 (화면에서 일정한 크기) */}
        {districtOpacity > 0 && (
          <g style={{ opacity: districtOpacity }} pointerEvents="none" aria-hidden="true">
            {DISTRICTS.map((d) => (
              <text
                key={d.name}
                x={d.x}
                y={d.y}
                dy="0.35em"
                textAnchor="middle"
                fontSize={(size.w < 480 ? 13 : 16) * u}
                fontWeight={800}
                letterSpacing={0.5 * u}
                fill="#4a3426"
                stroke="#fffaf0"
                strokeWidth={4.5 * u}
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                {district(d.name)}
              </text>
            ))}
          </g>
        )}

        {/* 추천 루트 경로선 (체크한 루트만). 역 점보다 아래에 그려 시작·끝 역의 말풍선이 가리지 않게. 일정이 열려 있으면 숨김 */}
        {!planOpen && <RouteLayer routes={drawnRoutes} u={u} activeId={routeId} onSelect={selectRoute} wasDrag={wasDrag} />}

        {/* 역 점·역 번호 (확대했을 때만) */}
        <SubwayStations u={u} onHover={hoverStation} />

        <TransportHubLayer u={u} zoom={zoom} />

        <SkyDecorations />

        {/* 담은 곳 주위 맛집. 명소 마커를 가리지 않게 그 아래에 그림 */}
        <FoodLayer foods={foods} u={u} selectedId={foodId} onSelect={selectFood} wasDrag={wasDrag} />

        <AttractionLayer
          attractions={shown}
          alwaysShow={viewMode === "bucket"}
          badges={bucketBadges}
          cam={cam}
          size={renderSize}
          selectedId={selected?.id ?? null}
          onSelect={select}
          wasDrag={wasDrag}
        />

        <PlaceLayer
          places={places}
          u={u}
          selectedId={placeId}
          onSelect={selectPlace}
          wasDrag={wasDrag}
          showLabels={viewMode === "bucket" || u < MARKER_U}
          badges={bucketBadges}
        />

        {planOpen && <PlanLayer days={plan.days} ends={plan.ends} active={activeDay} u={u} closedIds={closedIds} />}

        {station && u < STATION_LABEL_U && <StationTooltip s={station.s} cam={cam} size={size} />}

        <Compass x={1500} y={1340} />
      </svg>
      </div>

      {/* 확대/축소 컨트롤 */}
      <div className={`absolute right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col items-end gap-2 max-[480px]:right-2 ${aboveSheet}`}>
        <MyPlansButton onClick={() => setMyPlansOpen(true)} />
        <BucketPanel
          onSelect={select}
          onPlan={openPlan}
          onSelectPlace={(id) => {
            const p = places.find((x) => x.id === id);
            if (p) selectPlace(p);
          }}
          viewMode={viewMode} onShowOnMap={showBucketOnMap} onExitView={exitBucketView}
          onRemoveRoute={(id) => toggleRoute(id, false)}
          onClearRoutes={clearRoutes} />
        {[
          { label: t("common.zoomIn"), text: "+", onClick: zoomIn },
          { label: t("common.zoomOut"), text: "−", onClick: zoomOut },
          { label: t("common.fitAll"), text: "⟲", onClick: reset },
        ].map((b) => (
          <button
            key={b.label}
            type="button"
            aria-label={b.label}
            title={b.label}
            onClick={b.onClick}
            className="grid h-11 w-11 place-items-center rounded-2xl border-[3px] border-[#4a3426] bg-[#fffaf0] text-2xl font-bold leading-none text-[#4a3426] shadow-[3px_4px_0_#4a3426] transition active:translate-y-0.5 active:shadow-[2px_2px_0_#4a3426] max-[480px]:h-10 max-[480px]:w-10 max-[480px]:text-xl"
          >
            {b.text}
          </button>
        ))}
      </div>

      <div className={`pointer-events-none absolute left-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] rounded-full border-2 border-[#4a3426] bg-[#fffaf0]/90 px-3 py-1 text-xs font-bold text-[#4a3426] sm:text-sm max-[480px]:left-2 ${aboveSheet}`}>
        x{zoom.toFixed(1)}
        {u > MARKER_U && <span className="ml-1.5 font-medium opacity-70">{t("map.zoomHint")}</span>}
      </div>

      <RoutePanel
        checked={checkedRoutes}
        onToggle={toggleRoute}
        onOpenRoute={(r) => {
          setRouteNotice(null);
          selectRoute(r);
        }}
        notice={routeNotice}
        hidden={planOpen}
        open={routePanelOpen}
        onOpenChange={(open) => {
          setRoutePanelOpen(open);
          setRouteNotice(null);
          if (!open) return;
          // 목록과 카드는 같은 자리라 겹치지 않게
          setSelected(null);
          setPlaceId(null);
          setFoodId(null);
          setRouteId(null);
        }}
      />
      {openRoute && !planOpen && (
        <RouteCard
          key={openRoute.id}
          route={openRoute}
          notice={routeNotice?.routeId === openRoute.id ? routeNotice : null}
          blocked={!!blockedReason(checkedRoutes, openRoute.id, ROUTE_BY_ID)}
          saved={checkedRoutes.has(openRoute.id)}
          onToggle={(on) => toggleRoute(openRoute.id, on)}
          onSelectStop={(a) => {
            setViewMode("all");
            select(a);
          }}
          onClose={() => {
            // 루트 카드를 닫으면 추천 루트 목록으로 돌아감
            setRouteId(null);
            setRouteNotice(null);
            setRoutePanelOpen(true);
          }}
        />
      )}
      {selected && <AttractionPopup key={selected.id} attraction={selected} onClose={() => setSelected(null)} />}
      {planOpen && editing && plan.edited && (
        <PlanEditor
          plan={plan.edited}
          locked={!!styleLock}
          days={plan.days.map((day, d) => ({ day, ...plan.ends[d] }))}
          unplaced={plan.unplaced}
          skipped={plan.skipped}
          kakao={kakao}
          leg={leg}
          stops={plan.stops}
          active={activeDay}
          onActive={showDay}
          onChange={updateEdited}
          onSave={openSave}
          onReset={() => {
            // 편집 화면의 Style·방법, 자동 일정 패널의 숙소로 다시 자동 계산 (시작 날짜는 유지)
            const cur = plan.edited!;
            const origin = ORIGINS.find((o) => o.id === planSettings.originId) ?? null;
            const days = planTrip(toStops(bucketItems, cur.intensity, planWalks).stops, cur.intensity, cur.mode, origin, leg);
            const fresh = fromAuto(days, planSettings.originId, cur.intensity, cur.mode);
            updateEdited({ ...fresh, ...(cur.startDate && { startDate: cur.startDate }), ...(cur.savedId && { savedId: cur.savedId }) });
            showDay(null);
          }}
          collapsed={planCollapsed}
          onToggleCollapse={togglePlan}
          onBack={() => {
            setEditing(false);
            showDay(null);
          }}
          onClose={() => {
            setPlanOpen(false);
            setViewMode("all");
          }}
        />
      )}
      {planOpen && !editing && (
        <PlanPanel
          settings={settings}
          locked={!!styleLock}
          originHint={originHint}
          onOriginHintDone={hideOriginHint}
          onChange={(s) => {
            // 고정 중에 숙소를 바꿔도 사용자가 골랐던 Style·방법은 그대로 둠
            setPlanSettings(styleLock ? { ...planSettings, originId: s.originId } : s);
            setPlanDay(null);
          }}
          days={plan.days}
          ends={plan.ends}
          edited={plan.edited}
          unplaced={plan.unplaced}
          skipped={plan.skipped}
          kakao={kakao}
          active={activeDay}
          onActive={showDay}
          onClose={() => {
            setPlanOpen(false);
            setViewMode("all");
          }}
          onEdit={startEdit}
          onSave={openSave}
          collapsed={planCollapsed}
          onToggleCollapse={togglePlan}
          onReset={() => {
            // 고친 일정을 지우고 코드가 짠 자동 일정으로. 설정은 고친 일정의 Style·방법과 가장 많이 묵은 숙소를 이어받음
            // (자동 패널 설정은 저장되지 않아 새로고침 뒤에는 기본값이라, 그대로 두면 엉뚱한 조건으로 다시 짜짐)
            const e = plan.edited;
            if (e) {
              const originId = mainAnchor(e);
              setPlanSettings(styleLock ? { ...planSettings, originId } : { intensity: e.intensity, mode: e.mode, originId });
            }
            updateEdited(null);
            setAutoSavedId(null);
            setPlanDay(null);
          }}
        />
      )}
      {myPlansOpen && <MyPlansPanel covered={!!report} logins={logins} loginFailed={loginFailed} onOpen={setReportId} onClose={() => setMyPlansOpen(false)} />}
      {report && <PlanReport key={report.id} saved={report} onEdit={() => editSaved(report)} onClose={() => setReportId(null)} />}
      {saving && (
        <SavePlanDialog
          snapshot={saving}
          onSaved={(id) => {
            // 고친 일정이면 저장본과 이어 둠 (다음 저장 때 덮어쓰기를 고를 수 있게). 자동 일정은 그대로 자동 화면에 남음
            // 저장하는 동안 더 고쳤을 수 있으므로 저장을 누른 때가 아니라 지금 일정에 붙임
            const now = editedNow.current;
            if (now) {
              // 그 사이 다른 일정을 열었으면 잇지 않음
              if (now.createdAt === saving.plan.createdAt) updateEdited({ ...now, savedId: id });
            } else setAutoSavedId(id);
          }}
          onOpenReport={(id) => {
            setSaving(null);
            setReportId(id);
          }}
          onOpenList={() => {
            setSaving(null);
            setMyPlansOpen(true);
          }}
          onClose={() => setSaving(null)}
        />
      )}
      {openFood && <FoodPopup key={openFood.id} food={openFood} onClose={closeFood} />}
      {openPlace && (
        <PlacePopup
          key={openPlace.id}
          place={openPlace}
          onClose={() => setPlaceId(null)}
          onRemove={() => {
            remove(openPlace.id);
            setPlaceId(null);
          }}
        />
      )}
    </div>
    </div>
  );
}
