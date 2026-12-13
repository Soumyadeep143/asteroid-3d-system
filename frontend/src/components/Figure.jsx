import React, { useState } from "react";

// Image with a fixed aspect box so nothing shifts while it loads, plus the
// credit line that keeps the source attached to the picture.
export default function Figure({ image, ratio = "16 / 9", className = "", sizes, eager = false }) {
  const [loaded, setLoaded] = useState(false);
  if (!image) return null;
  return (
    <figure className={`figure ${className}`}>
      <div className={`figure__frame ${loaded ? "figure__frame--loaded" : ""}`} style={{ aspectRatio: ratio }}>
        <img
          src={image.src}
          alt={image.alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          sizes={sizes}
          onLoad={() => setLoaded(true)}
          width="1200"
          height="800"
        />
      </div>
      {image.caption || image.credit ? (
        <figcaption className="figure__cap">
          {image.caption ? <span className="figure__text">{image.caption}</span> : null}
          {image.credit ? <span className="figure__credit">{image.credit}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
