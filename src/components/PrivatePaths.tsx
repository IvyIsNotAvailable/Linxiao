import { useEffect, useState } from "react";
import {
  GROUP_TYPE_LABEL,
  METRIC_KEYS,
  METRIC_LABEL,
  cleanText,
  coverageLine,
  formatFigure,
  httpUrl,
  loadPrivateExtras,
  qualitativeExcerpt,
  recentDfeEntries,
  recentYearEntries,
  shortNote,
  yearHasFigures,
  type CommonDestination,
  type DestinationRecord,
  type DestinationYear,
  type FeederRecord,
  type NamedList,
} from "../lib/privateExtras";

type ExtrasState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; destination: DestinationRecord | null; feeder: FeederRecord | null };

export function PrivatePaths({ urn }: { urn: number }) {
  const [extras, setExtras] = useState<ExtrasState>({ status: "loading" });

  useEffect(() => {
    let cancel = false;
    loadPrivateExtras()
      .then(({ destinations, feeders }) => {
        if (cancel) return;
        const key = String(urn);
        setExtras({
          status: "ready",
          destination: destinations[key] ?? null,
          feeder: feeders[key] ?? null,
        });
      })
      .catch(() => {
        if (!cancel) setExtras({ status: "error" });
      });
    return () => {
      cancel = true;
    };
  }, [urn]);

  if (extras.status === "loading") {
    return <p className="detail-note">正在读取毕业生去向和集团信息…</p>;
  }
  if (extras.status === "error") {
    return <p className="detail-note">毕业生去向和集团信息没有载入。</p>;
  }

  return (
    <>
      <DestinationsSection record={extras.destination} />
      <GroupSection record={extras.feeder} />
    </>
  );
}

function SourceLink({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      来源
    </a>
  );
}

function DestinationsSection({ record }: { record: DestinationRecord | null }) {
  const years = recentYearEntries(record?.years).filter(([, year]) => yearHasFigures(year) || qualitativeExcerpt(year));
  const dfeYears = recentDfeEntries(record?.dfe_16_18);
  const dfeUrl = httpUrl(record?.dfe_source?.url);
  const empty = years.length === 0 && dfeYears.length === 0;

  return (
    <section className="extra-section">
      <h3>毕业生去向</h3>
      <p className="fine">
        各校统计牛津、剑桥的口径不一样：有的算录取通知，有的算实际入学或录取名额，数字不能直接比较。
      </p>
      {!record ? (
        <p className="detail-note">没有这所学校的毕业生去向记录。</p>
      ) : empty ? (
        <p className="detail-note">{coverageLine(record.coverage)}</p>
      ) : (
        years.map(([year, entry]) => <YearBlock key={year} year={year} entry={entry} />)
      )}
      {dfeYears.length > 0 && (
        <div className="extra-year">
          <h4>教育部 16–18 岁去向</h4>
          <p className="fine">这是教育部统计，只计英国高等教育。出国读书算在未采集里，不是牛津、剑桥人数。</p>
          {dfeYears.map(([year, entry]) => (
            <div key={year} className="extra-row">
              <span>
                {entry.time_period || year}
                {entry.cohort ? ` · ${entry.cohort} 人` : ""}
                {typeof entry.uk_higher_education_pct === "number" ? ` · 英国高等教育 ${entry.uk_higher_education_pct}%` : ""}
                {typeof entry.employment_pct === "number" ? ` · 就业 ${entry.employment_pct}%` : ""}
              </span>
              <SourceLink url={dfeUrl} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function YearBlock({ year, entry }: { year: string; entry: DestinationYear }) {
  const figures = yearHasFigures(entry);
  const excerpt = qualitativeExcerpt(entry);
  return (
    <div className="extra-year">
      <h4>{cleanText(entry.cohort_label || "") || `${year} 年`}</h4>
      {figures ? (
        <>
          {METRIC_KEYS.map((key) => {
            const figure = entry[key];
            if (!figure) return null;
            const shown = formatFigure(key, figure);
            if (!shown) return null;
            const note = shortNote(figure.note);
            return (
              <div key={key} className="extra-row">
                <span>
                  {METRIC_LABEL[key]} {shown}
                  {note ? <span className="en-sub">{note}</span> : null}
                </span>
                <SourceLink url={httpUrl(figure.url)} />
              </div>
            );
          })}
          <NameList title="大学去向" list={entry.top_universities} cap={12} />
          <NameList title="专业去向" list={entry.top_subjects} cap={8} />
          <NameList title="升入的中学" list={entry.senior_schools} cap={30} />
        </>
      ) : (
        <>
          <p className="detail-note">这一年学校只公开了概括说法，没有具体数字。</p>
          {excerpt && (
            <p className="fine">
              {excerpt.text} <SourceLink url={excerpt.url} />
            </p>
          )}
        </>
      )}
    </div>
  );
}

function NameList({ title, list, cap }: { title: string; list: NamedList | null | undefined; cap: number }) {
  const items = (list?.items ?? [])
    .map((item) => ({ name: cleanText(item.name ?? ""), count: typeof item.count === "number" ? item.count : null }))
    .filter((item) => item.name);
  if (items.length === 0) return null;
  const shown = items.slice(0, cap);
  const rest = items.length - shown.length;
  return (
    <div className="extra-block">
      <div className="extra-row">
        <strong>{title}</strong>
        <SourceLink url={httpUrl(list?.url)} />
      </div>
      <ul className="extra-list">
        {shown.map((item) => (
          <li key={item.name}>
            <span>{item.name}</span>
            {item.count != null && <span>{item.count}</span>}
          </li>
        ))}
      </ul>
      {rest > 0 && <p className="fine">还有 {rest} 所，见来源。</p>}
    </div>
  );
}

function GroupSection({ record }: { record: FeederRecord | null }) {
  return (
    <section className="extra-section">
      <h3>所属集团与直升</h3>
      {!record ? (
        <p className="detail-note">没有这所学校的集团或直升记录。</p>
      ) : (
        <>
          <p className="extra-row">
            <span>集团 {record.group_name ? cleanText(record.group_name) : "不属于已知教育集团"}</span>
          </p>
          {record.group_type && GROUP_TYPE_LABEL[record.group_type] && (
            <p className="fine">{GROUP_TYPE_LABEL[record.group_type]}</p>
          )}
          {record.is_all_through_same_school ? (
            <p className="detail-note">
              这是贯通式学校。低龄部升入的是本校中学部，不是另一所学校的直升。
              {record.parent_senior_school ? ` 对应中学部：${cleanText(record.parent_senior_school)}。` : ""}
            </p>
          ) : record.group_type === "senior_school_junior" || record.parent_senior_school ? (
            <p className="detail-note">
              {record.group_type === "senior_school_junior" ? "这是某所高中的初中部。" : "不是以独立初中部登记。"}
              {record.parent_senior_school ? ` 对应高中：${cleanText(record.parent_senior_school)}。` : ""}
            </p>
          ) : (
            <p className="detail-note">不是某一所高中的附属初中。</p>
          )}
          {(record.official_feeder_to ?? []).length === 0 ? (
            <p className="fine">没有公布对外的官方直升安排。</p>
          ) : (
            (record.official_feeder_to ?? []).map((item) => (
              <div key={`${item.school}-${item.source_url}`} className="extra-year">
                <h4>{cleanText(item.school || "升学安排")}</h4>
                {item.arrangement && <p className="arrangement">{cleanText(item.arrangement)}</p>}
                {item.caveat && <p className="fine">补充：{cleanText(item.caveat)}</p>}
                <SourceLink url={httpUrl(item.source_url)} />
              </div>
            ))
          )}
          <CommonList items={record.common_destinations ?? []} />
          {(record.notes ?? []).filter((note) => cleanText(note)).map((note) => (
            <p key={note} className="fine">
              {cleanText(note)}
            </p>
          ))}
          <SourceList sources={record.sources ?? []} />
        </>
      )}
    </section>
  );
}

function CommonList({ items }: { items: CommonDestination[] }) {
  const rows = items.filter((item) => cleanText(item.school ?? ""));
  if (rows.length === 0) return null;
  const shown = rows.slice(0, 12);
  return (
    <div className="extra-block">
      <strong>常去的学校</strong>
      <ul className="extra-list">
        {shown.map((item) => {
          const years = (item.years ?? []).map((year) => (year === "undated" ? "年份未标明" : year));
          const url = httpUrl(item.source_urls?.find((entry) => httpUrl(entry)) ?? null);
          return (
            <li key={`${item.school}-${years.join()}`}>
              <span>
                {cleanText(item.school ?? "")}
                {item.label ? ` · ${cleanText(item.label)}` : ""}
                {years.length > 0 ? <span className="en-sub">{years.join("、")}</span> : null}
              </span>
              <SourceLink url={url} />
            </li>
          );
        })}
      </ul>
      {rows.length > shown.length && <p className="fine">还有 {rows.length - shown.length} 所。</p>}
    </div>
  );
}

function SourceList({ sources }: { sources: { source_url?: string | null; note?: string | null }[] }) {
  const rows = sources
    .map((source) => ({ url: httpUrl(source.source_url), note: cleanText(source.note ?? "") }))
    .filter((source) => source.url);
  const unique = [...new Map(rows.map((source) => [source.url, source])).values()];
  if (unique.length === 0) return null;
  return (
    <div className="extra-block">
      <strong>核对来源</strong>
      <ul className="extra-list">
        {unique.map((source) => (
          <li key={source.url}>
            <a href={source.url ?? undefined} target="_blank" rel="noreferrer">
              {source.note || "查看来源"}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
