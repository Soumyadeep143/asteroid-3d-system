import React, { useState } from "react";
import { searchDesignation } from "../api/client";

// Designation and name search runs against JPL's Small-Body Database, because
// the bundled dataset has no name column. Results are labelled as JPL data so
// nobody mistakes them for rows of this dataset.
export default function DesignationSearch() {
  const [term, setTerm] = useState("");
  const [state, setState] = useState({ status: "idle" });

  const submit = async (event) => {
    event.preventDefault();
    const query = term.trim();
    if (query.length < 2) {
      setState({ status: "idle" });
      return;
    }
    setState({ status: "loading" });
    try {
      const data = await searchDesignation(query);
      setState({ status: "done", data });
    } catch (error) {
      setState({ status: "error", message: error.message });
    }
  };

  const data = state.data;
  const object = data && data.object;

  return (
    <div className="designation-search">
      <form className="designation-search__form" onSubmit={submit} role="search">
        <label className="sr-only" htmlFor="designation-term">
          Search JPL SBDB by designation or name
        </label>
        <input
          id="designation-term"
          className="input"
          type="search"
          value={term}
          placeholder="JPL designation or name, e.g. 433 or Eros"
          onChange={(event) => setTerm(event.target.value)}
        />
        <button type="submit" className="btn btn--compact" disabled={state.status === "loading"}>
          {state.status === "loading" ? "Searching..." : "Search JPL"}
        </button>
      </form>

      <div className="designation-search__result" role="status">
        {state.status === "error" ? (
          <p className="hint">JPL SBDB could not be reached ({state.message}). Nothing is guessed in its place.</p>
        ) : null}

        {data && data.status === "not_found" ? (
          <p className="hint">JPL SBDB has no object for &quot;{term.trim()}&quot;. {data.reason}.</p>
        ) : null}

        {data && data.status === "found" ? (
          <div className="designation-search__card">
            <p className="detail__designation">
              <strong>{object.full_name}</strong>
              {object.orbit_class_code ? <span className="flag">{object.orbit_class_code}</span> : null}
              {object.neo ? <span className="flag">NEO</span> : null}
              {object.pha ? <span className="flag">PHA</span> : null}
            </p>
            <p className="hint">
              a {object.sbdb_elements.a} au · e {object.sbdb_elements.e} · i {object.sbdb_elements.i}° · q{" "}
              {object.sbdb_elements.q} au · SBDB epoch {object.sbdb_elements.epoch}
              {object.last_obs ? ` · last observation ${object.last_obs}` : ""}
            </p>
            <p className="hint hint--faint">
              JPL SBDB object, not a row in this dataset. {data.cached ? "Served from the API cache." : "Fetched just now."}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
