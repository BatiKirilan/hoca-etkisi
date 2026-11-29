import { useEffect, useRef, useState } from "react";

export const MODES = {
  raw: {
    short: "Ham puan",
    long: "Maç başına puan",
    effectUnit: "puan/maç",
    note: "Rakip gücü hesaba katılmadan, maç başına alınan puan.",
  },
  elo: {
    short: "Elo düzeltmeli",
    long: "Beklenenin üstünde puan (maç başı)",
    effectUnit: "puan/maç (beklenene göre)",
    note: "Her maçta rakip gücüne göre beklenen puan çıkarılır; 0 = beklendiği kadar.",
  },
};

const nf = (d) => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmt = (x, d = 2) => (x == null || Number.isNaN(x) ? "–" : nf(d).format(x));
export const fmtSigned = (x, d = 2) => (x == null ? "–" : (x > 0 ? "+" : x < 0 ? "−" : "") + nf(d).format(Math.abs(x)));
export const seasonLabel = (s) => `${s}/${String(s + 1).slice(-2)}`;
export const isSig = (row) => row.lo != null && (row.lo > 0 || row.hi < 0);

export function useData() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    const base = import.meta.env.BASE_URL + "data/";
    Promise.all(
      ["overview", "results", "superlig_changes", "superlig_clubs"].map((f) =>
        fetch(base + f + ".json").then((r) => {
          if (!r.ok) throw new Error(f + ".json yüklenemedi");
          return r.json();
        })
      )
    )
      .then(([overview, results, changes, clubs]) => setData({ overview, results, changes, clubs }))
      .catch((e) => setError(e.message));
  }, []);
  return { data, error };
}

export function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** "nice" tick üretimi (d3-scale ticks yerine sade sabit adımlar istenirse) */
export function niceDomain(lo, hi, step) {
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}
