import type { BusRecord, Origin, School } from "../types";
import { stopIsApproximate, stopIsPlotted } from "../lib/bus";
import { aliasesFor } from "../lib/names";
import { ratingKey } from "../types";
import {
  PHASE_LABEL,
  RATING_COLOR,
  RATING_EN,
  RATING_LABEL,
  SECTOR_LABEL,
  TYPE_LABEL,
  ageLabel,
  boardingLabel,
  formatIsoDate,
  genderLabel,
  inspectorateLabel,
  phaseDetail,
  pupilsLabel,
  religionLabel,
} from "../labels";
import { distanceKm, formatDistance } from "../lib/geo";
import { PrivatePaths } from "./PrivatePaths";
import { MumsnetPanel, PrivateProfilePanel, StateHoursPanel } from "./SchoolFacts";

interface Props {
  school: School;
  origin: Origin | null;
  saved: boolean;
  showSchoolCircle: boolean;
  bus: BusRecord | null;
  activeRoute: number | null;
  onBack: () => void;
  onToggleShortlist: () => void;
  onToggleSchoolCircle: (on: boolean) => void;
  onShowRoute: (index: number) => void;
  onClearRoute: () => void;
}

export function SchoolDetail({
  school,
  origin,
  saved,
  showSchoolCircle,
  bus,
  activeRoute,
  onBack,
  onToggleShortlist,
  onToggleSchoolCircle,
  onShowRoute,
  onClearRoute,
}: Props) {
  const key = ratingKey(school);
  const independent = school.sec === "in";
  const aliases = aliasesFor(school.u);
  const km = origin ? distanceKm(origin.lat, origin.lng, school.lat, school.lng) : null;
  const boarding = boardingLabel(school.bo);
  const inspectorate = inspectorateLabel(school.ins);
  return (
    <article className="detail">
      <div className="detail-actions">
        <button type="button" className="text-button" onClick={onBack}>
          ← 返回列表
        </button>
        <button type="button" className={`text-button ${saved ? "saved" : ""}`} onClick={onToggleShortlist}>
          {saved ? "★ 已在短名单" : "☆ 加入短名单"}
        </button>
      </div>
      <h2>{school.n}</h2>
      <p className="urn">
        教育部登记名 · URN {school.u}
        {independent ? " · 私立" : " · 公立"}
      </p>
      {aliases.length > 0 && (
        <p className="detail-note">也被称为 {aliases.join("、")}。上方英文校名是教育部登记名。</p>
      )}
      <p className="rating-line">
        <span className="rating-pill" style={{ background: RATING_COLOR[key] }}>
          {RATING_LABEL[key]}
        </span>
        <span>{RATING_EN[key]}</span>
      </p>
      {school.rd ? (
        <p className="detail-note">分级督导日期 {formatIsoDate(school.rd)}。这是最近一次给出总评、且 Ofsted 标明对应当前 URN 的督导。</p>
      ) : (
        <p className="detail-note">
          {independent
            ? "没有适用于这所学校的 Ofsted 总评。很多私立学校由 ISI 视察，ISI 的结论不会被换成杰出、良好、需要改进或不足。"
            : <>
                没有适用于该校当前 URN 的单一总评。2024年9月1日起，Ofsted 对公立学校的分级督导不再给出这一项，更早的总评会保留到下次督导（
                <a
                  href="https://www.gov.uk/government/statistics/state-funded-schools-inspections-and-outcomes-as-at-31-december-2024/methodology-state-funded-schools-inspections-and-outcomes-as-at-31-december-2024"
                  target="_blank"
                  rel="noreferrer"
                >
                  Ofsted 的统计说明
                </a>
                ）。
              </>}
        </p>
      )}
      <dl>
        <div>
          <dt>地址</dt>
          <dd>
            {school.ad || "未公布"}
            {school.pc ? `，${school.pc}` : ""}
          </dd>
        </div>
        <div>
          <dt>学段</dt>
          <dd>
            {phaseDetail(school)}
            {school.sp ? " 特殊学校。" : ""}
          </dd>
        </div>
        <div>
          <dt>办学</dt>
          <dd>{SECTOR_LABEL[school.sec]}</dd>
        </div>
        <div>
          <dt>类型</dt>
          <dd>
            {TYPE_LABEL[school.ty]}
            <span className="en-sub">{school.tn}</span>
          </dd>
        </div>
        <div>
          <dt>年龄</dt>
          <dd>{ageLabel(school)}</dd>
        </div>
        <div>
          <dt>在校学生</dt>
          <dd>{pupilsLabel(school.pu)}</dd>
        </div>
        <div>
          <dt>性别</dt>
          <dd>{genderLabel(school.ge)}</dd>
        </div>
        <div>
          <dt>宗教性质</dt>
          <dd>{religionLabel(school.re)}</dd>
        </div>
        {boarding && (
          <div>
            <dt>寄宿</dt>
            <dd>{boarding}</dd>
          </div>
        )}
        {independent && inspectorate && (
          <div>
            <dt>视察机构</dt>
            <dd>{inspectorate}</dd>
          </div>
        )}
        {!independent && (
          <div>
            <dt>招生</dt>
            <dd>{school.se ? "选拔制 Selective" : "名录未标为选拔制"}</dd>
          </div>
        )}
        <div>
          <dt>地方教育局</dt>
          <dd>{school.la || "未公布"}</dd>
        </div>
        <div>
          <dt>距邮编</dt>
          <dd>
            {origin && km != null ? `距 ${origin.postcode} 直线 ${formatDistance(km)}` : "先搜索邮编，才能计算直线距离。"}
            {independent ? " 私立学校没有学区，这里不画半径圈。" : ""}
          </dd>
        </div>
        <div>
          <dt>网站</dt>
          <dd>
            {school.w ? (
              <a href={school.w} target="_blank" rel="noreferrer">
                打开学校网站
              </a>
            ) : (
              "未公布"
            )}
          </dd>
        </div>
      </dl>
      {origin && !independent && (
        <label className="check-line">
          <input
            type="checkbox"
            checked={showSchoolCircle}
            onChange={(event) => onToggleSchoolCircle(event.target.checked)}
          />
          以这所学校为圆心，画同样的半径
        </label>
      )}
      {independent && <PrivateProfilePanel key={`profile-${school.u}`} urn={school.u} />}
      {!independent && <StateHoursPanel key={`hours-${school.u}`} urn={school.u} />}
      {independent && <PrivatePaths key={`paths-${school.u}`} urn={school.u} />}
      {independent && (
        <BusSection
          bus={bus}
          activeRoute={activeRoute}
          onShowRoute={onShowRoute}
          onClearRoute={onClearRoute}
        />
      )}
      <MumsnetPanel key={`mums-${school.u}`} urn={school.u} />
      <p className="fine">筛选学段简称：{PHASE_LABEL[school.ph]}。直线距离不是学区边界。</p>
    </article>
  );
}

function BusSection({
  bus,
  activeRoute,
  onShowRoute,
  onClearRoute,
}: {
  bus: BusRecord | null;
  activeRoute: number | null;
  onShowRoute: (index: number) => void;
  onClearRoute: () => void;
}) {
  return (
    <section className="bus-section">
      <h3>校车线路</h3>
      {!bus ? (
        <p className="detail-note">这所学校不在已核对的伦敦私立学校校车名单里。</p>
      ) : (
        <>
          {bus.statusLabel && <p className="status-label">{bus.statusLabel}</p>}
          {bus.note && <p className="detail-note">{bus.note}</p>}
          <p className="detail-note">
            名单来自学校公开页面，有的时刻表是前一学年的。站点是否还停、班次是否还开，请向学校确认。
          </p>
          {bus.routes.length === 0 ? null : (
            <ul className="bus-routes">
              {bus.routes.map((route, index) => {
                const open = activeRoute === index;
                const mapped = route.stops.filter(stopIsPlotted);
                return (
                  <li key={`${route.name}-${index}`} className={open ? "open" : ""}>
                    <strong>{route.name || "（线路未命名）"}</strong>
                    {route.operator && <span className="school-meta">运营商 {route.operator}</span>}
                    {route.notes && <span className="school-meta">{route.notes}</span>}
                    {route.lastChecked && <span className="school-meta">核对日期 {route.lastChecked}</span>}
                    {route.sourceUrls.map((url) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        查看来源
                      </a>
                    ))}
                    {mapped.length > 0 ? (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => (open ? onClearRoute() : onShowRoute(index))}
                      >
                        {open
                          ? "关闭地图线路"
                          : `在地图上查看 ${mapped.length} 个已定位站点${
                              mapped.length < route.stops.length ? `（共 ${route.stops.length} 站）` : ""
                            }`}
                      </button>
                    ) : (
                      route.stops.length === 0 && <span className="school-meta">公开页面没有站点名单。</span>
                    )}
                    {open && (
                      <ol className="bus-stops">
                        {route.stops.map((stop) => (
                          <li key={`${stop.order}-${stop.name}`} className={stopIsApproximate(stop) ? "approx" : ""}>
                            <span>
                              {stop.order}. {stop.name}
                              {stopIsApproximate(stop) ? "（大约，只定位到地区）" : ""}
                              {!stopIsPlotted(stop) ? "（未定位，不在地图上）" : ""}
                            </span>
                            <span className="school-meta">
                              {stop.am ? `早 ${stop.am}` : "早间时间未提供"}
                              {" · "}
                              {stop.pm ? `下午 ${stop.pm}` : "下午时间未提供"}
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
