"""Web arayüzü için JSON verilerini üretir (7 lig, iki mod: ham puan / Elo düzeltmeli).

Kullanım:
    python src/export_web.py data/processed web/public/data

Dosyalar:
    meta.json            lig özetleri, olay çalışması eğrileri, alt gruplar, kulüp özetleri
    changes.json         analize giren 954 hoca değişikliği (değişiklik bazında etki, iki mod)
    kept.json            simülatör için "hocasını tutanlar" havuzu: duruma göre toplamlar + örnek vakalar
    clubs_<LİG>.json     kulüp zaman çizelgeleri (maç maç puan, beklenen puan, hoca)
"""

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from control_group import (  # noqa: E402
    LEAGUE_NAMES, MIN_BASELINE_GAMES, MIN_POST, WINDOW, prepare, windows,
)
from heterogeneity import build_change_effects  # noqa: E402
from names import clean_club  # noqa: E402

MODES = {"raw": "points", "elo": "pts_over_xpts"}
RNG = np.random.default_rng(11)
SAMPLES_PER_BIN = 10
SIM_MAX_P4 = 8  # simülatörde gösterilen en yüksek "son 4 maç puanı"


def r(x, n=3):
    if x is None:
        return None
    x = float(x)
    return None if np.isnan(x) else round(x, n)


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


def curve(w):
    s = w.groupby("rel")["points"].agg(["mean", "std", "count"])
    ci = 1.96 * s["std"] / np.sqrt(s["count"])
    return [{"rel": int(k), "mean": r(m), "lo": r(m - c), "hi": r(m + c)}
            for k, m, c in zip(s.index, s["mean"], ci)]


def level_bin(b):
    return np.select([b < 1.0, b < 1.5], [0, 1], 2)


def phase_bin(pos, n):
    q = pos / n
    return np.select([q <= 1 / 3, q <= 2 / 3], [0, 1], 2)


def forward_mean(cg, col):
    """Bu maç dahil sonraki WINDOW maçın ortalaması (sezon sonunda kesilir)."""
    grp = cg.groupby(["club_id", "league", "season"], sort=False)[col]
    return grp.transform(lambda s: s[::-1].rolling(WINDOW, min_periods=1).mean()[::-1])


def main(processed_dir: str, out_dir: str) -> None:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.json"):
        old.unlink()
    d = Path(processed_dir)
    all_changes = pd.read_csv(d / "changes.csv")
    spells = pd.read_csv(d / "spells.csv")

    # ---------- değişiklik bazında etki (iki mod) ----------
    effs = {m: build_change_effects(processed_dir, o) for m, o in MODES.items()}
    base = effs["raw"].copy()
    ch = pd.DataFrame({
        "lg": base.league, "clubId": base.club_id, "club": base.club_name.map(clean_club),
        "season": base.season, "date": pd.to_datetime(base.date).dt.strftime("%Y-%m-%d"),
        "wk": base.match_no, "phase": phase_bin(base.pos, base.n_season), "lvl": level_bin(base.baseline_ppg),
        "p4": base.pts_last4.astype(int), "old": base.old_manager,
        "interim": base.interim_manager.where(base.interim_manager.notna(), None),
        "new": base.new_manager, "exp": base.new_mgr_prior_spells > 0,
        "post_raw": base.post_ppg, "ctrl_raw": base.control_post_ppg, "eff_raw": base.effect,
        "xpts": base.post_xpts,
    })
    e = effs["elo"].set_index(["club_name", "date"])
    key = list(zip(base.club_name, base.date))
    ch["post_elo"] = e.loc[key, "post_ppg"].values
    ch["ctrl_elo"] = e.loc[key, "control_post_ppg"].values
    ch["eff_elo"] = e.loc[key, "effect"].values
    rows = []
    for rec in ch.to_dict("records"):
        rows.append({k: (r(v, 3) if isinstance(v, (float, np.floating)) else
                         int(v) if isinstance(v, (np.integer,)) else
                         bool(v) if isinstance(v, (np.bool_,)) else v) for k, v in rec.items()})
    (out / "changes.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))

    # ---------- TÜM sezon içi değişiklikler (analize girmeyenler dahil, kulüp karnesi için) ----------
    cg_all = pd.read_csv(d / "club_games.csv")
    n_season = cg_all.groupby(["club_id", "league", "season"]).size()
    analyzed = set(zip(ch.clubId, ch.date))
    all_rows = []
    for rec in all_changes.itertuples():
        ns = int(n_season.get((rec.club_id, rec.league, rec.season), 0))
        a = (rec.club_id, rec.change_date) in analyzed
        if a:
            why = None
        elif rec.match_no - 1 < MIN_BASELINE_GAMES + 4:
            why = "sezonun ilk haftaları: öncesinde yeterli maç yok"
        elif ns - (rec.match_no - 1) < MIN_POST:
            why = "sezon sonuna 5 maçtan az kalmış"
        else:
            why = "yeterli veri yok"
        all_rows.append({"lg": rec.league, "clubId": int(rec.club_id), "season": int(rec.season),
                         "date": rec.change_date, "wk": int(rec.match_no), "old": rec.old_manager,
                         "interim": None if pd.isna(rec.interim_manager) else rec.interim_manager,
                         "new": rec.new_manager, "a": a, "why": why})
    (out / "all_changes.json").write_text(json.dumps(all_rows, ensure_ascii=False, separators=(",", ":")))

    # ---------- "hocasını tutanlar" havuzu (simülatör) ----------
    cg, treated, pairs, _, _ = prepare(processed_dir, verbose=False, outcome="points")
    cg["post_raw"] = forward_mean(cg, "points")
    cg["post_elo"] = forward_mean(cg, "pts_over_xpts")
    # Doğrulama: aynı tanımla değişiklik yapanların değeri change_effects ile örtüşmeli
    chk = cg.loc[treated.index, "post_raw"].mean()
    assert abs(chk - effs["raw"].post_ppg.mean()) < 0.02, chk

    pool = cg[cg.stable_manager & cg.pts_last4.notna() & (cg.baseline_n >= MIN_BASELINE_GAMES)
              & (cg.n_season - cg.pos >= MIN_POST)].copy()
    pool["lvl"] = level_bin(pool.baseline_ppg)
    pool["phase"] = phase_bin(pool.pos, pool.n_season)
    pool["p4"] = pool.pts_last4.astype(int)
    kept = {}
    for (lg, p4, lvl, ph), g in pool.groupby(["league", "p4", "lvl", "phase"]):
        item = {"n": int(len(g)),
                "sr": r(g.post_raw.sum(), 2), "qr": r((g.post_raw ** 2).sum(), 2),
                "se": r(g.post_elo.sum(), 2), "qe": r((g.post_elo ** 2).sum(), 2)}
        if p4 <= SIM_MAX_P4:
            u = g.drop_duplicates(["club_id", "season"])  # aynı takımın aynı sezonu bir kez
            smp = u.sample(min(SAMPLES_PER_BIN, len(u)), random_state=1)
            item["s"] = [[clean_club(c), int(s), dt.strftime("%Y-%m-%d"), m, r(a, 2), r(b, 2)]
                         for c, s, dt, m, a, b in zip(smp.club_name, smp.season, smp.date, smp.manager,
                                                      smp.post_raw, smp.post_elo)]
        kept[f"{lg}|{p4}|{lvl}|{ph}"] = item
    (out / "kept.json").write_text(json.dumps(kept, ensure_ascii=False, separators=(",", ":")))

    # ---------- lig özetleri, eğriler, alt gruplar ----------
    per_season = all_changes.groupby(["league", "season"]).size()
    leagues = []
    for lg, name in LEAGUE_NAMES.items():
        a = all_changes[all_changes.league == lg]
        leagues.append({"id": lg, "name": name, "changes": int(len(a)), "seasons": int(a.season.nunique()),
                        "perSeason": r(len(a) / a.season.nunique(), 1),
                        "bySeason": [[int(s), int(n)] for s, n in per_season.loc[lg].items()]})

    modes = {}
    for mode, outcome in MODES.items():
        cgm, tr, pr, _, _ = prepare(processed_dir, verbose=False, outcome=outcome)
        eff = effs[mode]
        curves, summary, subgroups = {}, {}, {}
        for key_lg in ["ALL"] + list(LEAGUE_NAMES):
            p = pr if key_lg == "ALL" else pr[pr.event_idx.map(tr.league) == key_lg]
            ev = p.event_idx.unique()
            curves[key_lg] = {"treated": curve(windows(cgm, ev, "t", outcome)),
                              "control": curve(windows(cgm, p.control_idx.values, "c", outcome))}
            sub = eff if key_lg == "ALL" else eff[eff.league == key_lg]
            summary[key_lg] = effect_row(sub)
            groups = []
            for q, col in [("Sezonun hangi döneminde?", "season_phase"), ("Takımın normal seviyesi", "level"),
                           ("Serinin kötülüğü", "slump"), ("Geçici hoca var mı?", "interim"),
                           ("Yeni hocanın deneyimi", "experience")]:
                for k, g in sub.groupby(col, observed=True):
                    lab = str(k).split(". ", 1)[-1] if str(k)[:2].rstrip(".").isdigit() else str(k)
                    groups.append({"q": q, "label": lab, **effect_row(g)})
            subgroups[key_lg] = groups
        modes[mode] = {"curves": curves, "summary": summary, "subgroups": subgroups}

    # Kulüp özetleri: tüm sezon içi değişiklikler (analize girmeyenler dahil)
    club_seasons = cg.groupby(["league", "club_id"]).season.nunique()
    club_names = cg.groupby(["league", "club_id"]).club_name.agg(lambda s: s.value_counts().index[0])
    club_changes = all_changes.groupby(["league", "club_id"]).size()
    clubs = []
    for (lg, cid), ns in club_seasons.items():
        clubs.append({"lg": lg, "id": int(cid), "name": clean_club(club_names[(lg, cid)]),
                      "seasons": int(ns), "changes": int(club_changes.get((lg, cid), 0))})

    meta = {"leagues": leagues, "modes": modes, "clubs": clubs, "window": WINDOW,
            "totalChanges": int(len(all_changes)), "analyzed": int(len(ch)), "simMaxP4": SIM_MAX_P4,
            "dataUntil": str(cg.date.max().date())}
    (out / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")))

    # ---------- kulüp zaman çizelgeleri ----------
    for lg in LEAGUE_NAMES:
        sub = cg[cg.league == lg].sort_values("date")
        sp = spells[spells.league == lg]
        out_clubs = []
        for cid, g in sub.groupby("club_id"):
            mgrs = list(dict.fromkeys(g.manager))
            s = sp[sp.club_id == cid]
            out_clubs.append({
                "id": int(cid), "name": clean_club(g.club_name.value_counts().index[0]), "managers": mgrs,
                "m": [[dt.strftime("%Y-%m-%d"), int(se), int(p), r(x, 2), mgrs.index(mg)]
                      for dt, se, p, x, mg in zip(g.date, g.season, g.points, g.xpts, g.manager)],
                "spells": [[m, a, b, int(n), r(pp, 2), bool(i)] for m, a, b, n, pp, i in
                           zip(s.manager, s.start_date, s.end_date, s.games, s.ppg, s.is_interim)],
            })
        (out / f"clubs_{lg}.json").write_text(json.dumps(out_clubs, ensure_ascii=False, separators=(",", ":")))

    for f in sorted(out.glob("*.json")):
        print(f"{f.name}: {f.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main(*sys.argv[1:3])
