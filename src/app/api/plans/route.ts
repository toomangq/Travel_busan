import type { NextRequest } from "next/server";
import { auth } from "@/auth";
import { SAVED_MAX, addSaved, overwriteSaved, removeSaved, renameSaved, type SavedPlan } from "@/lib/savedPlans";
import { changePlans, cleanPlans, deleteUser, readPlans, type Owner } from "@/lib/userPlans";

const MAX_BODY = 300_000; // 글자 수. 일정 5개 + 버킷 30곳씩이어도 넉넉함
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const loggedOut = () => json({ reason: "login" }, 401);
const isId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9]{6,40}$/.test(v);

/** 로그인한 본인 확인 + 실패 처리. 누구의 일정인지는 늘 세션에서만 정하고 요청에 적힌 값은 보지 않음 */
async function asUser(run: (me: Owner) => Promise<Response>): Promise<Response> {
  try {
    const { uid, key } = (await auth()) ?? {};
    return uid && key ? await run({ uid, key }) : loggedOut();
  } catch (e) {
    console.error("내 일정 저장소 오류:", e instanceof Error ? e.name : "unknown"); // 접속 주소가 섞일 수 있어 이름만 남김
    return json({ reason: "server" }, 503);
  }
}

/** 다른 사이트가 사용자 몰래 보내는 요청을 막음 */
const sameOrigin = (req: NextRequest) => {
  const origin = req.headers.get("origin");
  try {
    return !!origin && new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
};

export async function GET() {
  return asUser(async (me) => {
    const plans = await readPlans(me);
    return plans ? json({ plans }) : loggedOut();
  });
}

type Body = { op?: string; id?: unknown; name?: unknown; snap?: object; overwrite?: boolean; plans?: unknown };

/** op: save(새로·덮어쓰기) / rename / remove / import(이 기기에 있던 일정 옮기기) */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({ reason: "origin" }, 403);
  return asUser(async (me) => {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ reason: "bad" }, 413);
    let b: Body;
    try {
      b = JSON.parse(raw) ?? {};
    } catch {
      return json({ reason: "bad" }, 400);
    }

    if (b.op === "import") {
      const mine = cleanPlans(b.plans).filter((s) => isId(s.id)).slice(0, SAVED_MAX);
      let moved: string[] = [];
      const plans = await changePlans(me, (list) => {
        moved = [];
        let next = list;
        for (const s of mine) {
          // 이미 있는 것(전에 옮기거나 저장하다 답이 끊김): 두 번 넣지 않고, 그 뒤 기기에서 더 고쳤으면 그 내용으로
          const has = next.find((x) => x.id === s.id);
          const added: SavedPlan[] | null = !has ? addSaved(next, s.id, s.name, s, s.savedAt) : s.savedAt > has.savedAt ? overwriteSaved(next, s.id, s.name, s, s.savedAt) : next;
          if (!added) break;
          next = added;
          moved.push(s.id);
        }
        return next;
      });
      return plans ? json({ plans, moved }) : loggedOut();
    }

    const { id } = b;
    const name = typeof b.name === "string" ? b.name : "";
    if (!isId(id)) return json({ reason: "bad" }, 400);
    let plans: SavedPlan[] | null | undefined;
    if (b.op === "save") {
      const [snap] = cleanPlans([{ ...b.snap, id, name }]);
      if (!snap) return json({ reason: "bad" }, 400);
      plans = await changePlans(me, (list) =>
        b.overwrite ? overwriteSaved(list, id, name, snap) : list.some((s) => s.id === id) ? list : addSaved(list, id, name, snap),
      );
      if (plans === null) return json({ reason: b.overwrite ? "missing" : "full" }, 409);
    } else if (b.op === "rename") plans = await changePlans(me, (list) => renameSaved(list, id, name));
    else if (b.op === "remove") plans = await changePlans(me, (list) => removeSaved(list, id));
    else return json({ reason: "bad" }, 400);
    return plans ? json({ plans }) : loggedOut();
  });
}

/** 탈퇴: 저장한 것을 모두 지움. 로그아웃은 화면에서 이어서 함 */
export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return json({ reason: "origin" }, 403);
  return asUser(async (me) => {
    await deleteUser(me);
    return json({ ok: true });
  });
}
