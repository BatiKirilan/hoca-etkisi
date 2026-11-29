"""Web arayüzü için JSON verilerini üretir. Her analiz iki modda: Elo düzeltmesiz / düzeltmeli.

Kullanım:
    python src/export_web.py data/processed web/public/data

Modlar:
    "raw" -> maç başına puan
    "elo" -> maç başına Elo'ya göre beklenenin üstünde alınan puan (rakip gücü düzeltilmiş)
"""

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from control_group import LEAGUE_NAMES, WINDOW, prepare, windows  # noqa: E402
from heterogeneity import build_change_effects  # noqa: E402

MODES = {"raw": "points", "elo": "pts_over_xpts"}
RNG = np.random.default_rng(11)


def r(x, n=3):
    return None if x is None or (isinstance(x, float) and np.isnan(x)) else round(float(x), n)


def boot_ci(x):
    x = np.asarray(x, dtype=float)
    x = x[~np.isnan(x)]
    if len(x) < 2:
        return None, None
    b = [RNG.choice(x, len(x)).mean() for _ in range(2000)]
    return r(np.percentile(b, 2.5)), r(np.percentile(b, 97.5))


def effect_row(g):
    lo, hi = boot_ci(g["effect"])
    return {"n": int(len(g)), "treated": r(g.post_ppg.mean()), "control": r(g.control_post_ppg.mean()),
            "effect": r(g.effect.mean()), "lo": lo, "hi": hi}


def curve(w: pd.DataFrame):
    s = w.groupby("rel")["points"].agg(["mean", "std", "count"])
    ci = 1.96 * s["std"] / np.sqrt(s["count"])
    return [{"rel": int(k), "mean": r(m), "lo": r(m - c), "hi": r(m + c), "n": int(n)}
            for k, m, c, n in zip(s.index, s["mean"], ci, s["count"])]


def main(processed_dir: str, out_dir: str) -> None:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    changes = pd.read_csv(Path(processed_dir) / "changes.csv")
    spells = pd.read_csv(Path(processed_dir) / "spells.csv")

    # --- Genel bilgiler: lig başına sezonluk değişiklik sayısı
    per_season = changes.groupby(["league", "season"]).size().rename("n").reset_index()
    overview = {
        "leagues": [
            {"id": lg, "name": name,
             "changes": int((changes.league == lg).sum()),
             "seasons": int(changes[changes.league == lg].season.nunique()),
             "perSeason": r((changes.league == lg).sum() / changes[changes.league == lg].season.nunique(), 1),
             "bySeason": [{"season": int(s), "n": int(n)} for s, n in
                          per_season[per_season.league == lg][["season", "n"]].values]}
            for lg, name in LEAGUE_NAMES.items()
        ],
        "totalChanges": int(len(changes)),
        "window": WINDOW,
    }

    results = {}
    tr_changes = None
    for mode, outcome in MODES.items():
        cg, treated, pairs, t_post, c_post = prepare(processed_dir, verbose=False, outcome=outcome)
        eff = build_change_effects(processed_dir, outcome)

        # Olay çalışması eğrileri
        curves = {}
        for key in ["ALL"] + list(LEAGUE_NAMES):
            p = pairs if key == "ALL" else pairs[pairs.event_idx.map(treated.league) == key]
            ev = p.event_idx.unique()
            curves[key] = {
                "treated": curve(windows(cg, ev, "t", outcome)),
                "control": curve(windows(cg, p.control_idx.values, "c", outcome)),
                "n": int(len(ev)),
            }

        by_league = [{"id": "ALL", "name": "7 lig", **effect_row(eff)}]
        for lg, name in LEAGUE_NAMES.items():
            by_league.append({"id": lg, "name": name, **effect_row(eff[eff.league_name == name])})

        tr = eff[eff.league_name == "Süper Lig"]
        by_season = [{"season": int(s), **effect_row(g)} for s, g in tr.groupby("season")]

        subgroups = []
        for q, col in [("Sezonun hangi döneminde?", "season_phase"), ("Takımın normal seviyesi", "level"),
                       ("Serinin kötülüğü", "slump"), ("Geçici hoca var mı?", "interim"),
                       ("Yeni hocanın deneyimi", "experience")]:
            groups = []
            for scope, d in (("ALL", eff), ("TR1", tr)):
                for key, g in d.groupby(col, observed=True):
                    label = str(key).split(". ", 1)[-1] if str(key)[:2].rstrip(".").isdigit() else str(key)
                    groups.append({"scope": scope, "label": label, **effect_row(g)})
            subgroups.append({"question": q, "groups": groups})

        results[mode] = {"curves": curves, "byLeague": by_league, "bySeason": by_season, "subgroups": subgroups}

        cols = ["season", "club_name", "date", "match_no", "old_manager", "interim_manager", "new_manager",
                "pts_last4", "post_ppg", "control_post_ppg", "effect", "post_xpts"]
        t = tr[cols].copy()
        t["date"] = pd.to_datetime(t["date"]).dt.strftime("%Y-%m-%d")
        t = t.rename(columns={"post_ppg": f"post_{mode}", "control_post_ppg": f"control_{mode}",
                              "effect": f"effect_{mode}"})
        tr_changes = t if tr_changes is None else tr_changes.merge(
            t[["club_name", "date", f"post_{mode}", f"control_{mode}", f"effect_{mode}"]], on=["club_name", "date"])

    # Süper Lig değişiklik listesi (iki mod yan yana)
    tr_changes = tr_changes.replace({np.nan: None})
    rows = []
    for rec in tr_changes.to_dict("records"):
        rows.append({k: (r(v, 2) if isinstance(v, float) else v) for k, v in rec.items()})

    # Kulüp zaman çizelgesi (Süper Lig): maç maç puan + beklenen puan + hoca
    cg_tr = cg[cg.league == "TR1"].sort_values("date")
    clubs = []
    for club_id, g in cg_tr.groupby("club_id"):
        mgrs = list(dict.fromkeys(g.manager))
        clubs.append({
            "id": int(club_id), "name": g.club_name.iloc[-1], "games": int(len(g)),
            "managers": mgrs,
            "matches": [[d.strftime("%Y-%m-%d"), int(s), int(p), r(x, 2), mgrs.index(m)]
                        for d, s, p, x, m in zip(g.date, g.season, g.points, g.xpts, g.manager)],
        })
    clubs.sort(key=lambda c: -c["games"])
    sp_tr = spells[spells.league == "TR1"]
    for c in clubs:
        s = sp_tr[sp_tr.club_id == c["id"]]
        c["spells"] = [{"manager": m, "start": a, "end": b, "games": int(n), "ppg": r(p, 2), "interim": bool(i)}
                       for m, a, b, n, p, i in zip(s.manager, s.start_date, s.end_date, s.games, s.ppg, s.is_interim)]

    files = {"overview.json": overview, "results.json": results,
             "superlig_changes.json": rows, "superlig_clubs.json": clubs}
    for name, obj in files.items():
        (out / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
        print(f"{name}: {(out / name).stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main(*sys.argv[1:3])
