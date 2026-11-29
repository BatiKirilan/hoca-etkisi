import { useEffect, useRef, useState } from "react";

export const LEAGUE_ORDER = ["TR1", "GB1", "ES1", "IT1", "L1", "FR1", "PO1"];
export const LEAGUE_SHORT = {
  TR1: "Süper Lig", GB1: "Premier League", ES1: "LaLiga", IT1: "Serie A",
  L1: "Bundesliga", FR1: "Ligue 1", PO1: "Liga Portugal", ALL: "7 lig",
};

export const MODES = {
  raw: { unit: "puan", note: "10 maçta toplanan puan." },
  elo: { unit: "puan (beklentiye göre)", note: "Rakip gücüne göre beklenen puanın üstünde/altında toplanan puan. 0 = tam beklendiği kadar." },
};

const nf = (d) => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmt = (x, d = 1) => (x == null || Number.isNaN(x) ? "–" : nf(d).format(x));
export const fmtSigned = (x, d = 1) => {
  if (x == null || Number.isNaN(x)) return "–";
  const v = Number(nf(d).format(Math.abs(x)).replace(",", "."));
  return (v === 0 ? "±" : x > 0 ? "+" : "−") + nf(d).format(Math.abs(x));
};
export const seasonLabel = (s) => `${s}/${String(s + 1).slice(-2)}`;
export const isSig = (row) => row && row.lo != null && (row.lo > 0 || row.hi < 0);
export const dateTR = (d) => new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });

/** Ham modda 10 maçta toplam puan; Elo modda beklentiye göre 10 maçta fark. */
export const per10 = (x) => (x == null ? null : x * 10);

export function useData() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    const base = import.meta.env.BASE_URL + "data/";
    Promise.all(
      ["meta", "changes", "kept", "all_changes"].map((f) =>
        fetch(base + f + ".json").then((r) => {
          if (!r.ok) throw new Error(f + ".json yüklenemedi");
          return r.json();
        })
      )
    )
      .then(([meta, changes, kept, allChanges]) => setData({ meta, changes, kept, allChanges }))
      .catch((e) => setError(e.message));
  }, []);
  return { data, error };
}

const clubCache = {};
export function useClubs(lg) {
  const [clubs, setClubs] = useState(clubCache[lg] ?? null);
  useEffect(() => {
    if (clubCache[lg]) return setClubs(clubCache[lg]);
    setClubs(null);
    let alive = true;
    fetch(import.meta.env.BASE_URL + `data/clubs_${lg}.json`)
      .then((r) => r.json())
      .then((j) => {
        clubCache[lg] = j;
        if (alive) setClubs(j);
      });
    return () => {
      alive = false;
    };
  }, [lg]);
  return clubs;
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

export function meanSd(xs) {
  const v = xs.filter((x) => x != null);
  const n = v.length;
  if (!n) return { n: 0, mean: null, var: null };
  const m = v.reduce((a, b) => a + b, 0) / n;
  const varr = n > 1 ? v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : 0;
  return { n, mean: m, var: varr };
}

/** Değişiklik için kısa, düz dille sonuç cümlesi */
export function verdict(diff10, lo10, hi10, mode) {
  const what = mode === "elo" ? "beklentiye göre " : "";
  if (lo10 == null) return { tone: "neutral", text: "Yeterli vaka yok" };
  if (lo10 > 0) return { tone: "pos", text: `Hocayı gönderenler ${what}${fmt(Math.abs(diff10))} puan daha fazla topladı` };
  if (hi10 < 0) return { tone: "neg", text: `Hocayı gönderenler ${what}${fmt(Math.abs(diff10))} puan daha az topladı` };
  return { tone: "neutral", text: "Fark yok: hocayı göndermek de tutmak da aynı sonucu verdi" };
}

/** Türkçe bulunma eki: "Süper Lig'de", "LaLiga'da", "Ligue 1'de" */
const LOC = { TR1: "Süper Lig'de", GB1: "Premier League'de", ES1: "LaLiga'da", IT1: "Serie A'da", L1: "Bundesliga'da", FR1: "Ligue 1'de", PO1: "Liga Portugal'da", ALL: "7 ligde" };
export const loc = (lg) => LOC[lg] ?? LEAGUE_SHORT[lg];
