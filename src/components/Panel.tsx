import type { BusRecord, DatasetMeta, Filters, Origin, Phase, RatingKey, School, SchoolType, Sector } from "../types";
import type { NearbyBusStop } from "../lib/bus";
import type { NameHit } from "../lib/names";
import { PHASES, RADIUS_OPTIONS, RATINGS, SECTORS, TYPES, ratingKey } from "../types";
import { PHASE_LABEL, RATING_COLOR, RATING_LABEL, SECTOR_LABEL, TYPE_LABEL, ageLabel } from "../labels";
import { distanceKm, formatDistance } from "../lib/geo";
import type { RankedSchool } from "../lib/schools";
import { SchoolDetail } from "./SchoolDetail";

const LIST_CAP = 200;

interface Props {
  meta: DatasetMeta | null;
  totalOnMap: number;
  origin: Origin | null;
  filters: Filters;
  filtersOpen: boolean;
  ranked: RankedSchool[] | null;
  selected: School | null;
  sheet: "peek" | "open";
  shortlisted: Set<number>;
  searchNote: string | null;
  notice: string | null;
  onToggleSheet: () => void;
  onFiltersOpen: (open: boolean) => void;
  onChangeFilters: (filters: Filters) => void;
  onSelect: (urn: number) => void;
  onBack: () => void;
  onToggleShortlist: (urn: number) => void;
  showSchoolCircle: boolean;
  bus: BusRecord | null;
  nearbyBuses: NearbyBusStop[];
  nameHits: NameHit[];
  activeRoute: number | null;
  onToggleSchoolCircle: (on: boolean) => void;
  onShowRoute: (index: number) => void;
  onClearRoute: () => void;
}

function toggleValue<T extends string>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function Panel(props: Props) {
  const {
    meta,
    totalOnMap,
    origin,
    filters,
    filtersOpen,
    ranked,
    selected,
    sheet,
    shortlisted,
    searchNote,
    notice,
    onToggleSheet,
    onFiltersOpen,
    onChangeFilters,
    onSelect,
    onBack,
    onToggleShortlist,
    showSchoolCircle,
    bus,
    nearbyBuses,
    nameHits,
    activeRoute,
    onToggleSchoolCircle,
    onShowRoute,
    onClearRoute,
  } = props;

  const narrowed =
    filters.sectors.length !== SECTORS.length ||
    filters.phases.length !== PHASES.length ||
    filters.ratings.length !== RATINGS.length ||
    filters.types.length !== TYPES.length ||
    filters.faithOnly ||
    filters.selectiveOnly;

  const summary = origin
    ? `${origin.postcode} · ${filters.radiusKm} 公里内 ${ranked?.length ?? 0} 所`
    : `地图上 ${totalOnMap.toLocaleString("en-GB")} 所学校`;

  return (
    <aside className={`panel ${sheet === "peek" ? "peek" : "open"}`}>
      <button type="button" className="sheet-handle md:hidden" onClick={onToggleSheet}>
        <span className="handle-bar" />
        <span>{summary}</span>
        <span className="handle-action">{sheet === "peek" ? "展开" : "收起"}</span>
      </button>

      <div className="panel-body">
        <div className="radius-row">
          <span className="field-label">办学</span>
          <div className="segmented" role="group" aria-label="公立或私立">
            {SECTORS.map((sector) => (
              <button
                key={sector}
                type="button"
                aria-pressed={filters.sectors.includes(sector)}
                className={filters.sectors.includes(sector) ? "on" : ""}
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    sectors: toggleValue(filters.sectors, sector as Sector),
                  })
                }
              >
                {SECTOR_LABEL[sector]}
              </button>
            ))}
          </div>
        </div>
        <div className="radius-row">
          <span className="field-label">直线半径</span>
          <div className="segmented" role="group" aria-label="搜索半径">
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                aria-pressed={filters.radiusKm === km}
                className={filters.radiusKm === km ? "on" : ""}
                onClick={() => onChangeFilters({ ...filters, radiusKm: km })}
              >
                {km} 公里
              </button>
            ))}
          </div>
        </div>

        <div className="filter-bar">
          <button type="button" className="text-button" onClick={() => onFiltersOpen(!filtersOpen)}>
            筛选{narrowed ? " · 已缩小" : ""}
          </button>
          {narrowed && (
            <button
              type="button"
              className="text-button muted"
              onClick={() =>
                onChangeFilters({
                  ...filters,
                  sectors: [...SECTORS],
                  phases: [...PHASES],
                  ratings: [...RATINGS],
                  types: [...TYPES],
                  faithOnly: false,
                  selectiveOnly: false,
                })
              }
            >
              重置
            </button>
          )}
        </div>

        {filtersOpen && (
          <div className="filters">
            <CheckGroup
              label="学段"
              options={PHASES.map((phase) => ({ id: phase, label: PHASE_LABEL[phase] }))}
              selected={filters.phases}
              onToggle={(id) =>
                onChangeFilters({ ...filters, phases: toggleValue(filters.phases, id as Phase) })
              }
            />
            <CheckGroup
              label="督导总评"
              options={RATINGS.map((rating) => ({
                id: rating,
                label: RATING_LABEL[rating],
                color: RATING_COLOR[rating],
              }))}
              selected={filters.ratings}
              onToggle={(id) =>
                onChangeFilters({
                  ...filters,
                  ratings: toggleValue(filters.ratings, id as RatingKey),
                })
              }
            />
            <p className="fine">这份 Ofsted 数据里没有私立学校的总评。取消「暂无总评」后，私立学校不会出现。</p>
            <p className="fine">下面的类型只筛公立学校。私立学校用上面的「办学」。</p>
            <CheckGroup
              label="学校类型"
              options={TYPES.map((type) => ({ id: type, label: TYPE_LABEL[type] }))}
              selected={filters.types}
              onToggle={(id) =>
                onChangeFilters({ ...filters, types: toggleValue(filters.types, id as SchoolType) })
              }
            />
            <label className="check-line">
              <input
                type="checkbox"
                checked={filters.faithOnly}
                onChange={(event) => onChangeFilters({ ...filters, faithOnly: event.target.checked })}
              />
              只看有宗教性质的学校
            </label>
            <label className="check-line">
              <input
                type="checkbox"
                checked={filters.selectiveOnly}
                onChange={(event) =>
                  onChangeFilters({ ...filters, selectiveOnly: event.target.checked })
                }
              />
              只看文法 / 选拔制
            </label>
            <p className="fine">
              文法 / 选拔制只包含教育部登记的招生政策为 Selective 的学校，不根据校名猜测。
            </p>
          </div>
        )}

        {searchNote && <p className="note">{searchNote}</p>}
        {notice && <p className="note warn">{notice}</p>}

        <div className="list-scroll">
          {selected ? (
            <SchoolDetail
              school={selected}
              origin={origin}
              saved={shortlisted.has(selected.u)}
              showSchoolCircle={showSchoolCircle}
              bus={bus}
              activeRoute={activeRoute}
              onBack={onBack}
              onToggleShortlist={() => onToggleShortlist(selected.u)}
              onToggleSchoolCircle={onToggleSchoolCircle}
              onShowRoute={onShowRoute}
              onClearRoute={onClearRoute}
            />
          ) : (
            <>
              {nameHits.length > 0 && (
                <div className="nearby-bus">
                  <p className="result-count">名称匹配 · {nameHits.length} 所</p>
                  <ul className="school-list">
                    {nameHits.map((hit) => (
                      <li key={hit.school.u}>
                        <button type="button" className="school-row" onClick={() => onSelect(hit.school.u)}>
                          {hit.school.sec === "in" ? (
                            <span className="diamond" aria-hidden="true">◆</span>
                          ) : (
                            <span className="dot" style={{ background: RATING_COLOR[ratingKey(hit.school)] }} />
                          )}
                          <span className="school-copy">
                            <span className="school-name">{hit.school.n}</span>
                            <span className="school-meta">
                              {hit.matchedAlias ? `别名 ${hit.matchedAlias} · ` : ""}
                              {PHASE_LABEL[hit.school.ph]} · {hit.school.pc}
                              {origin
                                ? ` · ${formatDistance(distanceKm(origin.lat, origin.lng, hit.school.lat, hit.school.lng))}`
                                : ""}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {origin && nearbyBuses.length > 0 && (
                <div className="nearby-bus">
                  <p className="result-count">校车停在这附近的私立学校 · {nearbyBuses.length} 所</p>
                  <p className="fine">
                    下面是校车站点落在 {origin.postcode} 大约 1 公里内的学校。学校本身不一定在搜索半径里。班次请向学校确认。
                  </p>
                  <ul className="school-list">
                    {nearbyBuses.slice(0, 12).map((hit) => (
                      <li key={hit.urn}>
                        <button type="button" className="school-row" onClick={() => onSelect(hit.urn)}>
                          <span className="diamond" aria-hidden="true">◆</span>
                          <span className="school-copy">
                            <span className="school-name">{hit.schoolName}</span>
                            <span className="school-meta">
                              {hit.routeName || "线路未命名"} · {hit.stopName}
                              {hit.confidence === "到地区" ? " · 大约位置" : ""} · {formatDistance(hit.km)}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {nearbyBuses.length > 12 && (
                    <p className="fine">还有 {nearbyBuses.length - 12} 所。打开「校车站点」可以在地图上一起看。</p>
                  )}
                </div>
              )}
              <ResultList
                origin={origin}
                totalOnMap={totalOnMap}
                ranked={ranked}
                shortlisted={shortlisted}
                onSelect={onSelect}
                onToggleShortlist={onToggleShortlist}
              />
            </>
          )}
        </div>

        <p className="legend-line">
          <span><i className="swatch" style={{ background: "#0e7a45" }} />杰出</span>
          <span><i className="swatch" style={{ background: "#1f6f8a" }} />良好</span>
          <span><i className="swatch" style={{ background: "#c4841d" }} />需要改进</span>
          <span><i className="swatch" style={{ background: "#a33b32" }} />不足</span>
          <span><i className="swatch" style={{ background: "#8a8478" }} />暂无</span>
          <span><i className="diamond">◆</i>私立</span>
        </p>
        <p className="data-line">
          {meta
            ? `名录 ${meta.giasDate} · 学生人数普查 ${meta.censusDate || "未标明"} · Ofsted 总评截至 ${meta.ofstedAsAt}`
            : "正在读取学校名录"}
        </p>
        <details className="about-inline">
          <summary>关于距离和数据</summary>
          <p>
            距离是直线，不是步行时间，也不是学区边界。私立学校没有学区，所以不会以它们为圆心画半径。录取以学校和地方政府公布的规则为准。
          </p>
          <p>
            公立学校的总评只来自 Ofsted 截至 {meta?.ofstedAsAt ?? "公布日"} 的分级督导，而且必须对应当前 URN。2024年9月1日起，分级督导不再给出单一总评，更早的总评会保留到下次督导（
            <a
              href="https://www.gov.uk/government/statistics/state-funded-schools-inspections-and-outcomes-as-at-31-december-2024/methodology-state-funded-schools-inspections-and-outcomes-as-at-31-december-2024"
              target="_blank"
              rel="noreferrer"
            >
              Ofsted 的统计说明
            </a>
            ）。私立学校若没有总评，就保持「暂无总评」，不用 ISI 的结论填上。
          </p>
        </details>
      </div>
    </aside>
  );
}

function ResultList({
  origin,
  totalOnMap,
  ranked,
  shortlisted,
  onSelect,
  onToggleShortlist,
}: {
  origin: Origin | null;
  totalOnMap: number;
  ranked: RankedSchool[] | null;
  shortlisted: Set<number>;
  onSelect: (urn: number) => void;
  onToggleShortlist: (urn: number) => void;
}) {
  if (!origin || !ranked) {
    return (
      <div className="empty-copy">
        <p>输入邮编，按直线距离看附近的学校。公立和私立可以分开筛。</p>
        <p>地图上现在是英格兰 {totalOnMap.toLocaleString("en-GB")} 所在册学校。圆点是公立，菱形是私立。点聚合圆可以放大。</p>
      </div>
    );
  }
  if (ranked.length === 0) {
    return (
      <div className="empty-copy">
        <p>这个半径里没有符合筛选的学校。</p>
        <p>可以加大半径，或把学段、总评、类型放宽。</p>
      </div>
    );
  }
  const shown = ranked.slice(0, LIST_CAP);
  return (
    <div>
      <p className="result-count" aria-live="polite">
        按直线距离排列 · {ranked.length.toLocaleString("en-GB")} 所
        {ranked.some((item) => item.school.sec === "in")
          ? ` · 私立 ${ranked.filter((item) => item.school.sec === "in").length} 所`
          : ""}
      </p>
      <ul className="school-list">
        {shown.map(({ school, km }) => {
          const key = ratingKey(school);
          return (
            <li key={school.u}>
              <button type="button" className="school-row" onClick={() => onSelect(school.u)}>
                {school.sec === "in" ? (
                  <span className="diamond" aria-hidden="true">◆</span>
                ) : (
                  <span className="dot" style={{ background: RATING_COLOR[key] }} />
                )}
                <span className="school-copy">
                  <span className="school-name">{school.n}</span>
                  <span className="school-meta">
                    {school.sec === "in" ? "私立 · " : ""}
                    {PHASE_LABEL[school.ph]} · {TYPE_LABEL[school.ty]} · {ageLabel(school)}
                  </span>
                  <span className="school-meta">
                    {RATING_LABEL[key]}
                    {school.rd ? ` · ${school.rd}` : ""} · {formatDistance(km)}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className={`star ${shortlisted.has(school.u) ? "on" : ""}`}
                aria-pressed={shortlisted.has(school.u)}
                aria-label={shortlisted.has(school.u) ? `移出短名单 ${school.n}` : `加入短名单 ${school.n}`}
                onClick={() => onToggleShortlist(school.u)}
              >
                ★
              </button>
            </li>
          );
        })}
      </ul>
      {ranked.length > LIST_CAP && (
        <p className="fine">还有 {ranked.length - LIST_CAP} 所没列在这里。缩小半径或加上筛选后，列表会更短。地图上仍然看得到。</p>
      )}
    </div>
  );
}

function CheckGroup({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: { id: string; label: string; color?: string }[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="checks">
        {options.map((option) => (
          <label key={option.id} className="check-chip">
            <input
              type="checkbox"
              checked={selected.includes(option.id)}
              onChange={() => onToggle(option.id)}
            />
            {option.color && <span className="dot tiny" style={{ background: option.color }} />}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

