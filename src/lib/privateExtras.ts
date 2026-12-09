export interface Figure {
  value?: number | null;
  basis?: string | null;
  note?: string | null;
  quote?: string | null;
  url?: string | null;
  archive_url?: string | null;
}

export interface NamedCount {
  name?: string | null;
  count?: number | null;
  stage?: string | null;
}

export interface NamedList {
  items?: NamedCount[] | null;
  url?: string | null;
  archive_url?: string | null;
  basis?: string | null;
}

export interface QualitativeNote {
  quote?: string | null;
  url?: string | null;
  archive_url?: string | null;
}

export interface DestinationYear {
  cohort_label?: string | null;
  destinations_quantitative?: boolean | null;
  leavers_count?: Figure | null;
  oxbridge?: Figure | null;
  russell_group_pct?: Figure | null;
  university_pct?: Figure | null;
  medicine_dentistry_vet?: Figure | null;
  overseas?: Figure | null;
  us?: Figure | null;
  apprenticeship_employment?: Figure | null;
  gap_year?: Figure | null;
  art_music?: Figure | null;
  offers_total?: Figure | null;
  scholarships_count?: Figure | null;
  gcse_9_7_pct?: Figure | null;
  gcse_9_8_pct?: Figure | null;
  gcse_9_pct?: Figure | null;
  alevel_astar_a_pct?: Figure | null;
  alevel_astar_b_pct?: Figure | null;
  alevel_astar_pct?: Figure | null;
  ib_average?: Figure | null;
  ib_40plus_pct?: Figure | null;
  top_universities?: NamedList | null;
  top_subjects?: NamedList | null;
  senior_schools?: NamedList | null;
  qualitative?: QualitativeNote[] | null;
}

export interface DfeYear {
  time_period?: string | null;
  cohort?: string | null;
  uk_higher_education_pct?: number | null;
  employment_pct?: number | null;
  not_sustained_pct?: number | null;
}

export interface DestinationRecord {
  coverage?: string | null;
  exam_coverage?: string | null;
  exam_years?: string[] | null;
  prep_coverage?: string | null;
  prep_years?: string[] | null;
  overall_coverage?: string | null;
  overall_years?: string[] | null;
  years?: Record<string, DestinationYear> | null;
  dfe_16_18?: Record<string, DfeYear> | null;
  dfe_source?: { url?: string | null; publication?: string | null; note?: string | null } | null;
}

export interface OfficialFeeder {
  school?: string | null;
  arrangement?: string | null;
  source_url?: string | null;
  caveat?: string | null;
}

export interface CommonDestination {
  school?: string | null;
  label?: string | null;
  years?: string[] | null;
  source_urls?: string[] | null;
}

export interface FeederSource {
  source_url?: string | null;
  note?: string | null;
}

export interface FeederRecord {
  group_name?: string | null;
  group_type?: string | null;
  parent_senior_school?: string | null;
  is_all_through_same_school?: boolean | null;
  official_feeder_to?: OfficialFeeder[] | null;
  common_destinations?: CommonDestination[] | null;
  notes?: string[] | null;
  sources?: FeederSource[] | null;
}

export interface PrivateExtras {
  destinations: Record<string, DestinationRecord>;
  feeders: Record<string, FeederRecord>;
}

const METRIC_KEYS = [
  "leavers_count",
  "oxbridge",
  "russell_group_pct",
  "university_pct",
  "medicine_dentistry_vet",
  "overseas",
  "us",
  "apprenticeship_employment",
  "gap_year",
  "art_music",
  "offers_total",
  "scholarships_count",
] as const;

export const EXAM_KEYS = [
  "gcse_9_7_pct",
  "gcse_9_8_pct",
  "gcse_9_pct",
  "alevel_astar_a_pct",
  "alevel_astar_b_pct",
  "alevel_astar_pct",
  "ib_average",
  "ib_40plus_pct",
] as const;

export const EXAM_LABEL: Record<(typeof EXAM_KEYS)[number], string> = {
  gcse_9_7_pct: "GCSE 9–7",
  gcse_9_8_pct: "GCSE 9–8",
  gcse_9_pct: "GCSE 9",
  alevel_astar_a_pct: "A-level A*–A",
  alevel_astar_b_pct: "A-level A*–B",
  alevel_astar_pct: "A-level A*",
  ib_average: "IB 平均分",
  ib_40plus_pct: "IB 40 分及以上",
};

export const STAGE_ORDER = ["11+", "13+", "16+"] as const;

export const METRIC_LABEL: Record<(typeof METRIC_KEYS)[number], string> = {
  leavers_count: "毕业生人数",
  oxbridge: "牛津、剑桥",
  russell_group_pct: "罗素集团",
  university_pct: "升入大学",
  medicine_dentistry_vet: "医学、牙科、兽医",
  overseas: "海外大学",
  us: "美国大学",
  apprenticeship_employment: "学徒或就业",
  gap_year: "间隔年",
  art_music: "艺术或音乐",
  offers_total: "录取通知总数",
  scholarships_count: "奖学金",
};

const BASIS_LABEL: Record<string, string> = {
  places: "录取名额",
  offers: "录取通知",
  entrants: "实际入学",
  pct: "百分比",
  unclear: "口径未说明",
};

let extrasPromise: Promise<PrivateExtras> | null = null;

/** Fetched once, the first time a private-school detail panel opens. */
export function loadPrivateExtras(): Promise<PrivateExtras> {
  if (!extrasPromise) {
    const base = import.meta.env.BASE_URL;
    extrasPromise = Promise.all([
      fetch(`${base}private-destinations.json`).then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<Record<string, DestinationRecord>>;
      }),
      fetch(`${base}private-feeders.json`).then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json() as Promise<Record<string, FeederRecord>>;
      }),
    ])
      .then(([destinations, feeders]) => ({ destinations, feeders }))
      .catch((error: unknown) => {
        extrasPromise = null;
        throw error;
      });
  }
  return extrasPromise;
}

export function cleanText(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

export function httpUrl(value: string | null | undefined): string | null {
  const text = cleanText(value ?? "");
  if (text.startsWith("https://") || text.startsWith("http://")) return text;
  return null;
}

function numericValue(figure: Figure | null | undefined): number | null {
  return typeof figure?.value === "number" && Number.isFinite(figure.value) ? figure.value : null;
}

function namedItems(list: NamedList | null | undefined): NamedCount[] {
  return (list?.items ?? []).filter((item) => cleanText(item.name ?? "").length > 0);
}

export function yearHasFigures(year: DestinationYear): boolean {
  if (METRIC_KEYS.some((key) => numericValue(year[key]) != null)) return true;
  return namedItems(year.top_universities).length > 0 || namedItems(year.top_subjects).length > 0 || namedItems(year.senior_schools).length > 0;
}

export function yearHasMetricFigures(year: DestinationYear): boolean {
  if (METRIC_KEYS.some((key) => numericValue(year[key]) != null)) return true;
  return namedItems(year.top_universities).length > 0 || namedItems(year.top_subjects).length > 0;
}

export function yearHasExamFigures(year: DestinationYear): boolean {
  return EXAM_KEYS.some((key) => numericValue(year[key]) != null);
}

export function formatExamFigure(key: (typeof EXAM_KEYS)[number], figure: Figure): string | null {
  const value = numericValue(figure);
  if (value == null) return null;
  if (key === "ib_average") return `${value} 分`;
  return `${value}%`;
}

export function basisLabel(basis: string | null | undefined): string | null {
  if (!basis) return null;
  return BASIS_LABEL[basis] ?? null;
}

function yearKeysDescending(keys: string[]): string[] {
  return keys.filter((year) => /^\d{4}$/.test(year)).sort((a, b) => Number(b) - Number(a));
}

export function examYearEntries(record: DestinationRecord): [string, DestinationYear][] {
  const years = record.years ?? {};
  const listed = (record.exam_years ?? []).filter((year) => years[year] && yearHasExamFigures(years[year]));
  const keys = listed.length > 0 ? listed : Object.keys(years).filter((year) => years[year] && yearHasExamFigures(years[year]));
  return yearKeysDescending(keys).map((year) => [year, years[year]]);
}

/** Prep destination lists keep every published year, including a fourth year such as 2023. */
export function prepListYears(record: DestinationRecord): [string, DestinationYear][] {
  const years = record.years ?? {};
  const hasList = (year: string) => namedItems(years[year]?.senior_schools).length > 0;
  const listed = (record.prep_years ?? []).filter(hasList);
  const keys = listed.length > 0 ? listed : Object.keys(years).filter(hasList);
  return yearKeysDescending(keys).map((year) => [year, years[year]]);
}

export function recentYearEntries(years: Record<string, DestinationYear> | null | undefined): [string, DestinationYear][] {
  return Object.entries(years ?? {})
    .filter(([year]) => /^\d{4}$/.test(year))
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .slice(0, 3);
}

export function recentDfeEntries(years: Record<string, DfeYear> | null | undefined): [string, DfeYear][] {
  return Object.entries(years ?? {})
    .filter(([year]) => /^\d{4}$/.test(year))
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .slice(0, 3);
}

export function formatFigure(key: (typeof METRIC_KEYS)[number], figure: Figure): string | null {
  const value = numericValue(figure);
  if (value == null) return null;
  const shown = key.endsWith("_pct") || figure.basis === "pct" ? `${value}%` : String(value);
  const basis = figure.basis ? BASIS_LABEL[figure.basis] : undefined;
  return basis ? `${shown}（${basis}）` : shown;
}

export function shortNote(note: string | null | undefined): string | null {
  const text = cleanText(note ?? "");
  if (!text || text.length > 160) return null;
  return text;
}

export function qualitativeExcerpt(year: DestinationYear): { text: string; url: string | null; archiveUrl: string | null } | null {
  const quote = (year.qualitative ?? []).find((item) => cleanText(item.quote ?? "").length > 0);
  if (!quote) return null;
  const text = cleanText(quote.quote ?? "");
  return {
    text: text.length > 180 ? `${text.slice(0, 177)}…` : text,
    url: httpUrl(quote.url),
    archiveUrl: httpUrl(quote.archive_url),
  };
}

export function coverageLine(coverage: string | null | undefined): string {
  if (coverage === "blocked" || coverage === "site_unreachable") {
    return "没有读到校方页面，学校未公开可核对的具体数字。";
  }
  if (coverage === "no_website") return "没有找到学校网站，学校未公开具体数字。";
  if (coverage === "qualitative_only") return "学校只公开了概括说法，没有具体数字。";
  return "学校未公开具体数字。";
}

export const GROUP_TYPE_LABEL: Record<string, string> = {
  independent_standalone: "独立办学，不属于已知教育集团",
  education_group: "教育集团",
  unknown: "集团归属未核对清楚",
  senior_school_junior: "某所高中的初中部",
  trust: "信托或办学团体",
};

export { METRIC_KEYS, numericValue, namedItems };
