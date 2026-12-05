import { type CategoryDoc, LEVEL_LABELS, type Level } from "@quizzem/shared";
import { useEffect, useState } from "react";
import { api } from "@/core/api/api";

/** One request for every component that needs the categories; `invalidateCategories()` after a change. */
let cache: Promise<CategoryDoc[]> | undefined;
const listeners = new Set<() => void>();

export function invalidateCategories(): void {
  cache = undefined;
  for (const listener of listeners) listener();
}

/** The host's categories (undefined while loading or without PIN). */
export function useCategories(): CategoryDoc[] | undefined {
  const [data, setData] = useState<CategoryDoc[]>();
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const refresh = () => setVersion((v) => v + 1);
    listeners.add(refresh);
    return () => void listeners.delete(refresh);
  }, []);
  useEffect(() => {
    let current = true;
    cache ??= api<CategoryDoc[]>("GET", "/categories").catch((err: unknown) => {
      cache = undefined;
      throw err;
    });
    cache.then((list) => current && setData(list)).catch(() => {});
    return () => {
      current = false;
    };
  }, [version]);
  return data;
}

export function levelLabel(level: number): string {
  return LEVEL_LABELS[level as Level] ?? `Level ${level}`;
}

/** "🔬 Science", or a fallback for missing/deleted categories. */
export function categoryLabel(category: { name: string; emoji?: string } | undefined, fallback = "No category"): string {
  return category ? `${category.emoji ? `${category.emoji} ` : ""}${category.name}` : fallback;
}
