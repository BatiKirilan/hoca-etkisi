"""Sağlamlık testi: Elo ayarları (K, ev sahibi avantajı) değişince sonuç değişiyor mu?

Kullanım:
    python src/robustness_elo.py data/raw/games.csv.gz data/processed reports

Her ayar için:
  - Elo'nun tahmin gücü (R², ev sahibi puanı; 2013+ sezonlar, 7 lig)
  - Kıyas: sadece ev sahibi avantajını bilen "naif" model
  - Ana sonuç: 7 lig ve Süper Lig etkisi (Elo düzeltmeli)
"""

import shutil
import sys
import tempfile
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import elo  # noqa: E402
from control_group import prepare  # noqa: E402

SETTINGS = [(10, 60), (20, 60), (30, 60), (20, 30), (20, 90)]


def effect_ci(df):
    rng = np.random.default_rng(3)
    x = df.effect.dropna().values
    b = [rng.choice(x, len(x)).mean() for _ in range(2000)]
    return x.mean(), np.percentile(b, 2.5), np.percentile(b, 97.5)


def main(games_path, processed_dir, report_dir):
    g0 = pd.read_csv(games_path)
    g0 = g0[g0.competition_type != "national_team_competition"].dropna(subset=["home_club_goals", "away_club_goals"])
    g0["date"] = pd.to_datetime(g0["date"])

    rows = []
    tmp = Path(tempfile.mkdtemp())
    for f in ("club_games.csv", "changes.csv"):
        shutil.copy(Path(processed_dir) / f, tmp / f)

    for k, hfa in SETTINGS:
        elo.K, elo.HFA = k, hfa
        g = elo.run_elo(g0.copy())
        curve = elo.calibrate(g)
        g["xpts_home"] = np.interp(g.e_home, curve.e, curve.home)
        g["xpts_away"] = np.interp(g.e_home, curve.e, curve.away)

        t = g[g.competition_id.isin(elo.TARGET_LEAGUES) & (g.season >= elo.CALIBRATION_FROM_SEASON)]
        gd = t.home_club_goals - t.away_club_goals
        hp = np.select([gd > 0, gd == 0], [3, 1], 0)
        r2 = 1 - np.mean((hp - t.xpts_home) ** 2) / np.mean((hp - hp.mean()) ** 2)

        long = pd.concat([
            pd.DataFrame({"game_id": g.game_id, "club_id": g.home_club_id, "elo": g.home_elo, "xpts": g.xpts_home}),
            pd.DataFrame({"game_id": g.game_id, "club_id": g.away_club_id, "elo": g.away_elo, "xpts": g.xpts_away}),
        ])
        long.to_csv(tmp / "game_xpts.csv", index=False)

        cg, tr, pairs, t_post, c_post = prepare(str(tmp), verbose=False, outcome="pts_over_xpts")
        cm = pairs.assign(c=pairs.control_idx.map(c_post)).groupby("event_idx").c.mean()
        eff = pd.DataFrame({"effect": t_post.loc[cm.index] - cm, "league": tr.loc[cm.index, "league"]})
        a = effect_ci(eff)
        s = effect_ci(eff[eff.league == "TR1"])
        rows.append({"K": k, "ev avantajı": hfa, "R²": round(r2, 3),
                     "7 lig etki": f"{a[0]:+.3f} [{a[1]:+.2f}, {a[2]:+.2f}]",
                     "Süper Lig etki": f"{s[0]:+.3f} [{s[1]:+.2f}, {s[2]:+.2f}]"})
        print(rows[-1], flush=True)

    shutil.rmtree(tmp)
    res = pd.DataFrame(rows)

    # Naif kıyas: herkes eşit güçte, sadece ev sahibi avantajı var
    t = g0[g0.competition_id.isin(elo.TARGET_LEAGUES) & (g0.season >= elo.CALIBRATION_FROM_SEASON)]
    gd = t.home_club_goals - t.away_club_goals
    hp = np.select([gd > 0, gd == 0], [3, 1], 0)
    print(f"\nNaif model (sadece ev sahibi avantajı) R² = 0.000 tanım gereği; ev sahibi ort. puan = {hp.mean():.2f}")
    print("\n" + res.to_string(index=False))
    res.to_csv(Path(report_dir) / "robustness_elo.csv", index=False)


if __name__ == "__main__":
    main(*sys.argv[1:4])
