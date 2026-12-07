export type Phase = "p" | "s" | "a";
export type SchoolType = "ac" | "co" | "fo" | "vo" | "ot" | "id";
export type Sector = "st" | "in";
export type Gender = "m" | "b" | "g" | "x";
export type Rating = "o" | "g" | "r" | "i";
export type RatingKey = Rating | "n";

export interface School {
  u: number;
  n: string;
  ph: Phase;
  pn: string;
  pd: 0 | 1;
  sec: Sector;
  ty: SchoolType;
  tn: string;
  sp: 0 | 1;
  fa: 0 | 1;
  se: 0 | 1;
  bo: string;
  ins: string;
  lo: number | null;
  hi: number | null;
  ge: Gender;
  re: string;
  pu: number | null;
  w: string;
  ad: string;
  pc: string;
  la: string;
  lat: number;
  lng: number;
  rt: Rating | "";
  rd: string;
}

export interface DatasetMeta {
  name: string;
  generated: string;
  giasFile: string;
  giasDate: string;
  giasUrl: string;
  censusDate: string;
  ofstedAsAt: string;
  ofstedTitle: string;
  ofstedUrl: string;
  licence: string;
  counts: {
    schools: number;
    state: number;
    independent: number;
    independentRated: number;
    rated: number;
    o: number;
    g: number;
    r: number;
    i: number;
    none: number;
  };
}

export interface Dataset {
  meta: DatasetMeta;
  schools: School[];
}

export interface Filters {
  sectors: Sector[];
  phases: Phase[];
  ratings: RatingKey[];
  types: SchoolType[];
  faithOnly: boolean;
  selectiveOnly: boolean;
  radiusKm: number;
}

export interface BusStop {
  order: number;
  name: string;
  lat: number | null;
  lng: number | null;
  /** Original geocode_confidence string. Area-level stops are drawn as approximate. */
  confidence: string;
  am: string;
  pm: string;
}

export interface BusRoute {
  name: string;
  operator: string;
  notes: string;
  sourceUrls: string[];
  lastChecked: string;
  stops: BusStop[];
}

export interface BusRecord {
  name: string;
  status: string;
  statusLabel: string;
  note: string;
  routes: BusRoute[];
}

export interface Origin {
  postcode: string;
  lat: number;
  lng: number;
  country: string;
}

export interface ShortlistState {
  urns: number[];
  compare: number[];
}

export const SECTORS: Sector[] = ["st", "in"];
export const PHASES: Phase[] = ["p", "s", "a"];
export const RATINGS: RatingKey[] = ["o", "g", "r", "i", "n"];
export const TYPES: SchoolType[] = ["ac", "co", "vo", "fo", "ot"];
export const RADIUS_OPTIONS = [1, 2, 3, 5, 8, 15];

export const DEFAULT_FILTERS: Filters = {
  sectors: [...SECTORS],
  phases: [...PHASES],
  ratings: [...RATINGS],
  types: [...TYPES],
  faithOnly: false,
  selectiveOnly: false,
  radiusKm: 5,
};

export function ratingKey(school: School): RatingKey {
  return school.rt || "n";
}
