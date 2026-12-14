import React, { useState } from "react";
import CatalogTable from "../components/CatalogTable";
import ComparePanel from "../components/ComparePanel";
import DesignationSearch from "../components/DesignationSearch";
import Drawer from "../components/Drawer";
import FilterPanel from "../components/FilterPanel";
import { PAGE_SIZE } from "../constants";

export default function CatalogView({
  mode,
  filters,
  onFilters,
  onResetFilters,
  activeFilters,
  summary,
  catalog,
  page,
  onPage,
  sort,
  onSort,
  selectedId,
  onSelect,
  onInspect,
  onExport,
  exporting,
  exportNote,
  onShare,
  shareNote,
  compareSlots,
  onCompareSlots,
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const mobile = mode === "mobile";

  const filterPanel = (
    <FilterPanel
      filters={filters}
      onChange={onFilters}
      onReset={onResetFilters}
      summary={summary}
      activeCount={activeFilters}
    />
  );

  return (
    <div className={`page page--catalog page--${mode}`}>
      <header className="page__head">
        <div>
          <span className="page__eyebrow">Catalogue</span>
          <h1 className="page__title">Every record in the export, filterable on its elements</h1>
          <p className="page__lede">
            79,089 rows of orbital elements. No names or designations exist in the source file, so records are addressed
            by row index and filtered on a, e, i and their flags.
          </p>
        </div>
      </header>

      <div className="catalog-layout">
        {!mobile ? (
          <aside className="rail rail--left rail--page" aria-label="Filters">
            <div className="rail__scroll">{filterPanel}</div>
          </aside>
        ) : null}

        <div className="catalog-layout__main">
          <div className="catalog-bar">
            <button
              type="button"
              className="btn btn--compact"
              onClick={() => onExport("csv")}
              disabled={exporting === "csv"}
            >
              {exporting === "csv" ? "Exporting CSV..." : "Export CSV"}
            </button>
            <button
              type="button"
              className="btn btn--compact"
              onClick={() => onExport("json")}
              disabled={exporting === "json"}
            >
              {exporting === "json" ? "Exporting JSON..." : "Export JSON"}
            </button>
            <button type="button" className="btn btn--compact" onClick={onShare}>
              Copy link
            </button>
            <button type="button" className="btn btn--compact" onClick={() => setCompareOpen(true)}>
              Compare
            </button>
            <span className="catalog-bar__note" role="status">
              {exportNote || shareNote}
            </span>
          </div>
          <DesignationSearch />
          <CatalogTable
            result={catalog.data}
            status={catalog.status}
            error={catalog.error}
            retry={catalog.retry}
            page={page}
            pageSize={PAGE_SIZE}
            onPage={onPage}
            sort={sort}
            onSort={onSort}
            selectedId={selectedId}
            onSelect={onSelect}
            onInspect={onInspect}
            onResetFilters={onResetFilters}
            controls={
              mobile ? (
                <button type="button" className="btn btn--compact" onClick={() => setFiltersOpen(true)}>
                  Filters{activeFilters > 0 ? ` (${activeFilters})` : ""}
                </button>
              ) : null
            }
          />
        </div>
      </div>

      <Drawer
        open={compareOpen}
        title="Compare and collections"
        onClose={() => setCompareOpen(false)}
        side="right"
        id="compare"
      >
        <ComparePanel slots={compareSlots} onSlots={onCompareSlots} />
      </Drawer>

      {mobile ? (
        <Drawer open={filtersOpen} title="Filters" onClose={() => setFiltersOpen(false)} side="right" id="filters">
          {filterPanel}
        </Drawer>
      ) : null}
    </div>
  );
}
