"""Tüm kulüp maçlarından Elo puanı ve maç başına beklenen puan (xPts) hesaplar.

Kullanım:
    python src/elo.py data/raw/games.csv.gz data/processed reports/figures

Neden: Yeni hoca kolay/zor bir fikstüre denk gelmiş olabilir. Bahis oranları
Türkiye'den erişilemediği için rakip gücünü kendi Elo modelimizle ölçüyoruz.

Model (World Football Elo benzeri):
  - Başlangıç: kulüp ilk kez görüldüğünde, o ligdeki mevcut ortalamanın 50 altı
    (lige yeni çıkan takımlar genelde zayıftır); lig bilinmiyorsa 1500.
  - Beklenen sonuç: E = 1 / (1 + 10^(-(R_ev + HFA - R_dep) / 400))
  - Güncelleme: R += K * G * (sonuç - E), G = gol farkı çarpanı
  - Ligler arası seviye farkı Avrupa kupası maçları üzerinden oluşur.
Beklenen puan: E'den doğrudan puan çıkmaz (beraberlik ihtimali), bu yüzden
E ile gerçek puan arasındaki ilişkiyi veriden kalibre ediyoruz (kutulama + interpolasyon).
"""

import sys
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

K = 20
HFA = 60
NEW_CLUB_OFFSET = -50
TARGET_LEAGUES = ["TR1", "PO1", "GB1", "ES1", "IT1", "L1", "FR1"]
CALIBRATION_FROM_SEASON = 2013  # ilk sezon Elo'nun oturma (burn-in) dönemi


def goal_multiplier(gd: int) -> float:
    gd = abs(gd)
    if gd <= 1:
        return 1.0
    if gd == 2:
        return 1.5
    return (11 + gd) / 8


def run_elo(games: pd.DataFrame) -> pd.DataFrame:
    games = games.sort_values(["date", "game_id"]).reset_index(drop=True)
    rating: dict[int, float] = {}
    league_of: dict[int, str] = {}
    pre_home, pre_away = np.empty(len(games)), np.empty(len(games))

    def league_mean(lg):
        vals = [rating[c] for c, l in league_of.items() if l == lg]
        return np.mean(vals) if vals else 1500.0

    for i, r in enumerate(games.itertuples(index=False)):
        is_league = r.competition_type == "domestic_league"
        for club in (r.home_club_id, r.away_club_id):
            if club not in rating:
                rating[club] = (league_mean(r.competition_id) + NEW_CLUB_OFFSET) if is_league else 1500.0
            if is_league:
                league_of[club] = r.competition_id
        rh, ra = rating[r.home_club_id], rating[r.away_club_id]
        pre_home[i], pre_away[i] = rh, ra
        e_home = 1 / (1 + 10 ** (-(rh + HFA - ra) / 400))
        gd = r.home_club_goals - r.away_club_goals
        result = 1.0 if gd > 0 else 0.5 if gd == 0 else 0.0
        delta = K * goal_multiplier(gd) * (result - e_home)
        rating[r.home_club_id] = rh + delta
        rating[r.away_club_id] = ra - delta

    games["home_elo"], games["away_elo"] = pre_home, pre_away
    games["e_home"] = 1 / (1 + 10 ** (-(games.home_elo + HFA - games.away_elo) / 400))
    return games


def calibrate(games: pd.DataFrame, n_bins: int = 25):
    """E (ev sahibi beklenen sonuç) -> ev ve deplasman beklenen puan eğrileri."""
    cal = games[games.competition_id.isin(TARGET_LEAGUES) & (games.season >= CALIBRATION_FROM_SEASON)].copy()
    gd = cal.home_club_goals - cal.away_club_goals
    cal["home_pts"] = np.select([gd > 0, gd == 0], [3, 1], 0)
    cal["away_pts"] = np.select([gd < 0, gd == 0], [3, 1], 0)
    cal["bin"] = pd.qcut(cal.e_home, n_bins, duplicates="drop")
    curve = cal.groupby("bin", observed=True).agg(e=("e_home", "mean"), home=("home_pts", "mean"),
                                                  away=("away_pts", "mean"), n=("e_home", "size"))
    return curve.reset_index(drop=True)


def main(games_path: str, out_dir: str, fig_dir: str) -> None:
    g = pd.read_csv(games_path)
    g = g[g.competition_type != "national_team_competition"].dropna(subset=["home_club_goals", "away_club_goals"])
    g["date"] = pd.to_datetime(g["date"])
    g = run_elo(g)
    curve = calibrate(g)

    g["xpts_home"] = np.interp(g.e_home, curve.e, curve.home)
    g["xpts_away"] = np.interp(g.e_home, curve.e, curve.away)

    long = pd.concat([
        pd.DataFrame({"game_id": g.game_id, "club_id": g.home_club_id, "elo": g.home_elo,
                      "opp_elo": g.away_elo, "xpts": g.xpts_home}),
        pd.DataFrame({"game_id": g.game_id, "club_id": g.away_club_id, "elo": g.away_elo,
                      "opp_elo": g.home_elo, "xpts": g.xpts_away}),
    ])
    out = Path(out_dir)
    long.to_csv(out / "game_xpts.csv", index=False, float_format="%.3f")
    curve.to_csv(out / "xpts_calibration.csv", index=False, float_format="%.3f")

    # Kalibrasyon kontrolü: model ne kadar iyi tahmin ediyor?
    t = g[g.competition_id.isin(TARGET_LEAGUES) & (g.season >= CALIBRATION_FROM_SEASON)]
    gd = t.home_club_goals - t.away_club_goals
    hp = np.select([gd > 0, gd == 0], [3, 1], 0)
    base = np.mean((hp - hp.mean()) ** 2)
    mse = np.mean((hp - t.xpts_home) ** 2)
    print(f"Elo hesaplanan maç: {len(g):,}")
    print(f"Ev sahibi puan tahmini: R² = {1 - mse / base:.3f} (0 = sadece ortalama, maç sonuçları doğası gereği gürültülü)")

    latest = g[g.competition_id == "TR1"].sort_values("date").groupby("home_club_name").tail(1)
    print("\nSüper Lig — son maç öncesi Elo (ilk 8):")
    print(latest.nlargest(8, "home_elo")[["home_club_name", "home_elo"]].round(0).to_string(index=False))

    fig, ax = plt.subplots(figsize=(7, 4.5))
    ax.plot(curve.e, curve.home, "o-", label="Ev sahibi beklenen puan")
    ax.plot(curve.e, curve.away, "o-", label="Deplasman beklenen puan")
    ax.set_xlabel("Elo'ya göre ev sahibi beklenen sonuç (E)")
    ax.set_ylabel("Gerçekleşen ortalama puan")
    ax.set_title("Elo → beklenen puan kalibrasyonu (7 lig, 2013–2026)")
    ax.grid(alpha=0.25)
    ax.legend()
    fig.tight_layout()
    fig.savefig(Path(fig_dir) / "elo_calibration.png", dpi=150)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
