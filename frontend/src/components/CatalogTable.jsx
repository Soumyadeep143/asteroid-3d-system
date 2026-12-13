import React from "react";
import { SORT_OPTIONS, classColor, classLabel, formatNumber } from "../constants";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "./States";

const COLUMNS = [
  { key: "id", label: "Record", sortable: true },
  { key: "orbit_class", label: "Class", sortable: false },
  { key: "a", label: "a (AU)", sortable: true },
  { key: "e", label: "e", sortable: true },
  { key: "i", label: "i (deg)", sortable: true },
  { key: "perihelion_distance", label: "q (AU)", sortable: false },
  { key: "aphelion_distance", label: "Q (AU)", sortable: false },
  { key: "H", label: "H", sortable: true },
  { key: "flags", label: "Flags", sortable: false },
];

export default function CatalogTable({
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
  onInspect,
  onResetFilters,
  controls,
}) {
  const items = result && result.items ? result.items : [];
  const total = result ? result.total : 0;
  const start = total === 0 ? 0 : page * pageSize + 1;
  const end = page * pageSize + items.length;
  const hasNext = end < total;

  const sortBy = (key) => {
    if (sort.field === key) {
      onSort({ field: key, order: sort.order === "asc" ? "desc" : "asc" });
      return;
    }
    onSort({ field: key, order: key === "H" || key === "id" ? "asc" : "desc" });
  };

  return (
    <div className="catalog">
      <div className="catalog__bar">
        <div className="catalog__count">
          <strong>{total.toLocaleString()}</strong> record{total === 1 ? "" : "s"} match these filters
        </div>
        <label className="catalog__sort">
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
        {controls}
      </div>

      {status === "error" ? <ErrorBlock error={error} onRetry={retry} /> : null}
      {status === "loading" && items.length === 0 ? <LoadingBlock label="Querying catalogue" lines={6} /> : null}
      {status !== "error" && status !== "loading" && items.length === 0 ? (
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

      {items.length > 0 ? (
        <>
          <div className={`table-wrap ${status === "loading" ? "is-stale" : ""}`}>
            <table className="data-table catalog__table">
              <caption className="sr-only">
                Catalogue records {start} to {end} of {total}
              </caption>
              <thead>
                <tr>
                  {COLUMNS.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={
                        sort.field === column.key ? (sort.order === "asc" ? "ascending" : "descending") : undefined
                      }
                    >
                      {column.sortable ? (
                        <button type="button" className="th-sort" onClick={() => sortBy(column.key)}>
                          {column.label}
                          <span className={`th-sort__arrow ${sort.field === column.key ? "is-active" : ""}`} aria-hidden="true">
                            {sort.field === column.key && sort.order === "desc" ? "▾" : "▴"}
                          </span>
                        </button>
                      ) : (
                        column.label
                      )}
                    </th>
                  ))}
                  <th scope="col">
                    <span className="sr-only">Inspect</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const flags = [item.neo === 1 && "NEO", item.pha === 1 && "PHA", item.one_km_neo === 1 && ">1 km"].filter(
                    Boolean
                  );
                  return (
                    <tr
                      key={item.id}
                      className={selectedId === item.id ? "is-selected" : ""}
                      onClick={() => onSelect(item.id)}
                    >
                      <th scope="row">
                        <button type="button" className="row-id" onClick={() => onSelect(item.id)}>
                          #{item.id}
                        </button>
                      </th>
                      <td>
                        <span className="class-tag" style={{ "--tag": classColor(item.orbit_class) }}>
                          {classLabel(item.orbit_class)}
                        </span>
                      </td>
                      <td className="num">{formatNumber(item.a, 3)}</td>
                      <td className="num">{formatNumber(item.e, 3)}</td>
                      <td className="num">{formatNumber(item.i, 1)}</td>
                      <td className="num">{formatNumber(item.perihelion_distance, 3)}</td>
                      <td className="num">{formatNumber(item.aphelion_distance, 3)}</td>
                      <td className="num">{formatNumber(item.H, 1)}</td>
                      <td>
                        <span className="flags flags--inline">
                          {flags.length ? (
                            flags.map((flag) => (
                              <span key={flag} className="flag">
                                {flag}
                              </span>
                            ))
                          ) : (
                            <span className="flag flag--muted">—</span>
                          )}
                        </span>
                      </td>
                      <td>
                        <button type="button" className="btn btn--tiny" onClick={() => onInspect(item.id)}>
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className={`record-cards ${status === "loading" ? "is-stale" : ""}`}>
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`record-card ${selectedId === item.id ? "record-card--selected" : ""}`}
                  onClick={() => onSelect(item.id)}
                  aria-pressed={selectedId === item.id}
                >
                  <span className="record-card__top">
                    <span className="record-card__id">#{item.id}</span>
                    <span className="class-tag" style={{ "--tag": classColor(item.orbit_class) }}>
                      {classLabel(item.orbit_class)}
                    </span>
                  </span>
                  <span className="record-card__grid">
                    <span>
                      <em>a</em> {formatNumber(item.a, 3)} AU
                    </span>
                    <span>
                      <em>e</em> {formatNumber(item.e, 3)}
                    </span>
                    <span>
                      <em>i</em> {formatNumber(item.i, 1)}°
                    </span>
                    <span>
                      <em>H</em> {formatNumber(item.H, 1)}
                    </span>
                  </span>
                  {item.neo === 1 || item.pha === 1 ? (
                    <span className="flags flags--inline">
                      {item.neo === 1 ? <span className="flag">NEO</span> : null}
                      {item.pha === 1 ? <span className="flag flag--warn">PHA</span> : null}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>

          <nav className="pagination" aria-label="Catalogue pages">
            <button type="button" className="btn" disabled={page === 0} onClick={() => onPage(page - 1)}>
              Previous
            </button>
            <span className="pagination__label">
              {start.toLocaleString()}–{end.toLocaleString()} of {total.toLocaleString()}
            </span>
            <button type="button" className="btn" disabled={!hasNext} onClick={() => onPage(page + 1)}>
              Next
            </button>
          </nav>
        </>
      ) : null}
    </div>
  );
}
