import type { BusRoute, BusStop } from "../types";

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function httpUrl(value: string): string {
  return value.startsWith("https://") || value.startsWith("http://") ? value : "";
}

/**
 * Read the optional bus-route file. Keys are URN strings.
 * Malformed entries are skipped. Nothing is invented to fill a gap.
 */
export function parseBusRoutes(raw: unknown): Record<number, BusRoute[]> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const parsed: Record<number, BusRoute[]> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d+$/.test(key)) continue;
    const routesRaw = Array.isArray(value)
      ? value
      : value && typeof value === "object" && Array.isArray((value as { routes?: unknown }).routes)
        ? (value as { routes: unknown[] }).routes
        : null;
    if (!routesRaw) continue;
    const routes: BusRoute[] = [];
    for (const item of routesRaw) {
      if (!item || typeof item !== "object") continue;
      const route = item as Record<string, unknown>;
      const stops: BusStop[] = [];
      const stopsRaw = Array.isArray(route.stops) ? route.stops : [];
      for (const stopItem of stopsRaw) {
        if (!stopItem || typeof stopItem !== "object") continue;
        const stop = stopItem as Record<string, unknown>;
        const lat = typeof stop.lat === "number" ? stop.lat : Number.NaN;
        const lng = typeof stop.lng === "number" ? stop.lng : Number.NaN;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        stops.push({
          order: typeof stop.order === "number" ? stop.order : stops.length + 1,
          name: text(stop.name),
          lat,
          lng,
          am: text(stop.am_time),
          pm: text(stop.pm_time),
        });
      }
      stops.sort((a, b) => a.order - b.order);
      routes.push({
        name: text(route.name) || "未命名线路",
        operator: text(route.operator),
        notes: text(route.notes),
        sourceUrl: httpUrl(text(route.source_url)),
        lastChecked: text(route.last_checked),
        stops,
      });
    }
    if (routes.length > 0) parsed[Number(key)] = routes;
  }
  return parsed;
}
