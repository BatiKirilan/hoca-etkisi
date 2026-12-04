import { useEffect, useRef, useState } from "react";

export const LEAGUE_ORDER = ["TR1", "GB1", "ES1", "IT1", "L1", "FR1", "PO1"];
const LEAGUE_NAMES = {
  TR1: "Süper Lig", GB1: "Premier League", ES1: "LaLiga", IT1: "Serie A",
  L1: "Bundesliga", FR1: "Ligue 1", PO1: "Liga Portugal",
};
const ALL_NAME = { tr: "7 lig", en: "7 leagues", it: "7 campionati" };

/* ---------- etkin dil (sayı/tarih biçimi ve lig adları bunu kullanır) ---------- */
export const LANGS = ["tr", "en", "it"];
const LOCALES = { tr: "tr-TR", en: "en-GB", it: "it-IT" };
let LANG = "tr";
export function setLang(l) {
  LANG = LANGS.includes(l) ? l : "tr";
}
export const getLang = () => LANG;

export const lgName = (id) => (id === "ALL" ? ALL_NAME[LANG] : LEAGUE_NAMES[id]);

/** Cümle içinde "ligde": TR bulunma eki, EN/IT edat */
const LOC = {
  tr: { TR1: "Süper Lig'de", GB1: "Premier League'de", ES1: "LaLiga'da", IT1: "Serie A'da", L1: "Bundesliga'da", FR1: "Ligue 1'de", PO1: "Liga Portugal'da", ALL: "7 ligde" },
  en: { TR1: "in the Süper Lig", GB1: "in the Premier League", ES1: "in LaLiga", IT1: "in Serie A", L1: "in the Bundesliga", FR1: "in Ligue 1", PO1: "in Liga Portugal", ALL: "across the 7 leagues" },
  it: { TR1: "in Süper Lig", GB1: "in Premier League", ES1: "nella Liga", IT1: "in Serie A", L1: "in Bundesliga", FR1: "in Ligue 1", PO1: "in Liga Portugal", ALL: "nei 7 campionati" },
};
export const loc = (lg) => LOC[LANG][lg] ?? lgName(lg);
/** Cümle başında: ilk harf büyük */
export const locCap = (lg) => {
  const s = loc(lg);
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const nfCache = {};
const nf = (d) => (nfCache[LANG + d] ??= new Intl.NumberFormat(LOCALES[LANG], { minimumFractionDigits: d, maximumFractionDigits: d }));
export const fmt = (x, d = 1) => (x == null || Number.isNaN(x) ? "–" : nf(d).format(x));
export const fmtSigned = (x, d = 1) => {
  if (x == null || Number.isNaN(x)) return "–";
  const zero = Math.round(Math.abs(x) * 10 ** d) === 0;
  return (zero ? "±" : x > 0 ? "+" : "−") + nf(d).format(Math.abs(x));
};
export const seasonLabel = (s) => `${s}/${String(s + 1).slice(-2)}`;
export const isSig = (row) => row && row.lo != null && (row.lo > 0 || row.hi < 0);
export const fmtDate = (d) => new Date(d).toLocaleDateString(LOCALES[LANG], { day: "numeric", month: "short", year: "numeric" });

export function useData() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    const base = import.meta.env.BASE_URL + "data/";
    Promise.all(
      ["meta", "changes", "kept", "all_changes"].map((f) =>
        fetch(base + f + ".json").then((r) => {
          if (!r.ok) throw new Error(f + ".json");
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
export function verdict(t, diff10, lo10, hi10, mode) {
  if (lo10 == null) return { tone: "neutral", text: t("verdict.few") };
  if (lo10 > 0) return { tone: "pos", text: t("verdict.more", fmt(Math.abs(diff10)), mode === "elo") };
  if (hi10 < 0) return { tone: "neg", text: t("verdict.less", fmt(Math.abs(diff10)), mode === "elo") };
  return { tone: "neutral", text: t("verdict.same") };
}
