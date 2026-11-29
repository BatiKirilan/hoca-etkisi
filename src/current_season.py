"""2026/27 sezonu: elle derlenen hoca değişikliklerini web için hazırlar.

Kullanım:
    python src/current_season.py data/season_2026_27/changes.csv data/processed web/public/data

Etki hesaplanmaz (sonuç verisi yok). Bunun yerine:
  - Bu sezonun hızı: bugüne kadarki sezon içi değişiklik sayısı vs. son 14 sezonda aynı tarihe kadar ortalama
  - Yeni gelen hocaların geçmiş karnesi: ana analizdeki sezon ortası atamaları ve ortalama etkileri
  - Hoca karuseli: bu sezon birden fazla değişiklikte adı geçen hocalar
"""

import json
import sys
import unicodedata
from datetime import date
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from control_group import LEAGUE_NAMES  # noqa: E402
from names import clean_club  # noqa: E402

SEASON_START_YEAR = 2026
AS_OF = date(2026, 11, 29)  # derleme tarihi (data/season_2026_27/SOURCES.md)


def norm(name: str) -> str:
    if not isinstance(name, str):
        return ""
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return " ".join(s.replace("-", " ").split())


def main(csv_path: str, processed_dir: str, out_dir: str) -> None:
    cur = pd.read_csv(csv_path, dtype=str).fillna("")
    hist = pd.read_csv(Path(processed_dir) / "changes.csv", parse_dates=["change_date"])
    eff_raw = pd.read_csv(Path(processed_dir) / "change_effects.csv")
    eff_elo = pd.read_csv(Path(processed_dir) / "change_effects_pts_over_xpts.csv")

    # --- Hız: son 14 sezonda, sezonun bu tarihine kadar kaç sezon içi değişiklik olmuş?
    cutoff_md = (AS_OF.month, AS_OF.day)
    def by_cutoff(g):
        s = g.name
        lim = pd.Timestamp(year=s, month=cutoff_md[0], day=cutoff_md[1])
        return (g.change_date <= lim).sum()
    pace = {}
    for lg in LEAGUE_NAMES:
        h = hist[hist.league == lg]
        upto = h.groupby("season")[["season", "change_date"]].apply(lambda g: by_cutoff(g))
        full = h.groupby("season").size()
        now = int(((cur.league == lg) & (cur.phase == "sezon")).sum())
        share = upto.mean() / full.mean()
        pace[lg] = {"now": now, "histByCutoff": round(float(upto.mean()), 1), "histFull": round(float(full.mean()), 1),
                    "projection": round(now / share, 0) if share > 0 else None}

    # --- Yeni hocaların geçmiş sezon ortası karnesi (ana analizden)
    rec = {}
    for (n, g_raw) in eff_raw.groupby(eff_raw.new_manager.map(norm)):
        g_elo = eff_elo[eff_elo.new_manager.map(norm) == n]
        rec[n] = {"n": int(len(g_raw)), "raw": round(float(g_raw.effect.mean() * 10), 1),
                  "elo": round(float(g_elo.effect.mean() * 10), 1) if len(g_elo) else None,
                  "clubs": list(dict.fromkeys(g_raw.club_name.map(clean_club)))[:6]}

    rows = []
    for r in cur.itertuples(index=False):
        rows.append({
            "lg": r.league, "phase": r.phase, "club": r.club, "out": r.out, "manner": r.manner or None,
            "date": r.vacancy_date or r.appointed_date or None, "vacancy": r.vacancy_date or None,
            "appointed": r.appointed_date or None, "pos": int(r.position) if r.position else None,
            "interim": r.interim or None, "new": r.new or None, "note": r.note or None,
            "history": rec.get(norm(r.new)) if r.new else None,
        })

    # --- Hoca karuseli: bu sezon birden fazla satırda (giden ya da gelen) adı geçenler
    appear = {}
    for x in rows:
        for role, name in (("out", x["out"]), ("new", x["new"])):
            if name:
                appear.setdefault(name, []).append({"role": role, "club": x["club"], "lg": x["lg"], "date": x["date"], "phase": x["phase"]})
    carousel = [{"name": k, "moves": sorted(v, key=lambda m: m["date"] or "")} for k, v in appear.items() if len(v) >= 2]
    carousel.sort(key=lambda c: -len(c["moves"]))

    out = {"asOf": AS_OF.isoformat(), "season": f"{SEASON_START_YEAR}/{str(SEASON_START_YEAR + 1)[-2:]}",
           "changes": rows, "pace": pace, "carousel": carousel}
    Path(out_dir, "season_2026_27.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    for lg, p in pace.items():
        print(f"{LEAGUE_NAMES[lg]:15s} bu sezon {p['now']:2d} | geçmişte aynı tarihe kadar ort. {p['histByCutoff']:4.1f} | sezon ort. {p['histFull']}")
    print(f"karusel: {len(carousel)} hoca; geçmiş karnesi olan yeni hoca: {sum(1 for x in rows if x['history'])}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
