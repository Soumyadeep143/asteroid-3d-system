// Reference imagery. Every image is a NASA/JPL public-domain product and is
// captioned with the body it actually shows: the shipped dataset carries no
// imagery per record, so these illustrate the object class, not the record.

import arrokoth from "./img/ref-arrokoth.webp";
import bennu from "./img/ref-bennu.webp";
import ceres from "./img/ref-ceres.webp";
import psyche from "./img/ref-psyche.webp";
import trojan from "./img/ref-trojan.webp";
import vesta from "./img/ref-vesta.webp";
import vestaAtlas from "./img/fig-vesta-atlas.webp";

export const REFERENCE_BY_FAMILY = {
  belt: {
    src: vesta,
    alt: "Bright-rayed crater on the surface of asteroid Vesta, imaged by NASA's Dawn spacecraft.",
    object: "Vesta surface",
    credit: "NASA/JPL-Caltech/UCLA/MPS/DLR/IDA",
    caption: "A young bright-rayed crater on Vesta, a main-belt asteroid 525 km across.",
  },
  neo: {
    src: bennu,
    alt: "Close view of regolith and boulders on the surface of near-Earth asteroid Bennu.",
    object: "Bennu regolith",
    credit: "NASA/Goddard/University of Arizona",
    caption: "Bennu's boulder-strewn regolith, imaged by OSIRIS-REx from about 1.8 km.",
  },
  trojan: {
    src: trojan,
    alt: "Diagram of a Trojan asteroid sharing Earth's orbit around the Sun.",
    object: "Trojan orbit",
    credit: "NASA/JPL-Caltech",
    caption: "A Trojan sharing a planet's orbit at the L4 point, with its swept path.",
  },
  distant: {
    src: arrokoth,
    alt: "The cold classical Kuiper Belt object Arrokoth, a contact binary of two lobes.",
    object: "Arrokoth",
    credit: "NASA/Johns Hopkins APL/Southwest Research Institute",
    caption: "Arrokoth, a Kuiper Belt contact binary 36 km long, seen by New Horizons.",
  },
};

export const FIGURES = {
  ceres: {
    src: ceres,
    alt: "Artist's impression of dwarf planet Ceres inside the asteroid belt, with the Sun beyond.",
    credit: "NASA/JPL-Caltech",
    caption: "Ceres inside the main belt. The catalogue behind this console holds elements, not images.",
  },
  psyche: {
    src: psyche,
    alt: "Illustration of the metallic asteroid Psyche.",
    credit: "NASA/JPL-Caltech/ASU",
    caption: "Psyche, a metal-rich main-belt asteroid, in an artist's impression.",
  },
  vestaAtlas: {
    src: vestaAtlas,
    alt: "Atlas of Vesta's surface rendered as a set of quadrangle maps.",
    credit: "NASA/JPL-Caltech/UCLA/MPS/DLR/IDA",
    caption: "Dawn's atlas of Vesta: the kind of survey product these orbital elements support.",
  },
};
