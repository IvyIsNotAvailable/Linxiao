import type { ShortlistState } from "../types";

const KEY = "linxiao-shortlist-v1";
export const SHORTLIST_LIMIT = 12;
export const COMPARE_LIMIT = 4;

export function loadShortlist(): ShortlistState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { urns: [], compare: [] };
    const parsed = JSON.parse(raw) as { urns?: unknown; compare?: unknown };
    const urns = Array.isArray(parsed.urns)
      ? parsed.urns.filter((urn): urn is number => Number.isInteger(urn)).slice(0, SHORTLIST_LIMIT)
      : [];
    const compare = Array.isArray(parsed.compare)
      ? parsed.compare
          .filter((urn): urn is number => Number.isInteger(urn) && urns.includes(urn))
          .slice(0, COMPARE_LIMIT)
      : [];
    return { urns, compare };
  } catch {
    return { urns: [], compare: [] };
  }
}

export function saveShortlist(state: ShortlistState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}
