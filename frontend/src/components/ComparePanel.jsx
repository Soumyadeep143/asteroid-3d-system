import React, { useEffect, useRef, useState } from "react";
import { getAsteroid } from "../api/client";
import { compareRecords, formatCompareValue, formatDelta } from "../lib/compare";
import { deleteCollection, loadCollections, saveCollection } from "../lib/collections";

// Compare two records and keep collections of them. A comparison across two
// element epochs is refused, not warned about: those elements are two different
// solutions, so a difference between them would not be a difference between the
// objects. Collections live in this browser only.

export default function ComparePanel({ slots, onSlots }) {
  const [records, setRecords] = useState([null, null]);
  const [error, setError] = useState(null);
  const [collections, setCollections] = useState([]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    setCollections(loadCollections());
  }, []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    Promise.all(
      slots.map((id) =>
        id === null || id === undefined ? Promise.resolve(null) : getAsteroid(id).catch((err) => ({ error: err }))
      )
    ).then((loaded) => {
      if (cancelled) return;
      const failure = loaded.find((item) => item && item.error);
      if (failure) setError(failure.error.message);
      setRecords(loaded.map((item) => (item && item.error ? null : item)));
    });
    return () => {
      cancelled = true;
    };
  }, [slots]);

  const [left, right] = records;
  const verdict = left && right ? compareRecords(left, right) : null;
  const showTable = Boolean(verdict && verdict.ok);

  // A horizontally scrolling table that gives no sign it scrolls reads as a
  // clipped table. Below the width where all four columns fit, say so.
  const wrapRef = useRef(null);
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const node = wrapRef.current;
    if (!node) {
      setScrollable(false);
      return undefined;
    }
    const measure = () => setScrollable(node.scrollWidth > node.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [showTable, left, right]);

  const setSlot = (index, value) => {
    const next = [...slots];
    next[index] = value === "" ? null : Number(value);
    onSlots(next);
  };

  const save = () => {
    const result = saveCollection(name, slots.filter((id) => Number.isInteger(id)));
    if (result.ok) {
      setCollections(result.collections);
      setName("");
      setNote(`Saved "${result.collections[0].name}". It lives in this browser only.`);
    } else {
      setNote("Give the collection a name and pick at least one record.");
    }
  };

  return (
    <div className="compare">
      <p className="hint">
        Pick two records by row index. They are compared element by element, and the comparison is refused when the two
        records carry elements at different epochs.
      </p>

      <div className="compare__slots">
        {[0, 1].map((index) => (
          <label key={index} className="compare__slot">
            <span className="compare__slotLabel">Record {index === 0 ? "A" : "B"}</span>
            <input
              className="input"
              type="number"
              min="0"
              inputMode="numeric"
              value={slots[index] === null || slots[index] === undefined ? "" : slots[index]}
              onChange={(event) => setSlot(index, event.target.value)}
              placeholder="row index"
            />
          </label>
        ))}
      </div>

      {error ? <p className="hint">Could not load a record: {error}</p> : null}

      {verdict && !verdict.ok ? (
        <div className="banner banner--danger" role="alert">
          <span>{verdict.message}</span>
        </div>
      ) : null}

      {verdict && verdict.ok ? (
        <p className="hint">
          a semi-major axis · e eccentricity · i inclination · q perihelion distance · Q aphelion distance · H absolute
          magnitude. Both records carry elements at epoch {verdict.epoch}.
        </p>
      ) : null}

      {verdict && verdict.ok ? (
        <div className="table-wrap" ref={wrapRef}>
          <table className="data-table data-table--compact">
            <caption className="sr-only">
              Comparison of record {left.id} and record {right.id}, both at epoch {verdict.epoch}
            </caption>
            <thead>
              <tr>
                <th scope="col">Element</th>
                <th scope="col">#{left.id}</th>
                <th scope="col">#{right.id}</th>
                <th scope="col">Δ</th>
              </tr>
            </thead>
            <tbody>
              {verdict.rows.map((row) => (
                <tr key={row.field}>
                  <th scope="row">{row.label}</th>
                  <td className="num">{formatCompareValue(row, "a")}</td>
                  <td className="num">{formatCompareValue(row, "b")}</td>
                  <td className="num compare__delta">{formatDelta(row.delta)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {showTable && scrollable ? (
        <p className="hint compare__scrollHint">
          The table scrolls sideways; the Δ column sits at its right edge.
        </p>
      ) : null}

      <section className="compare__collections">
        <h3 className="subhead">Saved collections</h3>
        <div className="compare__saveRow">
          <input
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Name this pair"
            aria-label="Collection name"
          />
          <button type="button" className="btn btn--compact" onClick={save}>
            Save
          </button>
        </div>
        {note ? <p className="hint">{note}</p> : null}
        {collections.length ? (
          <ul className="compare__list">
            {collections.map((item) => (
              <li key={item.name}>
                <span>
                  <strong>{item.name}</strong> · {item.ids.length} record{item.ids.length === 1 ? "" : "s"} ·{" "}
                  {item.ids.join(", ")}
                </span>
                <span className="compare__actions">
                  <button
                    type="button"
                    className="btn btn--compact"
                    onClick={() => {
                      onSlots([item.ids[0] === undefined ? null : item.ids[0], item.ids[1] === undefined ? null : item.ids[1]]);
                      setNote(`Loaded "${item.name}".`);
                    }}
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    className="btn btn--compact"
                    onClick={() => {
                      setCollections(deleteCollection(item.name));
                      setNote(`Deleted "${item.name}".`);
                    }}
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">Nothing saved yet. Collections stay in this browser and are never sent anywhere.</p>
        )}
      </section>
    </div>
  );
}
