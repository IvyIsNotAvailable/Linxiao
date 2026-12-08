import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { circleFeature } from "../lib/geo";
import type { BusStop } from "../types";

maplibregl.setWorkerUrl(maplibreWorkerUrl);

const STYLE = "https://tiles.openfreemap.org/styles/positron";

export interface CameraRequest {
  kind: "england" | "search" | "school";
  nonce: number;
  lat?: number;
  lng?: number;
  radiusKm?: number;
}

export interface MapPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

interface Props {
  schools: FeatureCollection;
  origin: { lat: number; lng: number } | null;
  radiusKm: number;
  selected: { lat: number; lng: number } | null;
  showSchoolCircle: boolean;
  routeStops: BusStop[] | null;
  allStops: FeatureCollection;
  camera: CameraRequest;
  padding: MapPadding;
  onSelect: (urn: number) => void;
}

const EMPTY: FeatureCollection = { type: "FeatureCollection", features: [] };

function zoomForRadius(km: number): number {
  if (km <= 1) return 14.4;
  if (km <= 2) return 13.6;
  if (km <= 3) return 13.1;
  if (km <= 5) return 12.4;
  if (km <= 8) return 11.6;
  return 10.8;
}

export function MapCanvas({
  schools,
  origin,
  radiusKm,
  selected,
  showSchoolCircle,
  routeStops,
  allStops,
  camera,
  padding,
  onSelect,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  const paddingRef = useRef(padding);
  const [ready, setReady] = useState(false);
  onSelectRef.current = onSelect;
  paddingRef.current = padding;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const map = new maplibregl.Map({
      container,
      style: STYLE,
      center: [-1.55, 52.75],
      zoom: 5.35,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    map.on("load", () => {
      map.addSource("schools", {
        type: "geojson",
        data: EMPTY,
        cluster: true,
        clusterRadius: 42,
        // Clusters stop at zoom 14, which is when name labels appear.
        clusterMaxZoom: 13,
      });
      map.addSource("circles", { type: "geojson", data: EMPTY });
      map.addSource("selected", { type: "geojson", data: EMPTY });
      map.addSource("route", { type: "geojson", data: EMPTY });
      map.addSource("bus-all", { type: "geojson", data: EMPTY });

      map.addLayer({
        id: "search-fill",
        type: "fill",
        source: "circles",
        filter: ["==", ["get", "kind"], "search"],
        paint: { "fill-color": "#1b6b45", "fill-opacity": 0.08 },
      });
      map.addLayer({
        id: "search-line",
        type: "line",
        source: "circles",
        filter: ["==", ["get", "kind"], "search"],
        paint: { "line-color": "#1b6b45", "line-width": 2, "line-dasharray": [1.5, 1.1] },
      });
      map.addLayer({
        id: "school-line",
        type: "line",
        source: "circles",
        filter: ["==", ["get", "kind"], "school"],
        paint: { "line-color": "#c4492c", "line-width": 2 },
      });
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "schools",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": "#123c28",
          "circle-radius": ["step", ["get", "point_count"], 15, 25, 18, 80, 23, 250, 28],
          "circle-opacity": 0.9,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#f4efe6",
        },
      });
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "schools",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Noto Sans Bold"],
          "text-size": 12,
        },
        paint: { "text-color": "#f7f3ea" },
      });
      map.addLayer({
        id: "school-points",
        type: "circle",
        source: "schools",
        filter: ["all", ["!", ["has", "point_count"]], ["!=", ["get", "sec"], "in"]],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 2.2, 9, 3.4, 12, 5.2, 15, 7.5],
          "circle-color": [
            "match",
            ["get", "rt"],
            "o",
            "#0e7a45",
            "g",
            "#1f6f8a",
            "r",
            "#c4841d",
            "i",
            "#a33b32",
            "#8a8478",
          ],
          "circle-stroke-width": 1.25,
          "circle-stroke-color": "#fffdf8",
          "circle-opacity": 0.96,
        },
      });
      map.addLayer({
        id: "independent-points",
        type: "symbol",
        source: "schools",
        filter: ["all", ["!", ["has", "point_count"]], ["==", ["get", "sec"], "in"]],
        layout: {
          "text-field": "◆",
          "text-font": ["Noto Sans Bold"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 5, 12, 12, 18, 15, 24],
          "text-allow-overlap": true,
          "text-ignore-placement": true,
        },
        paint: {
          "text-color": "#5c3d8a",
          "text-halo-color": "#fffdf8",
          "text-halo-width": 1.4,
        },
      });
      map.addLayer({
        id: "school-labels",
        type: "symbol",
        source: "schools",
        minzoom: 14,
        filter: ["!", ["has", "point_count"]],
        layout: {
          "text-field": ["get", "n"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 12,
          // Per-anchor offsets, not text-radial-offset: MapLibre 6 shifts
          // radial-offset labels after the collision test, so nearby names
          // still draw on top of each other.
          "text-variable-anchor": ["top", "bottom", "left", "right"],
          "text-variable-anchor-offset": [
            "top", [0, 1.15],
            "bottom", [0, 1.15],
            "left", [1.15, 0],
            "right", [1.15, 0],
          ],
          "text-justify": "auto",
          "text-max-width": 12,
          "text-allow-overlap": false,
          "text-ignore-placement": false,
          "text-overlap": "never",
          "text-padding": 4,
          "symbol-sort-key": ["to-number", ["get", "pri"]],
        },
        paint: {
          "text-color": "#1c1915",
          "text-halo-color": "#fffdf8",
          "text-halo-width": 1.6,
        },
      });
      map.addLayer({
        id: "bus-all-points",
        type: "circle",
        source: "bus-all",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 2.2, 12, 4, 15, 6],
          "circle-color": ["case", ["==", ["get", "approx"], 1], "rgba(92, 61, 138, 0.25)", "#5c3d8a"],
          "circle-stroke-width": ["case", ["==", ["get", "approx"], 1], 2, 1],
          "circle-stroke-color": "#5c3d8a",
          "circle-opacity": 0.9,
        },
      });
      map.addLayer({
        id: "route-line",
        type: "line",
        source: "route",
        filter: ["==", ["geometry-type"], "LineString"],
        paint: { "line-color": "#5c3d8a", "line-width": 3.5, "line-opacity": 0.9 },
      });
      map.addLayer({
        id: "route-stops",
        type: "circle",
        source: "route",
        filter: ["all", ["==", ["geometry-type"], "Point"], ["!=", ["get", "approx"], 1]],
        paint: {
          "circle-radius": 12,
          "circle-color": "#fffdf8",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#5c3d8a",
        },
      });
      map.addLayer({
        id: "route-stops-approx",
        type: "circle",
        source: "route",
        filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "approx"], 1]],
        paint: {
          "circle-radius": 16,
          "circle-color": "rgba(92, 61, 138, 0.18)",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#5c3d8a",
        },
      });
      map.addLayer({
        id: "route-numbers",
        type: "symbol",
        source: "route",
        filter: ["==", ["geometry-type"], "Point"],
        layout: {
          "text-field": ["to-string", ["get", "order"]],
          "text-font": ["Noto Sans Bold"],
          "text-size": 12,
          "text-allow-overlap": true,
        },
        paint: { "text-color": "#2d2144" },
      });
      map.addLayer({
        id: "selected-point",
        type: "circle",
        source: "selected",
        paint: {
          "circle-radius": 9,
          "circle-color": "#fffdf8",
          "circle-stroke-width": 3,
          "circle-stroke-color": "#c4492c",
        },
      });

      const hover = new maplibregl.Popup({
        closeButton: false,
        closeOnClick: false,
        offset: 14,
        className: "school-hover",
      });
      const chooser = new maplibregl.Popup({
        closeButton: true,
        closeOnClick: true,
        offset: 16,
        className: "school-chooser",
        maxWidth: "320px",
      });
      const showHover = (event: maplibregl.MapLayerMouseEvent) => {
        const names = String(event.features?.[0]?.properties?.names || event.features?.[0]?.properties?.n || "")
          .split("\n")
          .map((name) => name.trim())
          .filter(Boolean);
        if (!names.length) return;
        const list = document.createElement("div");
        for (const name of names) {
          const line = document.createElement("div");
          line.textContent = name;
          list.appendChild(line);
        }
        hover.setLngLat(event.lngLat).setDOMContent(list).addTo(map);
      };
      const hideHover = () => hover.remove();
      const schoolLayers = ["school-labels", "school-points", "independent-points"] as const;
      for (const layer of schoolLayers) {
        map.on("mousemove", layer, showHover);
        map.on("mouseleave", layer, hideHover);
      }
      let lastClick: Event | null = null;
      const openSchool = (event: maplibregl.MapLayerMouseEvent) => {
        if (event.originalEvent === lastClick) return;
        lastClick = event.originalEvent;
        const props = event.features?.[0]?.properties;
        if (!props) return;
        hideHover();
        chooser.remove();
        const count = Number(props.g ?? 1);
        if (count > 1) {
          const urns = String(props.urns ?? "").split(",").map((item) => Number(item));
          const names = String(props.names ?? "").split("\n");
          const schools = urns.flatMap((urn, index) => {
            const name = (names[index] ?? "").trim();
            return urn && name ? [{ urn, name }] : [];
          });
          const lngLat = event.lngLat;
          window.setTimeout(() => {
            const root = document.createElement("div");
            root.className = "chooser-list";
            const title = document.createElement("p");
            title.className = "chooser-title";
            title.textContent = `同一位置 · ${schools.length} 所`;
            root.appendChild(title);
            for (const school of schools) {
              const button = document.createElement("button");
              button.type = "button";
              button.textContent = school.name;
              button.addEventListener("click", () => {
                chooser.remove();
                onSelectRef.current(school.urn);
              });
              root.appendChild(button);
            }
            chooser.setLngLat(lngLat).setDOMContent(root).addTo(map);
          }, 0);
          return;
        }
        const urn = Number(props.u);
        if (urn) onSelectRef.current(urn);
      };
      for (const layer of schoolLayers) map.on("click", layer, openSchool);
      map.on("click", "clusters", (event) => {
        const feature = event.features?.[0];
        const clusterId = feature?.properties?.cluster_id;
        const source = map.getSource("schools") as GeoJSONSource | undefined;
        const coords = feature?.geometry.type === "Point" ? feature.geometry.coordinates : null;
        if (!source || clusterId == null || !coords) return;
        source.getClusterExpansionZoom(clusterId).then((zoom) => {
          map.easeTo({
            center: coords as [number, number],
            zoom,
          });
        }).catch(() => undefined);
      });
      const pointLayers = ["school-points", "independent-points", "school-labels"];
      map.on("click", "bus-all-points", (event) => {
        const urn = Number(event.features?.[0]?.properties?.u);
        if (urn) onSelectRef.current(urn);
      });
      for (const layer of pointLayers) {
        map.on("mouseenter", layer, () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", layer, () => {
          map.getCanvas().style.cursor = "";
        });
      }
      map.on("mouseenter", "clusters", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "clusters", () => {
        map.getCanvas().style.cursor = "";
      });
      map.resize();
      map.setPadding(paddingRef.current);
      setReady(true);
    });
    mapRef.current = map;
    return () => {
      setReady(false);
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.resize();
  }, [padding, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("schools") as GeoJSONSource | undefined)?.setData(schools);
  }, [schools, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const features = [];
    if (origin) features.push(circleFeature(origin.lng, origin.lat, radiusKm, "search"));
    if (selected && showSchoolCircle) {
      features.push(circleFeature(selected.lng, selected.lat, radiusKm, "school"));
    }
    (map.getSource("circles") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features,
    });
    (map.getSource("selected") as GeoJSONSource | undefined)?.setData(
      selected
        ? {
            type: "FeatureCollection",
            features: [
              {
                type: "Feature",
                properties: {},
                geometry: { type: "Point", coordinates: [selected.lng, selected.lat] },
              },
            ],
          }
        : EMPTY,
    );

    if (origin) {
      if (!markerRef.current) {
        const element = document.createElement("div");
        element.className = "postcode-pin";
        const label = document.createElement("span");
        label.className = "postcode-pin-label";
        label.textContent = "邮编";
        element.appendChild(label);
        markerRef.current = new maplibregl.Marker({ element, anchor: "bottom" })
          .setLngLat([origin.lng, origin.lat])
          .addTo(map);
      } else {
        markerRef.current.setLngLat([origin.lng, origin.lat]);
      }
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [origin, radiusKm, selected, showSchoolCircle, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || camera.nonce === 0) return;
    const height = map.getContainer().clientHeight || 600;
    const width = map.getContainer().clientWidth || 400;
    const requested = paddingRef.current;
    const top = Math.min(requested.top, height * 0.28);
    const bottom = Math.min(requested.bottom, Math.max(64, height - top - 160));
    const left = Math.min(requested.left, Math.max(0, width * 0.55));
    const pad = { top, right: requested.right, bottom, left };
    if (camera.kind === "england") {
      map.easeTo({ center: [-1.55, 52.75], zoom: 5.35, padding: pad, duration: 700 });
      return;
    }
    if (camera.kind === "search" && camera.lat != null && camera.lng != null && camera.radiusKm) {
      map.easeTo({
        center: [camera.lng, camera.lat],
        zoom: zoomForRadius(camera.radiusKm),
        padding: pad,
        duration: 750,
      });
      return;
    }
    if (camera.kind === "school" && camera.lat != null && camera.lng != null) {
      map.easeTo({
        center: [camera.lng, camera.lat],
        zoom: Math.max(map.getZoom(), 15),
        padding: pad,
        duration: 650,
      });
    }
  }, [camera, ready, padding]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const source = map.getSource("route") as GeoJSONSource | undefined;
    if (!routeStops || routeStops.length === 0) {
      source?.setData(EMPTY);
      return;
    }
    const plotted = [...routeStops]
      .filter((stop) => stop.lat != null && stop.lng != null)
      .sort((a, b) => a.order - b.order);
    const coordinates = plotted.map((stop) => [stop.lng, stop.lat] as [number, number]);
    source?.setData({
      type: "FeatureCollection",
      features: [
        ...(coordinates.length > 1
          ? [
              {
                type: "Feature" as const,
                properties: {},
                geometry: { type: "LineString" as const, coordinates },
              },
            ]
          : []),
        ...plotted.map((stop) => ({
          type: "Feature" as const,
          properties: { order: stop.order, name: stop.name, approx: stop.confidence === "到地区" ? 1 : 0 },
          geometry: { type: "Point" as const, coordinates: [stop.lng, stop.lat] as [number, number] },
        })),
      ],
    });
    if (coordinates.length === 0) return;
    const bounds = new maplibregl.LngLatBounds(coordinates[0], coordinates[0]);
    for (const coord of coordinates) bounds.extend(coord);
    map.fitBounds(bounds, { padding: paddingRef.current, maxZoom: 14, duration: 800 });
  }, [routeStops, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    (map.getSource("bus-all") as GeoJSONSource | undefined)?.setData(allStops);
  }, [allStops, ready]);

  return <div ref={containerRef} className="map-root" aria-label="英格兰公立学校地图" />;
}
