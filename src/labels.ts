import type { Gender, Phase, RatingKey, School, SchoolType } from "./types";

export const PHASE_LABEL: Record<Phase, string> = {
  p: "小学",
  s: "中学",
  a: "一贯制",
};

export const TYPE_LABEL: Record<SchoolType, string> = {
  ac: "学园 Academy",
  co: "社区学校",
  vo: "志愿学校",
  fo: "基金会学校",
  ot: "其他",
  id: "私立学校",
};

export const SECTOR_LABEL = {
  st: "公立",
  in: "私立",
} as const;

export const RATING_LABEL: Record<RatingKey, string> = {
  o: "杰出",
  g: "良好",
  r: "需要改进",
  i: "不足",
  n: "暂无总评",
};

export const RATING_EN: Record<RatingKey, string> = {
  o: "Outstanding",
  g: "Good",
  r: "Requires improvement",
  i: "Inadequate",
  n: "No overall grade",
};

export const RATING_COLOR: Record<RatingKey, string> = {
  o: "#0e7a45",
  g: "#1f6f8a",
  r: "#c4841d",
  i: "#a33b32",
  n: "#8a8478",
};

const GENDER_LABEL: Record<Gender, string> = {
  m: "男女混合",
  b: "男校",
  g: "女校",
  x: "未标明",
};

const RELIGION_ZH: Record<string, string> = {
  "Church of England": "英格兰教会",
  "Roman Catholic": "天主教",
  Catholic: "天主教",
  "Church of England/Roman Catholic": "英格兰教会 / 天主教",
  Jewish: "犹太教",
  Muslim: "伊斯兰教",
  Islam: "伊斯兰教",
  Anglican: "圣公会",
  "Orthodox Jewish": "正统犹太教",
  Hindu: "印度教",
  Sikh: "锡克教",
  Methodist: "循道宗",
  "United Reformed Church": "联合归正教会",
  Christian: "基督教",
  Quaker: "贵格会",
  "Greek Orthodox": "希腊正教",
  "Church of England/Methodist": "英格兰教会 / 循道宗",
  "Church of England/Christian": "英格兰教会 / 基督教",
};

export function genderLabel(gender: Gender): string {
  return GENDER_LABEL[gender];
}

export function boardingLabel(value: string): string | null {
  if (!value) return null;
  const known: Record<string, string> = {
    "No boarders": "无寄宿",
    "Boarding school": "有寄宿",
    "Children's home (Boarding school)": "儿童之家（寄宿）",
  };
  return known[value] ? `${known[value]}（${value}）` : value;
}

export function inspectorateLabel(value: string): string | null {
  if (!value) return null;
  if (value === "ISI") return "ISI（独立学校视察，不是 Ofsted 总评）";
  if (value === "Ofsted") return "Ofsted（名录里登记的视察机构）";
  return value;
}

export function religionLabel(value: string): string {
  if (!value) return "无";
  const zh = RELIGION_ZH[value];
  return zh ? `${zh}（${value}）` : value;
}

export function ageLabel(school: School): string {
  if (school.lo == null || school.hi == null) return "未公布";
  return `${school.lo}–${school.hi} 岁`;
}

export function pupilsLabel(count: number | null): string {
  if (count == null) return "未公布";
  return `${count.toLocaleString("en-GB")} 人`;
}

export function formatIsoDate(iso: string): string {
  if (!iso) return "未公布";
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${year}年${Number(month)}月${Number(day)}日`;
}

export function phaseDetail(school: School): string {
  const bucket = PHASE_LABEL[school.ph];
  if (school.pd) {
    const reason = school.sp
      ? "这是特殊学校，筛选学段按法定年龄划分。"
      : "名录没有单列小学或中学，筛选学段按法定年龄划分。";
    return `${bucket}。官方学段为 Not applicable。${reason}`;
  }
  if (school.pn && school.pn !== officialPhaseName(school.ph)) {
    return `${bucket}（官方学段 ${school.pn}）`;
  }
  return `${bucket}（${school.pn || officialPhaseName(school.ph)}）`;
}

function officialPhaseName(phase: Phase): string {
  if (phase === "p") return "Primary";
  if (phase === "s") return "Secondary";
  return "All-through";
}
