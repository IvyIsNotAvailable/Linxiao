import type { Origin, School } from "../types";
import { ratingKey } from "../types";
import {
  RATING_EN,
  RATING_LABEL,
  SECTOR_LABEL,
  TYPE_LABEL,
  ageLabel,
  boardingLabel,
  formatIsoDate,
  genderLabel,
  phaseDetail,
  pupilsLabel,
  religionLabel,
} from "../labels";
import { distanceKm, formatDistance } from "../lib/geo";

interface Props {
  schools: School[];
  origin: Origin | null;
  onClose: () => void;
  onRemove: (urn: number) => void;
}

export function CompareView({ schools, origin, onClose, onRemove }: Props) {
  const rows: { label: string; value: (school: School) => string }[] = [
    { label: "办学", value: (school) => SECTOR_LABEL[school.sec] },
    { label: "学段", value: (school) => phaseDetail(school) },
    { label: "类型", value: (school) => `${TYPE_LABEL[school.ty]} · ${school.tn}` },
    { label: "年龄", value: (school) => ageLabel(school) },
    { label: "在校学生", value: (school) => pupilsLabel(school.pu) },
    { label: "性别", value: (school) => genderLabel(school.ge) },
    { label: "宗教性质", value: (school) => religionLabel(school.re) },
    { label: "寄宿", value: (school) => boardingLabel(school.bo) ?? "未标明" },
    {
      label: "督导总评",
      value: (school) => {
        const key = ratingKey(school);
        return `${RATING_LABEL[key]}（${RATING_EN[key]}）`;
      },
    },
    { label: "分级督导日期", value: (school) => (school.rd ? formatIsoDate(school.rd) : "无总评日期") },
    {
      label: "招生",
      value: (school) => (school.sec === "in" ? "私立学校不显示" : school.se ? "选拔制" : "未标为选拔制"),
    },
    { label: "地方教育局", value: (school) => school.la || "未公布" },
    {
      label: "直线距离",
      value: (school) =>
        origin
          ? formatDistance(distanceKm(origin.lat, origin.lng, school.lat, school.lng))
          : "尚未搜索邮编",
    },
    {
      label: "地址",
      value: (school) => [school.ad, school.pc].filter(Boolean).join("，") || "未公布",
    },
  ];

  return (
    <div className="compare-screen" role="dialog" aria-modal="true" aria-labelledby="compare-title">
      <header className="compare-head">
        <div>
          <p className="brand-kicker">LINXIAO</p>
          <h2 id="compare-title">并排对比</h2>
        </div>
        <button type="button" className="solid" onClick={onClose}>
          关闭
        </button>
      </header>
      <p className="fine compare-note">
        {origin ? `距离以 ${origin.postcode} 为起点。` : "搜索邮编后，这里会补上直线距离。"}
        一次最多对比 4 所。
      </p>
      <div className="compare-scroll">
        <table>
          <thead>
            <tr>
              <th />
              {schools.map((school) => (
                <th key={school.u}>
                  <span>{school.n}</span>
                  <button type="button" className="text-button" onClick={() => onRemove(school.u)}>
                    移出对比
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                {schools.map((school) => (
                  <td key={school.u}>{row.value(school)}</td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">网站</th>
              {schools.map((school) => (
                <td key={school.u}>
                  {school.w ? (
                    <a href={school.w} target="_blank" rel="noreferrer">
                      打开
                    </a>
                  ) : (
                    "未公布"
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
