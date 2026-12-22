import { fail, identify } from "@/lib/auth";
import { apply } from "@/lib/game";
import { LISTS } from "@/lib/lists";
import { updateRoom } from "@/lib/store";
import type { Action } from "@/lib/types";

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const { as, key, action } = (await req.json()) as { as: string; key?: string; action: Action };
    const { result } = await updateRoom(code.toUpperCase(), (room) => {
      const who = action?.type === "join" ? { role: "player" as const } : identify(room, as, key ?? null);
      return apply(room, action, who, LISTS);
    });
    return Response.json(result ? { id: result.id, key: result.key } : { ok: true });
  } catch (e) {
    return fail(e);
  }
}
