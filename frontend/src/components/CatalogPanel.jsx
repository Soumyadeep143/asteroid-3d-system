import React from "react";
import { classColor, classLabel, formatNumber } from "../constants";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "./States";

const SORT_OPTIONS = [
  { value: "a:asc", label: "a, ascending" },
  { value: "a:desc", label: "a, descending" },
  { value: "e:desc", label: "e, descending" },
  { value: "i:desc", label: "i, descending" },
  { value: "H:asc", label: "H (brightest first)" },
  { value: "id:asc", label: "record id" },
];

export default function CatalogPanel({
  result,
  status,
  error,
  retry,
  page,
  pageSize,
  onPage,
  sort,
  onSort,
  selectedId,
  onSelect,
  onResetFilters,
}) {
  const items = result && result.items ? result.items : [];
  const total = result ? result.total : 0;
  const start = total === 0 ? 0 : page * pageSize + 1;
  const end = page * pageSize + items.length;
  const hasNext = end < total;

  return (
    <div className="panel__body panel__body--flush">
      <div className="section section--sticky">
        <div className="section__head">
          <h2 className="section__title">Catalog</h2>
          <span className="section__meta">
            {total.toLocaleString()} match{total === 1 ? "" : "es"}
          </span>
        </div>
        <label className="field">
          <span className="field__label">Sort</span>
          <select
            className="select"
            value={`${sort.field}:${sort.order}`}
            onChange={(event) => {
              const [field, order] = event.target.value.split(":");
              onSort({ field, order });
            }}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {status === "error" ? <ErrorBlock error={error} onRetry={retry} /> : null}

      {status === "loading" && items.length === 0 ? <LoadingBlock label="Querying catalog" lines={5} /> : null}

      {status !== "error" && items.length === 0 && status !== "loading" ? (
        <EmptyBlock
          title="No objects match these filters"
          detail="Widen the element ranges or clear the class selection."
          action={
            <button type="button" className="btn" onClick={onResetFilters}>
              Clear filters
            </button>
          }
        />
      ) : null}

      <ul className={`records ${status === "loading" ? "records--stale" : ""}`}>
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className={`record ${selectedId === item.id ? "record--selected" : ""}`}
              onClick={() => onSelect(item.id)}
              aria-pressed={selectedId === item.id}
            >
              <span className="record__id">#{item.id}</span>
              <span className="record__class" title={item.orbit_class}>
                <span className="chip__dot" style={{ background: classColor(item.orbit_class) }} />
                {classLabel(item.orbit_class)}
              </span>
              <span className="record__elements">
                <span>a {formatNumber(item.a, 3)}</span>
                <span>e {formatNumber(item.e, 3)}</span>
                <span>i {formatNumber(item.i, 1)}°</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {total > 0 ? (
        <div className="pagination">
          <button type="button" className="btn" disabled={page === 0} onClick={() => onPage(page - 1)}>
            Previous
          </button>
          <span className="pagination__label">
            {start.toLocaleString()}–{end.toLocaleString()} of {total.toLocaleString()}
          </span>
          <button type="button" className="btn" disabled={!hasNext} onClick={() => onPage(page + 1)}>
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
