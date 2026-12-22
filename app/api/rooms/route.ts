import { fail } from "@/lib/auth";
import { GameError, newRoom } from "@/lib/game";
import { LISTS } from "@/lib/lists";
import { createRoom } from "@/lib/store";

const LETTERS = "ABCDEFGHJKLMNPRSTUVXYZ";

export async function POST() {
  try {
    for (let i = 0; i < 10; i++) {
      const code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");
      const hostKey = crypto.randomUUID();
      if (await createRoom(newRoom(code, hostKey, LISTS))) return Response.json({ code, key: hostKey });
    }
    throw new GameError("No se pudo crear la partida", 503);
  } catch (e) {
    return fail(e);
  }
}
