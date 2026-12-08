import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { FeatureCollection } from "geojson";
import { MapCanvas, type CameraRequest, type MapPadding } from "./components/MapCanvas";
import { Panel } from "./components/Panel";
import { ShortlistDrawer } from "./components/ShortlistDrawer";
import { CompareView } from "./components/CompareView";
import { allPlottedStops, busStopsNear, parseBusFile } from "./lib/bus";
import { searchSchoolsByName } from "./lib/names";
import { toFeatureCollection } from "./lib/geo";
import { lookupPostcode, outsideEnglandNote } from "./lib/postcode";
import { matchesFilters, schoolsWithin } from "./lib/schools";
import { COMPARE_LIMIT, SHORTLIST_LIMIT, loadShortlist, saveShortlist } from "./lib/shortlist";
import {
  DEFAULT_FILTERS,
  type BusRecord,
  type Dataset,
  type Filters,
  type Origin,
  type ShortlistState,
} from "./types";

const EMPTY_GEO: FeatureCollection = { type: "FeatureCollection", features: [] };

export default function App() {
  const [data, setData] = useState<Dataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchNote, setSearchNote] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedUrn, setSelectedUrn] = useState<number | null>(null);
  const [sheet, setSheet] = useState<"peek" | "open">(() =>
    window.innerWidth >= 960 ? "open" : "peek",
  );
  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const [shortlist, setShortlist] = useState<ShortlistState | null>(null);
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [schoolCircle, setSchoolCircle] = useState(true);
  const [busRecords, setBusRecords] = useState<Record<number, BusRecord>>({});
  const [showAllStops, setShowAllStops] = useState(false);
  const [activeRoute, setActiveRoute] = useState<{ urn: number; index: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [camera, setCamera] = useState<CameraRequest>({ kind: "england", nonce: 0 });
  const padding = useMemo<MapPadding>(() => {
    if (viewport.width >= 960) return { top: 92, right: 16, bottom: 52, left: 436 };
    return {
      top: 108,
      right: 8,
      bottom: sheet === "open" ? Math.round(viewport.height * 0.34) + 28 : 108,
      left: 8,
    };
  }, [viewport.width, viewport.height, sheet]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}schools.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<Dataset>;
      })
      .then((payload) => {
        if (!payload?.schools?.length) throw new Error("empty");
        setData(payload);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError("学校名录没有载入。请确认 public/schools.json 已生成，然后刷新。");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}bus-routes.json`)
      .then((response) => (response.ok ? response.json() : {}))
      .then((payload) => setBusRecords(parseBusFile(payload)))
      .catch(() => setBusRecords({}));
  }, []);

  useEffect(() => {
    setShortlist(loadShortlist());
  }, []);

  useEffect(() => {
    if (shortlist) saveShortlist(shortlist);
  }, [shortlist]);

  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (compareOpen) setCompareOpen(false);
      else if (shortlistOpen) setShortlistOpen(false);
      else if (selectedUrn != null) setSelectedUrn(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compareOpen, shortlistOpen, selectedUrn]);

  const byUrn = useMemo(() => {
    const map = new Map<number, Dataset["schools"][number]>();
    for (const school of data?.schools ?? []) map.set(school.u, school);
    return map;
  }, [data]);

  const filtered = useMemo(
    () => (data ? data.schools.filter((school) => matchesFilters(school, filters)) : []),
    [data, filters],
  );

  const ranked = useMemo(
    () => (origin ? schoolsWithin(filtered, origin, filters.radiusKm) : null),
    [filtered, origin, filters.radiusKm],
  );

  const selected = selectedUrn != null ? (byUrn.get(selectedUrn) ?? null) : null;
  const mapSchools = useMemo(() => {
    const base = ranked ? ranked.map((item) => item.school) : filtered;
    if (selected && !base.some((school) => school.u === selected.u)) return [selected, ...base];
    return base;
  }, [ranked, filtered, selected]);
  const geo = useMemo(() => (data ? toFeatureCollection(mapSchools) : EMPTY_GEO), [data, mapSchools]);
  const nameHits = useMemo(
    () => searchSchoolsByName(data?.schools ?? [], nameQuery),
    [data, nameQuery],
  );
  const savedUrns = useMemo(() => new Set(shortlist?.urns ?? []), [shortlist]);
  const shortlistSchools = (shortlist?.urns ?? [])
    .map((urn) => byUrn.get(urn))
    .filter((school): school is NonNullable<typeof school> => Boolean(school));
  const compareSchools = (shortlist?.compare ?? [])
    .map((urn) => byUrn.get(urn))
    .filter((school): school is NonNullable<typeof school> => Boolean(school));

  function fly(next: CameraRequest) {
    setCamera(next);
  }

  const selectedBus = selected && selected.sec === "in" ? (busRecords[selected.u] ?? null) : null;
  const routeStops =
    activeRoute && selected && activeRoute.urn === selected.u
      ? (selectedBus?.routes[activeRoute.index]?.stops ?? null)
      : null;
  const nearbyBuses = useMemo(
    () => (origin ? busStopsNear(busRecords, origin, 1) : []),
    [busRecords, origin],
  );
  const allStops = useMemo(
    () => (showAllStops ? allPlottedStops(busRecords) : EMPTY_GEO),
    [showAllStops, busRecords],
  );

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    setSearching(true);
    setSearchError(null);
    setNotice(null);
    try {
      const hit = await lookupPostcode(query);
      const nextOrigin: Origin = {
        postcode: hit.postcode,
        lat: hit.lat,
        lng: hit.lng,
        country: hit.country,
      };
      setOrigin(nextOrigin);
      setQuery(hit.postcode);
      setSearchNote(outsideEnglandNote(hit.country));
      setSelectedUrn(null);
      setActiveRoute(null);
      setSheet("open");
      fly({
        kind: "search",
        nonce: Date.now(),
        lat: hit.lat,
        lng: hit.lng,
        radiusKm: filters.radiusKm,
      });
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : "邮编查询没有成功。");
    } finally {
      setSearching(false);
    }
  }

  function clearSearch() {
    setOrigin(null);
    setSearchNote(null);
    setSearchError(null);
    setSelectedUrn(null);
    setActiveRoute(null);
    fly({ kind: "england", nonce: Date.now() });
  }

  function selectSchool(urn: number) {
    const school = byUrn.get(urn);
    if (!school) return;
    setSelectedUrn(urn);
    setActiveRoute((current) => (current?.urn === urn ? current : null));
    setSheet("open");
    setShortlistOpen(false);
    fly({ kind: "school", nonce: Date.now(), lat: school.lat, lng: school.lng });
  }

  function changeFilters(next: Filters) {
    const radiusChanged = next.radiusKm !== filters.radiusKm;
    setFilters(next);
    if (radiusChanged && origin) {
      fly({
        kind: "search",
        nonce: Date.now(),
        lat: origin.lat,
        lng: origin.lng,
        radiusKm: next.radiusKm,
      });
    }
  }

  function toggleShortlist(urn: number) {
    setShortlist((current) => {
      const state = current ?? { urns: [], compare: [] };
      if (state.urns.includes(urn)) {
        return {
          urns: state.urns.filter((item) => item !== urn),
          compare: state.compare.filter((item) => item !== urn),
        };
      }
      if (state.urns.length >= SHORTLIST_LIMIT) {
        setNotice(`短名单最多 ${SHORTLIST_LIMIT} 所。先移出一所，再加入新的。`);
        return state;
      }
      const urns = [urn, ...state.urns];
      const compare = state.compare.length < COMPARE_LIMIT ? [...state.compare, urn] : state.compare;
      setNotice(null);
      return { urns, compare };
    });
  }

  function toggleCompare(urn: number) {
    setShortlist((current) => {
      if (!current) return current;
      if (current.compare.includes(urn)) {
        return { ...current, compare: current.compare.filter((item) => item !== urn) };
      }
      if (current.compare.length >= COMPARE_LIMIT) return current;
      return { ...current, compare: [...current.compare, urn] };
    });
  }

  return (
    <div className={`app-shell ${sheet === "peek" ? "sheet-peek" : "sheet-open"}`}>
      <MapCanvas
        schools={geo}
        origin={origin}
        radiusKm={filters.radiusKm}
        selected={selected}
        showSchoolCircle={schoolCircle && selected != null && selected.sec === "st"}
        routeStops={routeStops}
        allStops={allStops}
        camera={camera}
        padding={padding}
        onSelect={selectSchool}
      />

      <header className="topbar">
        <button type="button" className="brand" onClick={clearSearch}>
          <span className="brand-mark">邻</span>
          <span>
            <span className="brand-name">邻校</span>
            <span className="brand-en">LINXIAO</span>
          </span>
        </button>
        <form className="search-form" onSubmit={onSearch}>
          <label className="sr-only" htmlFor="postcode">
            英国邮编
          </label>
          <input
            id="postcode"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="邮编，例如 SW1A 1AA"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          <button type="submit" className="solid" disabled={searching}>
            {searching ? "查找中" : "查找"}
          </button>
          {origin && (
            <button type="button" className="ghost" onClick={clearSearch}>
              清除
            </button>
          )}
        </form>
        <form className="search-form" onSubmit={(event) => event.preventDefault()}>
          <label className="sr-only" htmlFor="school-name">
            学校名称
          </label>
          <input
            id="school-name"
            value={nameQuery}
            onChange={(event) => setNameQuery(event.target.value)}
            placeholder="学校名称，例如 Eaton House Belgravia"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {nameQuery && (
            <button type="button" className="ghost" onClick={() => setNameQuery("")}>
              清除
            </button>
          )}
        </form>
        <button
          type="button"
          className={`ghost shortlist-button ${showAllStops ? "on" : ""}`}
          aria-pressed={showAllStops}
          onClick={() => setShowAllStops((on) => !on)}
        >
          校车站点
        </button>
        <button type="button" className="ghost shortlist-button" onClick={() => setShortlistOpen(true)}>
          短名单
          <span className="count-badge">{shortlist?.urns.length ?? 0}</span>
        </button>
      </header>

      {searchError && <p className="toast">{searchError}</p>}
      {loadError && <p className="toast warn">{loadError}</p>}
      {!data && !loadError && <p className="toast">正在读取公立学校名录…</p>}

      <Panel
        meta={data?.meta ?? null}
        totalOnMap={mapSchools.length}
        origin={origin}
        filters={filters}
        filtersOpen={filtersOpen}
        ranked={ranked}
        selected={selected}
        sheet={sheet}
        shortlisted={savedUrns}
        searchNote={searchNote}
        notice={notice}
        onToggleSheet={() => setSheet((current) => (current === "peek" ? "open" : "peek"))}
        onFiltersOpen={setFiltersOpen}
        onChangeFilters={changeFilters}
        onSelect={selectSchool}
        onBack={() => setSelectedUrn(null)}
        onToggleShortlist={toggleShortlist}
        showSchoolCircle={schoolCircle}
        bus={selectedBus}
        nearbyBuses={nearbyBuses}
        nameHits={nameHits}
        activeRoute={activeRoute && selected && activeRoute.urn === selected.u ? activeRoute.index : null}
        onToggleSchoolCircle={setSchoolCircle}
        onShowRoute={(index) => {
          if (!selected) return;
          setActiveRoute({ urn: selected.u, index });
          if (window.innerWidth < 960) setSheet("peek");
        }}
        onClearRoute={() => setActiveRoute(null)}
      />

      <footer className="legal-bar">
        <a
          href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
          target="_blank"
          rel="noreferrer"
        >
          Contains public sector information licensed under the Open Government Licence v3.0
        </a>
        <span aria-hidden="true">·</span>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap contributors
        </a>
      </footer>

      {shortlistOpen && shortlist && (
        <ShortlistDrawer
          schools={shortlistSchools}
          compare={shortlist.compare}
          onClose={() => setShortlistOpen(false)}
          onOpen={selectSchool}
          onRemove={toggleShortlist}
          onToggleCompare={toggleCompare}
          onCompare={() => {
            if ((shortlist.compare.length ?? 0) >= 2) {
              setShortlistOpen(false);
              setCompareOpen(true);
            }
          }}
          onClear={() => setShortlist({ urns: [], compare: [] })}
        />
      )}

      {compareOpen && (
        <CompareView
          schools={compareSchools}
          origin={origin}
          onClose={() => setCompareOpen(false)}
          onRemove={toggleCompare}
        />
      )}
    </div>
  );
}
