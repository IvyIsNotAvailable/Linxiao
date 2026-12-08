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

export function toFeatureCollection(schools: School[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: schools.map((school) => ({
      type: "Feature",
      properties: { u: school.u, n: school.n, rt: school.rt || "n", sec: school.sec },
      geometry: { type: "Point", coordinates: [school.lng, school.lat] },
    })),
  };
}
