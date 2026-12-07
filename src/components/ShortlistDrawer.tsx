import type { School } from "../types";
import { ratingKey } from "../types";
import { PHASE_LABEL, RATING_LABEL, SECTOR_LABEL, TYPE_LABEL } from "../labels";
import { COMPARE_LIMIT } from "../lib/shortlist";

interface Props {
  schools: School[];
  compare: number[];
  onClose: () => void;
  onOpen: (urn: number) => void;
  onRemove: (urn: number) => void;
  onToggleCompare: (urn: number) => void;
  onCompare: () => void;
  onClear: () => void;
}

export function ShortlistDrawer({
  schools,
  compare,
  onClose,
  onOpen,
  onRemove,
  onToggleCompare,
  onCompare,
  onClear,
}: Props) {
  return (
    <div className="overlay" role="presentation" onMouseDown={onClose}>
      <section
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortlist-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="drawer-head">
          <h2 id="shortlist-title">短名单</h2>
          <button type="button" className="text-button" onClick={onClose}>
            关闭
          </button>
        </header>
        <p className="fine">存在这台浏览器里。换一台设备、或清除网站数据，短名单会消失。</p>
        {schools.length === 0 ? (
          <p className="empty-copy">还没有学校。在列表或详情里点星标，就会留在这里。</p>
        ) : (
          <ul className="short-list">
            {schools.map((school) => {
              const picked = compare.includes(school.u);
              const blocked = !picked && compare.length >= COMPARE_LIMIT;
              return (
                <li key={school.u}>
                  <label className="compare-tick">
                    <input
                      type="checkbox"
                      checked={picked}
                      disabled={blocked}
                      onChange={() => onToggleCompare(school.u)}
                    />
                    <span className="sr-only">纳入对比 {school.n}</span>
                  </label>
                  <button type="button" className="short-main" onClick={() => onOpen(school.u)}>
                    <strong>{school.n}</strong>
                    <span>
                      {SECTOR_LABEL[school.sec]} · {PHASE_LABEL[school.ph]} · {TYPE_LABEL[school.ty]} · {RATING_LABEL[ratingKey(school)]}
                    </span>
                  </button>
                  <button type="button" className="text-button" onClick={() => onRemove(school.u)}>
                    移出
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <footer className="drawer-foot">
          <button type="button" className="text-button muted" onClick={onClear} disabled={schools.length === 0}>
            清空
          </button>
          <button type="button" className="solid" onClick={onCompare} disabled={compare.length < 2}>
            对比 {compare.length} 所
          </button>
        </footer>
      </section>
    </div>
  );
}
