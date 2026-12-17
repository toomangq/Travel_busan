import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { isLang } from "@/i18n/config";
import { ROUTE_BY_ID } from "@/data/routes";
import { ORIGINS } from "./planData";
import { parseSaved, type SavedPlan } from "./savedPlans";

/** 계정마다 문서 하나. rev 는 두 기기에서 동시에 고칠 때 한쪽이 사라지지 않게 하는 번호 */
type UserDoc = { _id: string; key: string; rev: number; plans: SavedPlan[]; updatedAt: Date };

const shared = globalThis as { mongo?: MongoClient };

/** 서버가 살아 있는 동안 연결 하나를 같이 씀 (끊기면 드라이버가 다시 연결) */
function users() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI 없음");
  shared.mongo ??= new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000, ignoreUndefined: true });
  return shared.mongo.db("travel-busan").collection<UserDoc>("users");
}

const KNOWN_ROUTES = new Set(ROUTE_BY_ID.keys());
const isAnchor = (id: string) => ORIGINS.some((o) => o.id === id);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** 밖에서 온 일정을 믿지 않고 아는 칸만 골라 새로 만듦 */
export function cleanPlans(raw: unknown): SavedPlan[] {
  return parseSaved(JSON.stringify({ v: 1, plans: raw }), KNOWN_ROUTES, isAnchor).map((s) => ({
    ...s,
    name: s.name.slice(0, 40),
    items: s.items.map(({ id, addedAt, place: p }) => ({
      id,
      addedAt,
      ...(p && {
        place: {
          id: text(p.id, 60),
          name: text(p.name, 200),
          type: text(p.type, 30),
          address: text(p.address, 300),
          lat: p.lat,
          lng: p.lng,
          ...(isLang(p.lang) && { lang: p.lang }),
          ...(typeof p.image === "string" && p.image.startsWith("https://") && { image: p.image.slice(0, 500) }),
        },
      }),
    })),
  }));
}

/** 로그인한 사람. key 는 계정 문서에 적힌 값과 같아야 함 (탈퇴하면 남은 로그인 쿠키가 모두 쓸모없어짐) */
export type Owner = { uid: string; key: string };

/** 로그인할 때만 부름: 처음이면 빈 계정을 만들고 key 를 돌려줌 */
export async function openAccount(uid: string): Promise<string> {
  const now = new Date();
  const doc = await users().findOneAndUpdate(
    { _id: uid },
    { $setOnInsert: { key: randomUUID(), rev: 1, plans: [], updatedAt: now } },
    { upsert: true, returnDocument: "after" },
  );
  if (!doc) throw new Error("계정을 만들지 못함");
  return doc.key;
}

/** 없는 계정(탈퇴함)이면 undefined */
export async function readPlans({ uid, key }: Owner): Promise<SavedPlan[] | undefined> {
  const doc = await users().findOne({ _id: uid, key });
  return doc ? cleanPlans(doc.plans) : undefined;
}

/**
 * 지금 목록을 받아 새 목록을 돌려주는 함수로 고침. 함수가 null 이면 고치지 않고 null, 없는 계정이면 undefined.
 * 그 사이 다른 기기가 고쳤으면 다시 읽어 다시 함
 */
export async function changePlans({ uid, key }: Owner, change: (list: SavedPlan[]) => SavedPlan[] | null): Promise<SavedPlan[] | null | undefined> {
  const col = users();
  for (let i = 0; i < 5; i++) {
    const doc = await col.findOne({ _id: uid, key });
    if (!doc) return undefined;
    const plans = change(cleanPlans(doc.plans));
    if (!plans) return null;
    const r = await col.updateOne({ _id: uid, key, rev: doc.rev }, { $set: { plans, updatedAt: new Date() }, $inc: { rev: 1 } });
    if (r.matchedCount) return plans;
  }
  throw new Error("동시에 고친 횟수가 너무 많음");
}

export async function deleteUser({ uid, key }: Owner): Promise<void> {
  await users().deleteOne({ _id: uid, key });
}
