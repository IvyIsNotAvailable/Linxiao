import type { FeatureCollection, Polygon } from "geojson";
import type { School } from "../types";

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const radius = 6371.0088;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lng2 - lng1) * Math.PI) / 180;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number): string {
  const miles = km * 0.621371;
  const kmText = km < 10 ? km.toFixed(2) : km.toFixed(1);
  const milesText = miles < 10 ? miles.toFixed(2) : miles.toFixed(1);
  return `${kmText} 公里（${milesText} 英里）`;
}

export function circleRing(lng: number, lat: number, radiusKm: number, steps = 72): [number, number][] {
  const radius = 6371.0088;
  const delta = radiusKm / radius;
  const lat1 = (lat * Math.PI) / 180;
  const lng1 = (lng * Math.PI) / 180;
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i / steps) * 2 * Math.PI;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(delta) + Math.cos(lat1) * Math.sin(delta) * Math.cos(bearing),
    );
    const lng2 =
      lng1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(delta) * Math.cos(lat1),
        Math.cos(delta) - Math.sin(lat1) * Math.sin(lat2),
      );
    ring.push([(lng2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  return ring;
}

export function circleFeature(
  lng: number,
  lat: number,
  radiusKm: number,
  kind: "search" | "school",
): { type: "Feature"; properties: { kind: string }; geometry: Polygon } {
  return {
    type: "Feature",
    properties: { kind },
    geometry: { type: "Polygon", coordinates: [circleRing(lng, lat, radiusKm)] },
  };
}

/** Schools closer than this share one map marker. Search results stay separate. */
const GROUP_METRES = 15;

/**
 * Lower values are placed first and win label collisions.
 * State secondaries, then other non-nursery schools, beat nurseries.
 */
export function schoolLabelPriority(school: School): number {
  const nursery = school.hi != null && school.hi <= 5;
  if (nursery) return school.sec === "in" ? 50 : 60;
  if (school.sec === "st" && school.ph === "s") return 0;
  if (school.sec === "in") return 10;
  if (school.ph === "a" || school.ph === "s") return 20;
  return 30;
}

function byRelevance(a: School, b: School): number {
  const priority = schoolLabelPriority(a) - schoolLabelPriority(b);
  if (priority !== 0) return priority;
  return a.n.localeCompare(b.n, "en");
}

function groupNearby(schools: School[]): School[][] {
  const count = schools.length;
  const parent = Array.from({ length: count }, (_, index) => index);
  const find = (index: number): number => {
    let cursor = index;
    while (parent[cursor] !== cursor) {
      parent[cursor] = parent[parent[cursor]];
      cursor = parent[cursor];
    }
    return cursor;
  };
  const union = (left: number, right: number) => {
    const a = find(left);
    const b = find(right);
    if (a !== b) parent[a] = b;
  };

  const buckets = new Map<string, number[]>();
  const cellOf = (school: School): [number, number] => {
    const latM = school.lat * 111320;
    const lngM = school.lng * 111320 * Math.cos((school.lat * Math.PI) / 180);
    return [Math.floor(latM / GROUP_METRES), Math.floor(lngM / GROUP_METRES)];
  };
  for (let index = 0; index < count; index += 1) {
    const [cy, cx] = cellOf(schools[index]);
    const key = `${cy}:${cx}`;
    const list = buckets.get(key);
    if (list) list.push(index);
    else buckets.set(key, [index]);
  }
  for (let index = 0; index < count; index += 1) {
    const school = schools[index];
    const [cy, cx] = cellOf(school);
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const list = buckets.get(`${cy + dy}:${cx + dx}`);
        if (!list) continue;
        for (const other of list) {
          if (other <= index) continue;
          const metres = distanceKm(school.lat, school.lng, schools[other].lat, schools[other].lng) * 1000;
          if (metres < GROUP_METRES) union(index, other);
        }
      }
    }
  }

  const groups = new Map<number, School[]>();
  for (let index = 0; index < count; index += 1) {
    const root = find(index);
    const list = groups.get(root);
    if (list) list.push(schools[index]);
    else groups.set(root, [schools[index]]);
  }
  return [...groups.values()];
}

export function toFeatureCollection(schools: School[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: groupNearby(schools).map((group) => {
      const ordered = [...group].sort(byRelevance);
      const lead = ordered[0];
      const extra = ordered.length - 1;
      const lng = ordered.reduce((sum, school) => sum + school.lng, 0) / ordered.length;
      const lat = ordered.reduce((sum, school) => sum + school.lat, 0) / ordered.length;
      return {
        type: "Feature" as const,
        properties: {
          u: lead.u,
          n: extra > 0 ? `${lead.n} +${extra}` : lead.n,
          names: ordered.map((school) => school.n).join("\n"),
          urns: ordered.map((school) => school.u).join(","),
          g: ordered.length,
          rt: lead.rt || "n",
          sec: lead.sec,
          pri: schoolLabelPriority(lead),
        },
        geometry: { type: "Point" as const, coordinates: [lng, lat] },
      };
    }),
  };
}
