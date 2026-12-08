import { distanceKm } from "./geo";
import { ratingKey, type Filters, type Origin, type School } from "../types";

export function matchesFilters(school: School, filters: Filters): boolean {
  if (!filters.sectors.includes(school.sec)) return false;
  if (!filters.phases.includes(school.ph)) return false;
  if (!filters.ratings.includes(ratingKey(school))) return false;
  if (school.sec === "st" && !filters.types.includes(school.ty)) return false;
  if (filters.faithOnly && !school.fa) return false;
  if (filters.selectiveOnly && (school.sec === "in" || !school.se)) return false;
  return true;
}

export interface RankedSchool {
  school: School;
  km: number;
}

export function schoolsWithin(
  schools: School[],
  origin: Origin,
  radiusKm: number,
): RankedSchool[] {
  const ranked: RankedSchool[] = [];
  for (const school of schools) {
    const km = distanceKm(origin.lat, origin.lng, school.lat, school.lng);
    // Inclusive: a school exactly radiusKm away is kept.
    if (km <= radiusKm + 1e-9) ranked.push({ school, km });
  }
  ranked.sort((a, b) => a.km - b.km || a.school.n.localeCompare(b.school.n));
  return ranked;
}

