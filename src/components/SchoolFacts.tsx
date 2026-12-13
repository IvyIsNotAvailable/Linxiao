import { useEffect, useState } from "react";
import {
  PROFILE_STATUS_NOTE,
  WRAP_LABEL,
  boardingLabel,
  citedSources,
  clockRange,
  gbp,
  groupLabel,
  httpUrl,
  includeLabel,
  loadMumsnet,
  loadPrivateProfiles,
  loadStateHours,
  unitLabel,
  type FeeRecord,
  type HeadRecord,
  type MumsnetReview,
  type PrivateProfile,
  type StateHoursSchool,
} from "../lib/schoolFacts";

function ArchiveLinks({ url, archive }: { url?: string | null; archive?: string | null }) {
  const live = httpUrl(url);
  const saved = httpUrl(archive);
  if (!live && !saved) return null;
  return (
    <span className="extra-links">
      {live && (
        <a href={live} target="_blank" rel="noreferrer">
          来源
        </a>
      )}
      {saved && (
        <a href={saved} target="_blank" rel="noreferrer">
          来自互联网档案馆存档
        </a>
      )}
    </span>
  );
}

export function PrivateProfilePanel({ urn }: { urn: number }) {
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");
  const [profile, setProfile] = useState<PrivateProfile | null>(null);

  useEffect(() => {
    let cancel = false;
    loadPrivateProfiles()
      .then((records) => {
        if (cancel) return;
        setProfile(records[String(urn)] ?? null);
        setState("ready");
      })
      .catch(() => {
        if (!cancel) setState("error");
      });
    return () => {
      cancel = true;
    };
  }, [urn]);

  if (state === "loading") return <p className="detail-note">正在读取学费、作息和校长信息…</p>;
  if (state === "error") return <p className="detail-note">学费、作息和校长信息没有载入。</p>;
  if (!profile) return <p className="fine">没有这所学校的学费、作息或校长记录。</p>;

  const note = profile.status && profile.status !== "ok" ? PROFILE_STATUS_NOTE[profile.status] : null;
  return (
    <>
      {note && <p className="detail-note">{note}</p>}
      <FeesSection fees={profile.fees} />
      <PrivateHours hours={profile.hours} />
      <HeadSection head={profile.head} />
    </>
  );
}

function FeesSection({ fees }: { fees?: FeeRecord | null }) {
  const tiers = (fees?.tiers ?? []).filter((tier) => tier.label || tier.term != null || tier.year != null);
  const includes = Object.entries(fees?.includes ?? {}).filter(([, item]) => typeof item?.v === "boolean");
  const extras = (fees?.extras ?? []).filter((extra) => extra.item);
  if (!fees || (tiers.length === 0 && includes.length === 0 && extras.length === 0 && fees.vat?.included == null)) return null;
  const source = fees.vat?.u || tiers.find((tier) => tier.u)?.u;
  const archive = fees.vat?.a || tiers.find((tier) => tier.a)?.a;
  return (
    <section className="extra-section">
      <div className="extra-row">
        <h3>学费与构成</h3>
        <ArchiveLinks url={source} archive={archive} />
      </div>
      {fees.year && <p className="fine">学年 {fees.year}</p>}
      {fees.vat?.included === true && <span className="vat-badge on">含 VAT</span>}
      {fees.vat?.included === false && <span className="vat-badge">不含 VAT</span>}
      {tiers.length > 0 && (
        <div className="exam-scroll">
          <table className="exam-table">
            <thead>
              <tr>
                <th>阶段</th>
                <th>每学期</th>
                <th>每年</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map((tier, index) => (
                <tr key={`${tier.label}-${index}`}>
                  <td>
                    {tier.label || "未命名"}
                    {boardingLabel(tier.boarding) ? <span className="en-sub">{boardingLabel(tier.boarding)}</span> : null}
                  </td>
                  <td className="num">{typeof tier.term === "number" ? gbp(tier.term) : "—"}</td>
                  <td className="num">{typeof tier.year === "number" ? gbp(tier.year) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {includes.length > 0 && (
        <div className="chip-row">
          {includes.map(([key, item]) => (
            <span key={key} className={item.v ? "info-chip on" : "info-chip"}>
              {includeLabel(key)}
              {item.v ? "包含" : "另付"}
            </span>
          ))}
        </div>
      )}
      {extras.length > 0 && (
        <ul className="extra-list">
          {extras.map((extra, index) => (
            <li key={`${extra.item}-${index}`}>
              <span>
                {extra.item}
                {typeof extra.amount === "number" ? ` ${gbp(extra.amount)}` : ""}
                {unitLabel(extra.unit) ? ` · ${unitLabel(extra.unit)}` : ""}
              </span>
              <ArchiveLinks url={extra.u} archive={extra.a} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PrivateHours({ hours }: { hours?: PrivateProfile["hours"] }) {
  const items = hours?.items ?? [];
  const wrap = hours?.wrap ?? [];
  if (items.length === 0 && wrap.length === 0) return null;
  const source = [...items, ...wrap].find((item) => item.u);
  return (
    <section className="extra-section">
      <div className="extra-row">
        <h3>每天上下学时间</h3>
        <ArchiveLinks url={source?.u} archive={source?.a} />
      </div>
      <ul className="extra-list">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`}>
            <span>
              {item.label || "在校"} {clockRange(item.start, item.end)}
              {item.days ? ` · ${item.days}` : ""}
            </span>
          </li>
        ))}
        {wrap.map((item, index) => (
          <li key={`${item.kind}-${index}`}>
            <span>
              {WRAP_LABEL[item.kind ?? ""] || "托管"} {clockRange(item.start, item.end)}
              {item.cost ? <span className="en-sub">{item.cost}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HeadSection({ head }: { head?: HeadRecord | null }) {
  if (!head?.name && !head?.bio_zh) return null;
  const roles = (head.roles ?? []).filter((role) => role.role || role.org);
  const edu = (head.edu ?? []).filter((item) => item.qual || item.inst);
  return (
    <section className="extra-section">
      <div className="extra-row">
        <h3>现任校长与履历</h3>
        <ArchiveLinks url={head.u} archive={head.a} />
      </div>
      <p className="extra-row">
        <span>
          <strong>{head.name || "姓名未公布"}</strong>
          {head.title ? ` · ${head.title}` : ""}
          {head.since ? ` · ${head.since} 年起` : ""}
        </span>
      </p>
      {head.bio_zh && <p className="detail-note">{head.bio_zh}</p>}
      {roles.length > 0 && (
        <ul className="extra-list">
          {roles.map((role, index) => (
            <li key={`${role.role}-${index}`}>
              <span>
                {role.role}
                {role.org ? ` · ${role.org}` : ""}
                {role.years ? ` · ${role.years}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
      {edu.length > 0 && (
        <ul className="extra-list">
          {edu.map((item, index) => (
            <li key={`${item.qual}-${index}`}>
              <span>
                {item.qual}
                {item.inst ? ` · ${item.inst}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function StateHoursPanel({ urn }: { urn: number }) {
  const [record, setRecord] = useState<StateHoursSchool | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancel = false;
    loadStateHours()
      .then((schools) => {
        if (!cancel) setRecord(schools[String(urn)] ?? null);
      })
      .catch(() => {
        if (!cancel) setFailed(true);
      });
    return () => {
      cancel = true;
    };
  }, [urn]);

  if (failed) return <p className="detail-note">上下学时间没有载入。</p>;
  if (!record) return null;
  const main = record.m;
  const sources = record.src ?? [];
  const first = citedSources(sources, record.d?.[0]?.[3] ?? record.wh?.[1])[0];
  return (
    <section className="extra-section">
      <div className="extra-row">
        <h3>每天上下学时间</h3>
        {first && <ArchiveLinks url={first.url} archive={first.archive} />}
      </div>
      {main && (
        <p className="day-main">
          正课 {main[0]}–{main[1]}
          {record.m_half_day ? <span className="en-sub">只公布了半天托班</span> : null}
        </p>
      )}
      {record.wh && <p className="fine">每周上课约 {record.wh[0]} 小时</p>}
      {(record.wh_more ?? []).map((row, index) => (
        <p key={`wh-${index}`} className="fine">
          {groupLabel(row[0])} 每周 {row[1]} 小时
        </p>
      ))}
      <TimedList title="分时段" rows={record.d} sources={sources} hideSingleAll />
      <GateList rows={record.g} sources={sources} />
      <TimedList title="早餐俱乐部" rows={record.bc} sources={sources} />
      <TimedList title="课后托管" rows={record.as} sources={sources} />
    </section>
  );
}

function TimedList({
  title,
  rows,
  sources,
  hideSingleAll = false,
}: {
  title: string;
  rows?: [string, string, string, number | number[]][];
  sources: StateHoursSchool["src"];
  hideSingleAll?: boolean;
}) {
  if (!rows || rows.length === 0) return null;
  if (hideSingleAll && rows.length === 1 && rows[0][0] === "all") return null;
  return (
    <div className="extra-block">
      <strong>{title}</strong>
      <ul className="extra-list">
        {rows.map((row, index) => {
          const link = citedSources(sources, row[3])[0];
          return (
            <li key={`${row[0]}-${index}`}>
              <span>
                {groupLabel(row[0])} {row[1]}–{row[2]}
              </span>
              {link && <ArchiveLinks url={link.url} archive={link.archive} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function GateList({
  rows,
  sources,
}: {
  rows?: [string, string, number | number[]][];
  sources: StateHoursSchool["src"];
}) {
  if (!rows || rows.length === 0) return null;
  return (
    <ul className="extra-list">
      {rows.map((row, index) => {
        const link = citedSources(sources, row[2])[0];
        return (
          <li key={`${row[0]}-${index}`}>
            <span>
              {groupLabel(row[0])} 校门 {row[1]} 开
            </span>
            {link && <ArchiveLinks url={link.url} archive={link.archive} />}
          </li>
        );
      })}
    </ul>
  );
}

export function MumsnetPanel({ urn }: { urn: number }) {
  const [review, setReview] = useState<MumsnetReview | null | undefined>(undefined);

  useEffect(() => {
    let cancel = false;
    loadMumsnet()
      .then((schools) => {
        if (!cancel) setReview(schools[String(urn)] ?? null);
      })
      .catch(() => {
        if (!cancel) setReview(null);
      });
    return () => {
      cancel = true;
    };
  }, [urn]);

  if (!review) return null;
  const sources = (review.sources ?? []).filter((source) => httpUrl(source.url));
  return (
    <section className="extra-section">
      <h3>家长评价（Mumsnet 近五年）</h3>
      <p className="fine">基于 Mumsnet 近五年家长讨论整理，仅供参考。</p>
      <p className="fine">
        {typeof review.thread_count === "number" ? `${review.thread_count} 个讨论帖` : "讨论帖数量未标明"}
        {review.date_range ? ` · ${review.date_range}` : ""}
      </p>
      {review.status === "ok" ? (
        <>
          {review.summary_zh && <p className="detail-note">{review.summary_zh}</p>}
          <OpinionList title="好评" items={review.pros_zh} tone="pro" />
          <OpinionList title="差评" items={review.cons_zh} tone="con" />
        </>
      ) : (
        <p className="detail-note">近年有家长讨论，但没有整理出明确的好评或差评。</p>
      )}
      {sources.length > 0 && (
        <details className="source-fold">
          <summary>讨论帖来源</summary>
          <ul className="extra-list">
            {sources.map((source) => (
              <li key={source.url}>
                <a href={httpUrl(source.url) ?? undefined} target="_blank" rel="noreferrer">
                  {source.title || "Mumsnet 讨论"}
                  {source.date ? ` · ${source.date}` : ""}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function OpinionList({ title, items, tone }: { title: string; items?: string[]; tone: "pro" | "con" }) {
  const lines = (items ?? []).map((item) => item.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  return (
    <div className={tone === "pro" ? "opinion pro" : "opinion con"}>
      <strong>{title}</strong>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}
