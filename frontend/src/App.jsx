import React, { useCallback, useEffect, useMemo, useState } from "react";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/orrery.css";
import "./styles/pages.css";
import "./styles/classifier.css";
import "./styles/method.css";
import "./styles/responsive.css";
import { getAsteroid, getHealth, getModelCard, getSummary, listAsteroids } from "./api/client";
import Drawer from "./components/Drawer";
import StatusBar from "./components/StatusBar";
import TopNav from "./components/TopNav";
import { useAsync } from "./hooks/useAsync";
import { useDebouncedValue } from "./hooks/useDebouncedValue";
import { useDeferredMount } from "./hooks/useDeferredMount";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { useReducedMotion } from "./hooks/useReducedMotion";
import { AU_SCALE, DEFAULT_FILTERS, PAGE_SIZE, countActiveFilters } from "./constants";
import { downloadFile, toCsv, toJson } from "./lib/export";
import { buildHash, parseHash } from "./lib/urlState";
import { positionAtDays, toScenePosition } from "./scene/kepler";
import CatalogView from "./views/CatalogView";
import ClassifierView from "./views/ClassifierView";
import MethodView from "./views/MethodView";
import OrreryView from "./views/OrreryView";

const VIEWS = [
  { key: "orrery", label: "Orrery", title: "Orrery · Asteroid Orbit Lab" },
  { key: "catalog", label: "Catalogue", title: "Catalogue · Asteroid Orbit Lab" },
  { key: "classifier", label: "Classifier", title: "Classifier · Asteroid Orbit Lab" },
  { key: "method", label: "Method", title: "Method · Asteroid Orbit Lab" },
];

const EXPORT_CAP = 5000;

function initialHashState() {
  if (typeof window === "undefined") return null;
  return parseHash(window.location.hash);
}

export default function App() {
  const reducedMotion = useReducedMotion();
  const isMobile = useMediaQuery("(max-width: 1023px)");
  const isTablet = useMediaQuery("(max-width: 1279px)");
  const sceneReady = useDeferredMount(180);
  const mode = isMobile ? "mobile" : isTablet ? "tablet" : "desktop";

  const linked = useMemo(initialHashState, []);
  const [view, setView] = useState(linked ? linked.view : "orrery");
  const [menuOpen, setMenuOpen] = useState(false);

  const [filters, setFilters] = useState(linked ? linked.filters : DEFAULT_FILTERS);
  const [page, setPage] = useState(linked ? linked.page : 0);
  const [sort, setSort] = useState(linked ? linked.sort : { field: "a", order: "asc" });
  const [selectedId, setSelectedId] = useState(linked ? linked.id : null);
  const [compareSlots, setCompareSlots] = useState([null, null]);
  const [exporting, setExporting] = useState(null);
  const [exportNote, setExportNote] = useState("");
  const [shareNote, setShareNote] = useState("");
  const [seed, setSeed] = useState(null);
  const [focus, setFocus] = useState(null);
  const [fitToken, setFitToken] = useState(0);
  const [timeRate, setTimeRate] = useState(reducedMotion ? 0 : 30);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showPlanets, setShowPlanets] = useState(!isMobile);
  const [sceneStats, setSceneStats] = useState(null);
  const [mobileTab, setMobileTab] = useState("catalog");
  const [healthTick, setHealthTick] = useState(0);

  const debouncedQuery = useDebouncedValue(filters.q, 300);
  const classesKey = filters.classes.join("|");

  const summary = useAsync(getSummary, []);
  const modelCard = useAsync(getModelCard, []);
  const health = useAsync(getHealth, [healthTick]);

  useEffect(() => {
    const timer = setInterval(() => setHealthTick((tick) => tick + 1), 45000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setPage(0);
  }, [
    debouncedQuery,
    classesKey,
    filters.aMin,
    filters.aMax,
    filters.eMin,
    filters.eMax,
    filters.iMin,
    filters.iMax,
    filters.neo,
    filters.pha,
    filters.epoch,
    sort.field,
    sort.order,
  ]);

  const catalog = useAsync(
    () =>
      listAsteroids({
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
        q: debouncedQuery,
        classes: filters.classes,
        aMin: filters.aMin,
        aMax: filters.aMax,
        eMin: filters.eMin,
        eMax: filters.eMax,
        iMin: filters.iMin,
        iMax: filters.iMax,
        neo: filters.neo,
        pha: filters.pha,
        epoch: filters.epoch === null ? undefined : filters.epoch,
        sort: sort.field,
        order: sort.order,
      }),
    [
      page,
      debouncedQuery,
      classesKey,
      filters.aMin,
      filters.aMax,
      filters.eMin,
      filters.eMax,
      filters.iMin,
      filters.iMax,
      filters.neo,
      filters.pha,
      filters.epoch,
      sort.field,
      sort.order,
    ]
  );

  const selectedRecord = useAsync(
    () => (selectedId === null ? Promise.resolve(null) : getAsteroid(selectedId)),
    [selectedId]
  );

  useEffect(() => {
    if (selectedId === null && catalog.data && catalog.data.items.length > 0) {
      setSelectedId(catalog.data.items[0].id);
    }
  }, [catalog.data, selectedId]);

  const records = useMemo(() => (catalog.data && catalog.data.items ? catalog.data.items : []), [catalog.data]);
  const activeFilters = useMemo(
    () => countActiveFilters(filters, summary.data ? summary.data.ranges : null),
    [filters, summary.data]
  );

  const handleFocus = useCallback((record) => {
    const [x, y, z] = toScenePosition(positionAtDays(record, 0), AU_SCALE);
    setFocus({ position: [x, y, z], token: Date.now() });
  }, []);

  const handleUseForPrediction = useCallback((record) => {
    setSeed({ a: record.a, e: record.e, i: record.i, token: Date.now() });
    setView("classifier");
  }, []);

  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  const goToView = useCallback((next) => {
    setView(next);
    setMenuOpen(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const inspect = useCallback((id) => {
    setSelectedId(id);
    goToView("orrery");
  }, [goToView]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const next = buildHash({ view, filters, page, sort, id: selectedId });
    if (window.location.hash !== next) window.history.replaceState(null, "", next);
  }, [view, filters, page, sort, selectedId]);

  const filterArgs = useMemo(
    () => ({
      q: debouncedQuery,
      classes: filters.classes,
      aMin: filters.aMin,
      aMax: filters.aMax,
      eMin: filters.eMin,
      eMax: filters.eMax,
      iMin: filters.iMin,
      iMax: filters.iMax,
      neo: filters.neo,
      pha: filters.pha,
      epoch: filters.epoch === null ? undefined : filters.epoch,
      sort: sort.field,
      order: sort.order,
    }),
    [
      debouncedQuery,
      filters.classes,
      filters.aMin,
      filters.aMax,
      filters.eMin,
      filters.eMax,
      filters.iMin,
      filters.iMax,
      filters.neo,
      filters.pha,
      filters.epoch,
      sort.field,
      sort.order,
    ]
  );

  const runExport = useCallback(
    async (format) => {
      setExporting(format);
      setExportNote("");
      try {
        const rows = [];
        let offset = 0;
        let total = null;
        while (rows.length < EXPORT_CAP) {
          const batch = await listAsteroids({ ...filterArgs, limit: 200, offset });
          if (!batch || !batch.items || batch.items.length === 0) break;
          rows.push(...batch.items);
          total = typeof batch.total === "number" ? batch.total : total;
          offset += batch.items.length;
          if (total !== null && offset >= total) break;
        }
        const out = rows.slice(0, EXPORT_CAP);
        const stamp = new Date().toISOString().slice(0, 10);
        const base = `asteroid-catalogue-${stamp}-${out.length}rows`;
        if (format === "csv") downloadFile(`${base}.csv`, toCsv(out), "text/csv;charset=utf-8");
        else downloadFile(`${base}.json`, toJson(out), "application/json");
        const capped = total !== null && total > out.length;
        setExportNote(
          capped
            ? `Exported ${out.length.toLocaleString()} of ${total.toLocaleString()} matching rows (cap ${EXPORT_CAP.toLocaleString()}). Narrow the filters to export the rest.`
            : `Exported ${out.length.toLocaleString()} matching rows as ${format.toUpperCase()}.`
        );
      } catch (error) {
        setExportNote(`Export failed: ${error.message}. The API may be unreachable.`);
      } finally {
        setExporting(null);
      }
    },
    [filterArgs]
  );

  const shareLink = useCallback(async () => {
    const url = `${window.location.origin}${window.location.pathname}${buildHash({ view, filters, page, sort, id: selectedId })}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareNote("Link copied. It reopens this view, filters, page and selection.");
    } catch (error) {
      setShareNote(url);
    }
  }, [view, filters, page, sort, selectedId]);

  useEffect(() => {
    const entry = VIEWS.find((item) => item.key === view);
    if (entry) document.title = entry.title;
  }, [view]);

  const apiOffline = health.status === "error";

  const scene = {
    ready: sceneReady,
    timeRate,
    setTimeRate,
    autoRotate,
    setAutoRotate,
    showPlanets,
    setShowPlanets,
    fitToken,
    fit: () => setFitToken((token) => token + 1),
    focus,
    onFocus: handleFocus,
    mobileTab,
    setMobileTab,
  };

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <TopNav
        view={view}
        onView={goToView}
        health={health}
        menuOpen={menuOpen}
        onMenu={() => setMenuOpen((open) => !open)}
      />

      {apiOffline ? (
        <div className="banner banner--danger" role="alert">
          <span>
            The prediction API is unreachable. The interface stays up, but catalogue and classifier requests will fail.
          </span>
          <button type="button" className="btn btn--compact" onClick={health.retry}>
            Retry
          </button>
        </div>
      ) : null}

      <main id="main" className="main">
        {view === "orrery" ? (
          <OrreryView
            mode={mode}
            filters={filters}
            onFilters={setFilters}
            onResetFilters={resetFilters}
            activeFilters={activeFilters}
            summary={summary}
            modelCard={modelCard}
            records={records}
            catalog={catalog}
            page={page}
            onPage={setPage}
            sort={sort}
            onSort={setSort}
            selectedId={selectedId}
            onSelect={setSelectedId}
            selectedRecord={selectedRecord.data}
            seed={seed}
            onUseForPrediction={handleUseForPrediction}
            onOpenClassifier={() => goToView("classifier")}
            health={health}
            scene={scene}
            reducedMotion={reducedMotion}
            sceneStats={sceneStats}
            onSceneStats={setSceneStats}
          />
        ) : null}

        {view === "catalog" ? (
          <CatalogView
            mode={mode}
            filters={filters}
            onFilters={setFilters}
            onResetFilters={resetFilters}
            activeFilters={activeFilters}
            summary={summary}
            catalog={catalog}
            page={page}
            onPage={setPage}
            sort={sort}
            onSort={setSort}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onInspect={inspect}
            onExport={runExport}
            exporting={exporting}
            exportNote={exportNote}
            onShare={shareLink}
            shareNote={shareNote}
            compareSlots={compareSlots}
            onCompareSlots={setCompareSlots}
          />
        ) : null}

        {view === "classifier" ? (
          <ClassifierView
            mode={mode}
            seed={seed}
            modelCard={modelCard}
            selectedRecord={selectedRecord.data}
            onSelectSeed={handleUseForPrediction}
            onInspect={() => goToView("catalog")}
          />
        ) : null}

        {view === "method" ? <MethodView health={health} summary={summary} modelCard={modelCard} /> : null}
      </main>

      <StatusBar summary={summary} health={health} sceneStats={sceneStats} />

      <Drawer open={menuOpen} title="Sections" onClose={() => setMenuOpen(false)} id="mobile-menu">
        <nav className="menu" aria-label="Sections">
          {VIEWS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`menu__item ${view === item.key ? "is-active" : ""}`}
              onClick={() => goToView(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <p className="hint">
          Orrery: the 3D view. Catalogue: the filtered table. Classifier: predict a class from a, e and i. Method:
          data, model and limits.
        </p>
      </Drawer>
    </div>
  );
}
