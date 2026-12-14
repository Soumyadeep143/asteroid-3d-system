import React, { Suspense, useState } from "react";
import CatalogTable from "../components/CatalogTable";
import DetailPanel from "../components/DetailPanel";
import Drawer from "../components/Drawer";
import FilterPanel from "../components/FilterPanel";
import MissionHud from "../components/MissionHud";
import PredictionPanel from "../components/PredictionPanel";
import { LoadingBlock } from "../components/States";
import { formatJulianDate } from "../lib/provenance";
import { PAGE_SIZE, classColor, classLabel } from "../constants";

const Scene3D = React.lazy(() => import("../components/Scene3D"));

const TIME_RATES = [
  { label: "Paused", value: 0, short: "❙❙", name: "Pause the simulation" },
  { label: "30 d/s", value: 30, short: "30d", name: "Advance 30 days per second" },
  { label: "1 yr/s", value: 365, short: "1y", name: "Advance one year per second" },
];

export default function OrreryView({
  mode,
  filters,
  onFilters,
  onResetFilters,
  activeFilters,
  summary,
  modelCard,
  records,
  catalog,
  page,
  onPage,
  sort,
  onSort,
  selectedId,
  onSelect,
  selectedRecord,
  seed,
  onUseForPrediction,
  onOpenClassifier,
  health,
  scene,
  reducedMotion,
  sceneStats,
  onSceneStats,
}) {
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [painted, setPainted] = useState(false);
  const mobile = mode === "mobile";
  const tablet = mode === "tablet";

  const epochNote =
    summary.data && summary.data.epoch && summary.data.epoch.mixed
      ? filters.epoch === null || filters.epoch === undefined
        ? `Epochs are mixed: each orbit is the osculating ellipse at its own epoch, ${formatJulianDate(
            summary.data.epoch.min_jd
          )} to ${formatJulianDate(
            summary.data.epoch.max_jd
          )}. Positions are illustrative, not a simultaneous snapshot.`
        : `All orbits share epoch ${formatJulianDate(filters.epoch)} (JD ${filters.epoch}), so this scene is a coherent snapshot.`
      : null;

  const inspector = (
    <>
      <DetailPanel record={selectedRecord} onFocus={scene.onFocus} onUseForPrediction={onUseForPrediction} />
      <PredictionPanel seed={seed} modelCard={modelCard} onOpenClassifier={onOpenClassifier} />
    </>
  );

  return (
    <div className={`orrery orrery--${mode}`}>
      {!mobile ? (
        <aside className="rail rail--left" aria-label="Filters">
          <div className="rail__scroll">
            <FilterPanel
              filters={filters}
              onChange={onFilters}
              onReset={onResetFilters}
              summary={summary}
              activeCount={activeFilters}
            />
          </div>
        </aside>
      ) : null}

      <section className="stage" aria-label="3D orbital view">
        <div className="stage__scene">
          {scene.ready ? (
            <Suspense fallback={<LoadingBlock label="Loading the renderer" lines={2} />}>
              <Scene3D
                onReady={() => setPainted(true)}
                records={records}
                selectedId={selectedId}
                onSelect={onSelect}
                timeRate={reducedMotion ? 0 : scene.timeRate}
                reducedMotion={reducedMotion}
                focus={scene.focus}
                autoRotate={scene.autoRotate}
                showPlanets={scene.showPlanets}
                fitToken={scene.fitToken}
                onStats={onSceneStats}
              />
            </Suspense>
          ) : (
            <LoadingBlock label="Preparing the renderer" lines={2} />
          )}
          <span className="stage__vignette" aria-hidden="true" />
          {!painted ? <span className="stage__poster" aria-hidden="true" /> : null}
        </div>

        <MissionHud
          epochNote={epochNote}
          summary={summary}
          modelCard={modelCard}
          sceneStats={sceneStats}
          reducedMotion={reducedMotion}
          compact={mobile}
        />

        <div className="stage__controls">
          <div className="segmented" role="group" aria-label="Simulation speed">
            {TIME_RATES.map((rate) => (
              <button
                key={rate.label}
                type="button"
                className={`segmented__item ${scene.timeRate === rate.value ? "is-active" : ""}`}
                onClick={() => scene.setTimeRate(rate.value)}
                disabled={reducedMotion}
                aria-pressed={scene.timeRate === rate.value}
                aria-label={rate.name}
                title={reducedMotion ? "Disabled because reduced motion is requested" : rate.label}
              >
                <span className="segmented__full">{rate.label}</span>
                <span className="segmented__short" aria-hidden="true">
                  {rate.short}
                </span>
              </button>
            ))}
          </div>
          <div className="segmented" role="group" aria-label="Scene options">
            <button type="button" className="segmented__item" onClick={scene.fit} title="Fit the camera to the visible orbits">
              Fit
            </button>
            <button
              type="button"
              className={`segmented__item ${scene.autoRotate ? "is-active" : ""}`}
              onClick={() => scene.setAutoRotate((value) => !value)}
              disabled={reducedMotion}
              aria-pressed={scene.autoRotate}
            >
              Rotate
            </button>
            <button
              type="button"
              className={`segmented__item ${scene.showPlanets ? "is-active" : ""}`}
              onClick={() => scene.setShowPlanets((value) => !value)}
              aria-pressed={scene.showPlanets}
            >
              Planets
            </button>
          </div>
          {tablet ? (
            <button type="button" className="btn btn--primary btn--compact" onClick={() => setInspectorOpen(true)}>
              Inspector
            </button>
          ) : null}
        </div>

        <div className="stage__legend" aria-label="Orbit classes in view">
          {summary.data
            ? summary.data.classes.map((item) => {
                const active = filters.classes.includes(item.orbit_class);
                return (
                  <button
                    key={item.orbit_class}
                    type="button"
                    className={`legend__item ${active ? "is-active" : ""}`}
                    aria-pressed={active}
                    onClick={() =>
                      onFilters({
                        ...filters,
                        classes: active
                          ? filters.classes.filter((name) => name !== item.orbit_class)
                          : [...filters.classes, item.orbit_class],
                      })
                    }
                    title={`${item.orbit_class} · ${item.count.toLocaleString()} records`}
                  >
                    <span className="legend__dot" style={{ background: classColor(item.orbit_class) }} />
                    <span className="legend__label">{classLabel(item.orbit_class)}</span>
                    <span className="legend__count">{item.count.toLocaleString()}</span>
                  </button>
                );
              })
            : null}
        </div>

        <p className="stage__hint">
          Drag to orbit · scroll to zoom · click a marker to inspect · each orbit line is the two-body solution for that
          record&apos;s elements
        </p>
        {reducedMotion ? (
          <p className="stage__note">Reduced motion is on: animation, auto-rotation and camera easing are disabled.</p>
        ) : null}
      </section>

      {!mobile && !tablet ? (
        <aside className="rail rail--right" aria-label="Inspector">
          <div className="rail__scroll">{inspector}</div>
        </aside>
      ) : null}

      {mobile ? (
        <section className="sheet" aria-label="Data panels">
          <nav className="tabs" role="tablist" aria-label="Panels">
            {[
              ["filters", "Filters"],
              ["catalog", "Catalogue"],
              ["inspect", "Inspect"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`tab-${key}`}
                aria-selected={scene.mobileTab === key}
                aria-controls={`panel-${key}`}
                className={`tabs__item ${scene.mobileTab === key ? "is-active" : ""}`}
                onClick={() => scene.setMobileTab(key)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div
            className="sheet__body"
            role="tabpanel"
            id={`panel-${scene.mobileTab}`}
            aria-labelledby={`tab-${scene.mobileTab}`}
          >
            {scene.mobileTab === "filters" ? (
              <FilterPanel
                filters={filters}
                onChange={onFilters}
                onReset={onResetFilters}
                summary={summary}
                activeCount={activeFilters}
              />
            ) : null}
            {scene.mobileTab === "catalog" ? (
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
                onInspect={(id) => {
                  onSelect(id);
                  scene.setMobileTab("inspect");
                }}
                onResetFilters={onResetFilters}
              />
            ) : null}
            {scene.mobileTab === "inspect" ? inspector : null}
          </div>
        </section>
      ) : null}

      {tablet ? (
        <Drawer open={inspectorOpen} title="Inspector" onClose={() => setInspectorOpen(false)} id="inspector">
          {inspector}
        </Drawer>
      ) : null}
    </div>
  );
}
