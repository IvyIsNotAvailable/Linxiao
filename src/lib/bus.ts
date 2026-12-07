import type { FeatureCollection } from "geojson";
import { distanceKm } from "./geo";
import type { BusRecord, BusRoute, BusStop } from "../types";

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function urls(value: unknown): string[] {
  return text(value)
    .split(/[\s;]+/)
    .filter((part) => part.startsWith("https://") || part.startsWith("http://"));
}

function coord(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function stopIsPlotted(stop: BusStop): boolean {
  return stop.lat != null && stop.lng != null;
}

export function stopIsApproximate(stop: BusStop): boolean {
  return stop.confidence === "到地区";
}

function parseStop(value: unknown): BusStop | null {
  if (!value || typeof value !== "object") return null;
  const stop = value as Record<string, unknown>;
  if (typeof stop.order !== "number") return null;
  return {
    order: stop.order,
    name: text(stop.name),
    lat: coord(stop.lat),
    lng: coord(stop.lng),
    confidence: text(stop.geocode_confidence),
    am: text(stop.am_time),
    pm: text(stop.pm_time),
  };
}

function parseRoute(value: unknown): BusRoute | null {
  if (!value || typeof value !== "object") return null;
  const route = value as Record<string, unknown>;
  const stops = (Array.isArray(route.stops) ? route.stops : [])
    .map(parseStop)
    .filter((stop): stop is BusStop => stop != null)
    .sort((a, b) => a.order - b.order);
  return {
    name: text(route.name),
    operator: text(route.operator),
    notes: text(route.notes),
    sourceUrls: urls(route.source_url),
    lastChecked: text(route.last_checked),
    stops,
  };
}

/**
 * Read public/bus-routes.json. Keys are GIAS URNs.
 * Stop names, times, coordinates and confidence are copied through.
 * A stop with no coordinates stays in the list and is not given a location.
 */
export function parseBusFile(raw: unknown): Record<number, BusRecord> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const parsed: Record<number, BusRecord> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d+$/.test(key) || !value || typeof value !== "object" || Array.isArray(value)) continue;
    const entry = value as Record<string, unknown>;
    const routes = (Array.isArray(entry.routes) ? entry.routes : [])
      .map(parseRoute)
      .filter((route): route is BusRoute => route != null);
    parsed[Number(key)] = {
      name: text(entry.name),
      status: text(entry.status),
      statusLabel: text(entry.status_label),
      note: text(entry.note),
      routes,
    };
  }
  return parsed;
}

export interface NearbyBusStop {
  urn: number;
  schoolName: string;
  routeName: string;
  stopName: string;
  confidence: string;
  km: number;
}

/** Nearest geocoded stop within maxKm, one row per school. */
export function busStopsNear(
  records: Record<number, BusRecord>,
  origin: { lat: number; lng: number },
  maxKm = 1,
): NearbyBusStop[] {
  const nearest = new Map<number, NearbyBusStop>();
  for (const [urnText, record] of Object.entries(records)) {
    const urn = Number(urnText);
    for (const route of record.routes) {
      for (const stop of route.stops) {
        if (!stopIsPlotted(stop) || stop.lat == null || stop.lng == null) continue;
        const km = distanceKm(origin.lat, origin.lng, stop.lat, stop.lng);
        if (km > maxKm) continue;
        const current = nearest.get(urn);
        if (!current || km < current.km) {
          nearest.set(urn, {
            urn,
            schoolName: record.name,
            routeName: route.name,
            stopName: stop.name,
            confidence: stop.confidence,
            km,
          });
        }
      }
    }
  }
  return [...nearest.values()].sort((a, b) => a.km - b.km);
}

export function allPlottedStops(records: Record<number, BusRecord>): FeatureCollection {
  const features: FeatureCollection["features"] = [];
  for (const [urnText, record] of Object.entries(records)) {
    for (const route of record.routes) {
      for (const stop of route.stops) {
        if (!stopIsPlotted(stop) || stop.lat == null || stop.lng == null) continue;
        features.push({
          type: "Feature",
          properties: {
            u: Number(urnText),
            approx: stopIsApproximate(stop) ? 1 : 0,
          },
          geometry: { type: "Point", coordinates: [stop.lng, stop.lat] },
        });
      }
    }
  }
  return { type: "FeatureCollection", features };
}
