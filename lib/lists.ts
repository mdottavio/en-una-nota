import raw from "@/data/listas.json";
import type { SongList } from "./types";

/** Sólo servidor: contiene las respuestas. */
export const LISTS: SongList[] = (raw as SongList[])
  .map((l) => ({ ...l, temas: l.temas.filter((t) => t.videos.length) }));
