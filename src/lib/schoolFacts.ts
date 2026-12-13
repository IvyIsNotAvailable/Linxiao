export interface Cited {
  q?: string | null;
  u?: string | null;
  a?: string | null;
}

export interface FeeTier extends Cited {
  label?: string | null;
  phase?: string | null;
  boarding?: string | null;
  term?: number | null;
  year?: number | null;
}

export interface IncludeItem extends Cited {
  v?: boolean | null;
  note?: string | null;
}

export interface FeeExtra extends Cited {
  item?: string | null;
  amount?: number | null;
  unit?: string | null;
  note?: string | null;
}

export interface FeeRecord {
  year?: string | null;
  vat?: (Cited & { included?: boolean | null }) | null;
  tiers?: FeeTier[] | null;
  includes?: Record<string, IncludeItem> | null;
  extras?: FeeExtra[] | null;
}

export interface HourItem extends Cited {
  label?: string | null;
  start?: string | null;
  end?: string | null;
  days?: string | null;
  note?: string | null;
}

export interface WrapItem extends Cited {
  kind?: string | null;
  start?: string | null;
  end?: string | null;
  cost?: string | null;
}

export interface HeadRecord extends Cited {
  name?: string | null;
  title?: string | null;
  since?: number | string | null;
  bio_zh?: string | null;
  roles?: { role?: string | null; org?: string | null; years?: string | null }[] | null;
  edu?: { qual?: string | null; inst?: string | null }[] | null;
}

export interface PrivateProfile {
  status?: string | null;
  fees?: FeeRecord | null;
  hours?: { items?: HourItem[] | null; wrap?: WrapItem[] | null } | null;
  head?: HeadRecord | null;
}

export type QuoteSource = [string, string] | [string, string, string];

export interface StateHoursSchool {
  n?: string;
  m?: [string, string];
  m_half_day?: boolean;
  d?: [string, string, string, number | number[]][];
  wh?: [number, number | number[]];
  wh_more?: [string, number, number | number[]][];
  g?: [string, string, number | number[]][];
  bc?: [string, string, string, number | number[]][];
  as?: [string, string, string, number | number[]][];
  src?: QuoteSource[];
}

export interface StateHoursFile {
  schools?: Record<string, StateHoursSchool>;
}

export interface MumsnetReview {
  name?: string;
  sector?: string;
  status?: string;
  pros_zh?: string[];
  cons_zh?: string[];
  summary_zh?: string;
  thread_count?: number;
  date_range?: string;
  sources?: { title?: string; url?: string; date?: string }[];
}

export interface MumsnetFile {
  schools?: Record<string, MumsnetReview>;
}

const INCLUDE_LABEL: Record<string, string> = {
  lunch: "午餐",
  books_stationery: "书本文具",
  trips: "外出活动",
  exam_fees: "考试费",
  wraparound_care: "课后托管",
  transport: "校车",
  uniform: "校服",
  insurance: "保险",
  lessons_extra: "额外课程",
};

const UNIT_LABEL: Record<string, string> = {
  one_off: "一次性",
  per_term: "每学期",
  per_year: "每年",
  per_session: "每次",
  per_day: "每天",
  per_hour: "每小时",
  per_week: "每周",
};

const BOARD_LABEL: Record<string, string> = {
  day: "走读",
  weekly_boarding: "周宿",
  full_boarding: "全宿",
  flexi_boarding: "弹性寄宿",
};

export const WRAP_LABEL: Record<string, string> = {
  after_school: "课后",
  early_drop_off: "早送",
  breakfast_club: "早餐",
  late_stay: "晚托",
  other: "其他",
};

export const PROFILE_STATUS_NOTE: Record<string, string> = {
  no_website: "没有找到学校网站。",
  bot_challenge_archive: "学校网站拦截了自动读取，以下来自互联网档案馆的公开存档。",
  bot_challenge_no_archive: "学校网站拦截了自动读取，没有找到可用存档。",
  site_error_archive: "学校网站打不开，以下来自互联网档案馆的公开存档。",
  site_error: "学校网站打不开，没有读到更多内容。",
};

let profilesPromise: Promise<Record<string, PrivateProfile>> | null = null;
let stateHoursPromise: Promise<Record<string, StateHoursSchool>> | null = null;
let mumsnetPromise: Promise<Record<string, MumsnetReview>> | null = null;

function fetchJson<T>(path: string): Promise<T> {
  return fetch(`${import.meta.env.BASE_URL}${path}`).then((response) => {
    if (!response.ok) throw new Error(String(response.status));
    return response.json() as Promise<T>;
  });
}

export function loadPrivateProfiles(): Promise<Record<string, PrivateProfile>> {
  if (!profilesPromise) {
    profilesPromise = fetchJson<Record<string, PrivateProfile>>("private-profiles.json").catch((error: unknown) => {
      profilesPromise = null;
      throw error;
    });
  }
  return profilesPromise;
}

export function loadStateHours(): Promise<Record<string, StateHoursSchool>> {
  if (!stateHoursPromise) {
    stateHoursPromise = fetchJson<StateHoursFile>("london-state-hours.json")
      .then((file) => file.schools ?? {})
      .catch((error: unknown) => {
        stateHoursPromise = null;
        throw error;
      });
  }
  return stateHoursPromise;
}

export function loadMumsnet(): Promise<Record<string, MumsnetReview>> {
  if (!mumsnetPromise) {
    mumsnetPromise = fetchJson<MumsnetFile>("mumsnet-reviews.json")
      .then((file) => file.schools ?? {})
      .catch((error: unknown) => {
        mumsnetPromise = null;
        throw error;
      });
  }
  return mumsnetPromise;
}

export function httpUrl(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  if (text.startsWith("https://") || text.startsWith("http://")) return text;
  return null;
}

export function gbp(amount: number): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

export function includeLabel(key: string): string {
  return INCLUDE_LABEL[key] ?? key;
}

export function unitLabel(unit: string | null | undefined): string | null {
  if (!unit) return null;
  return UNIT_LABEL[unit] ?? null;
}

export function boardingLabel(boarding: string | null | undefined): string | null {
  if (!boarding) return null;
  return BOARD_LABEL[boarding] ?? null;
}

export function clockRange(start?: string | null, end?: string | null): string {
  if (start && end) return `${start}–${end}`;
  if (start) return `${start} 开始`;
  if (end) return `至 ${end}`;
  return "时间未公布";
}

export function groupLabel(group: string): string {
  if (group === "all") return "全校";
  return group;
}

export function sourceRefs(ref: number | number[] | undefined): number[] {
  if (typeof ref === "number") return [ref];
  if (Array.isArray(ref)) return ref.filter((item) => typeof item === "number");
  return [];
}

export function citedSources(
  src: QuoteSource[] | undefined,
  ref: number | number[] | undefined,
): { url: string; archive: string | null }[] {
  return sourceRefs(ref)
    .map((index) => src?.[index])
    .filter((row): row is QuoteSource => Array.isArray(row) && typeof row[0] === "string")
    .map((row) => ({ url: row[0], archive: httpUrl(row[2]) }));
}
