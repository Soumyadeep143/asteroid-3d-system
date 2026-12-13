import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import "./App.css";
import { getAsteroid, getHealth, getModelCard, getSummary, listAsteroids } from "./api/client";
import Header from "./components/Header";
import FilterPanel from "./components/FilterPanel";
import CatalogPanel from "./components/CatalogPanel";
import DetailPanel from "./components/DetailPanel";
import PredictionPanel from "./components/PredictionPanel";
import StatusBar from "./components/StatusBar";
import { LoadingBlock } from "./components/States";
import { useAsync } from "./hooks/useAsync";
import { useDebouncedValue } from "./hooks/useDebouncedValue";
import { useDeferredMount } from "./hooks/useDeferredMount";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { useReducedMotion } from "./hooks/useReducedMotion";
import { AU_SCALE, DEFAULT_FILTERS, PAGE_SIZE, countActiveFilters } from "./constants";
import { positionAtDays, toScenePosition } from "./scene/kepler";

const Scene3D = React.lazy(() => import("./components/Scene3D"));

const TIME_RATES = [
  { label: "Paused", value: 0 },
  { label: "30 d/s", value: 30 },
  { label: "1 yr/s", value: 365 },
];

export default function App() {
  const reducedMotion = useReducedMotion();
  const isMobile = useMediaQuery("(max-width: 1080px)");
  const sceneReady = useDeferredMount(220);

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState({ field: "a", order: "asc" });
  const [selectedId, setSelectedId] = useState(null);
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
  const activeFilters = useMemo(() => countActiveFilters(filters, summary.data ? summary.data.ranges : null), [
    filters,
    summary.data,
  ]);

  const handleFocus = useCallback((record) => {
    const [x, y, z] = toScenePosition(positionAtDays(record, 0), AU_SCALE);
    setFocus({ position: [x, y, z], token: Date.now() });
  }, []);

  const handleUseForPrediction = useCallback(
    (record) => {
      setSeed({ a: record.a, e: record.e, i: record.i, token: Date.now() });
      if (isMobile) setMobileTab("analysis");
    },
    [isMobile]
  );

  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);
  const apiOffline = health.status === "error";

  return (
    <div className={`app ${isMobile ? "app--mobile" : ""}`}>
      <Header health={health} summary={summary} />

      {apiOffline ? (
        <div className="banner banner--danger" role="alert">
          <span>
            The prediction API is unreachable. The interface stays up, but catalog and classifier requests will fail.
          </span>
          <button type="button" className="btn" onClick={health.retry}>
            Retry
          </button>
        </div>
      ) : null}

      <main className="app-body">
        {!isMobile ? (
          <aside className="panel panel--left" aria-label="Filters">
            <FilterPanel
              filters={filters}
              onChange={setFilters}
              onReset={resetFilters}
              summary={summary}
              activeCount={activeFilters}
            />
          </aside>
        ) : null}

        <div className="center">
          <section className="viewport" aria-label="3D orbital view">
            {sceneReady ? (
              <Suspense fallback={<LoadingBlock label="Loading 3D renderer" lines={2} />}>
                <Scene3D
                  records={records}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  timeRate={reducedMotion ? 0 : timeRate}
                  reducedMotion={reducedMotion}
                  focus={focus}
                  autoRotate={autoRotate}
                  showPlanets={showPlanets}
                  fitToken={fitToken}
                  onStats={setSceneStats}
                />
              </Suspense>
            ) : (
              <LoadingBlock label="Preparing renderer" lines={2} />
            )}

            <div className="viewport__overlay viewport__overlay--top">
              <div className="segmented" role="group" aria-label="Simulation time">
                {TIME_RATES.map((rate) => (
                  <button
                    key={rate.label}
                    type="button"
                    className={`segmented__item ${timeRate === rate.value ? "segmented__item--active" : ""}`}
                    onClick={() => setTimeRate(rate.value)}
                    disabled={reducedMotion}
                    aria-pressed={timeRate === rate.value}
                    title={reducedMotion ? "Disabled because reduced motion is requested" : undefined}
                  >
                    {rate.label}
                  </button>
                ))}
              </div>
              <div className="segmented" role="group" aria-label="Scene options">
                <button
                  type="button"
                  className="segmented__item"
                  onClick={() => setFitToken((token) => token + 1)}
                  title="Fit the camera to the visible orbits"
                >
                  Fit
                </button>
                <button
                  type="button"
                  className={`segmented__item ${autoRotate ? "segmented__item--active" : ""}`}
                  onClick={() => setAutoRotate((value) => !value)}
                  disabled={reducedMotion}
                  aria-pressed={autoRotate}
                >
                  Rotate
                </button>
                <button
                  type="button"
                  className={`segmented__item ${showPlanets ? "segmented__item--active" : ""}`}
                  onClick={() => setShowPlanets((value) => !value)}
                  aria-pressed={showPlanets}
                >
                  Planets
                </button>
              </div>
            </div>

            <p className="viewport__hint">
              drag to orbit · scroll to zoom · click a marker to inspect · orbit lines are the two-body solution for
              each record's elements
            </p>
            {reducedMotion ? (
              <p className="viewport__note">
                Reduced motion is on: animation, auto-rotation and camera easing are disabled.
              </p>
            ) : null}
          </section>

          {!isMobile ? (
            <aside className="panel panel--catalog" aria-label="Catalog">
              <CatalogPanel
                result={catalog.data}
                status={catalog.status}
                error={catalog.error}
                retry={catalog.retry}
                page={page}
                pageSize={PAGE_SIZE}
                onPage={setPage}
                sort={sort}
                onSort={setSort}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onResetFilters={resetFilters}
              />
            </aside>
          ) : null}
        </div>

        {!isMobile ? (
          <aside className="panel panel--right" aria-label="Inspector">
            <div className="panel__scroll">
              <DetailPanel
                record={selectedRecord.data}
                onFocus={handleFocus}
                onUseForPrediction={handleUseForPrediction}
              />
              <PredictionPanel seed={seed} modelCard={modelCard} />
            </div>
          </aside>
        ) : null}

        {isMobile ? (
          <section className="sheet" aria-label="Data panels">
            <nav className="mobile-tabs" role="tablist">
              {[
                ["filters", "Filters"],
                ["catalog", "Catalog"],
                ["analysis", "Inspect"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={mobileTab === key}
                  className={`mobile-tabs__item ${mobileTab === key ? "mobile-tabs__item--active" : ""}`}
                  onClick={() => setMobileTab(key)}
                >
                  {label}
                </button>
              ))}
            </nav>
            <div className="sheet__body">
              {mobileTab === "filters" ? (
                <FilterPanel
                  filters={filters}
                  onChange={setFilters}
                  onReset={resetFilters}
                  summary={summary}
                  activeCount={activeFilters}
                />
              ) : null}
              {mobileTab === "catalog" ? (
                <CatalogPanel
                  result={catalog.data}
                  status={catalog.status}
                  error={catalog.error}
                  retry={catalog.retry}
                  page={page}
                  pageSize={PAGE_SIZE}
                  onPage={setPage}
                  sort={sort}
                  onSort={setSort}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onResetFilters={resetFilters}
                />
              ) : null}
              {mobileTab === "analysis" ? (
                <>
                  <DetailPanel
                    record={selectedRecord.data}
                    onFocus={handleFocus}
                    onUseForPrediction={handleUseForPrediction}
                  />
                  <PredictionPanel seed={seed} modelCard={modelCard} />
                </>
              ) : null}
            </div>
          </section>
        ) : null}
      </main>

      <StatusBar summary={summary} health={health} sceneStats={sceneStats} />
    </div>
  );
}
