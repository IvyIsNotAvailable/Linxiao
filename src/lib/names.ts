import aliasFile from "../../data/school-aliases.json";
import type { School } from "../types";

const aliases = aliasFile as Record<string, string[]>;

export function aliasesFor(urn: number): string[] {
  return aliases[String(urn)] ?? [];
}

export interface NameHit {
  school: School;
  matchedAlias: string | null;
}

export function searchSchoolsByName(schools: School[], query: string): NameHit[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  const hits: NameHit[] = [];
  for (const school of schools) {
    const official = school.n.toLowerCase().includes(needle);
    const matchedAlias = aliasesFor(school.u).find((alias) => alias.toLowerCase().includes(needle)) ?? null;
    if (!official && !matchedAlias) continue;
    hits.push({ school, matchedAlias });
  }
  hits.sort((a, b) => {
    const aStarts = a.school.n.toLowerCase().startsWith(needle) || (a.matchedAlias?.toLowerCase().startsWith(needle) ?? false);
    const bStarts = b.school.n.toLowerCase().startsWith(needle) || (b.matchedAlias?.toLowerCase().startsWith(needle) ?? false);
    if (aStarts !== bStarts) return aStarts ? -1 : 1;
    return a.school.n.localeCompare(b.school.n);
  });
  return hits.slice(0, 40);
}
