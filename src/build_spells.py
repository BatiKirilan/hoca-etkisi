"""Transfermarkt maç verisinden hoca dönemlerini ve sezon içi hoca değişikliklerini çıkarır.

Kullanım:
    python src/build_spells.py data/raw/games.csv.gz data/processed

Çıktılar:
    club_games.csv  - her kulübün her lig maçı (tek satır = bir takımın bir maçı)
    spells.csv      - hoca dönemleri (aynı kulüpte aynı hocayla art arda oynanan lig maçları)
    changes.csv     - sezon içi hoca değişikliği olayları
"""

import sys
from pathlib import Path

import pandas as pd

LEAGUES = {
    "TR1": "Süper Lig",
    "PO1": "Liga Portugal",
    "GB1": "Premier League",
    "ES1": "LaLiga",
    "IT1": "Serie A",
    "L1": "Bundesliga",
    "FR1": "Ligue 1",
}

# Bu kadar veya daha az lig maçına çıkan hoca "geçici hoca" sayılır.
INTERIM_MAX_GAMES = 3


def load_club_games(games_path: Path) -> pd.DataFrame:
    games = pd.read_csv(games_path)
    games = games[games["competition_id"].isin(LEAGUES)].copy()
    games["date"] = pd.to_datetime(games["date"])

    sides = []
    for side, other in (("home", "away"), ("away", "home")):
        df = pd.DataFrame(
            {
                "game_id": games["game_id"],
                "league": games["competition_id"],
                "season": games["season"],
                "date": games["date"],
                "club_id": games[f"{side}_club_id"],
                "club_name": games[f"{side}_club_name"],
                "opponent_id": games[f"{other}_club_id"],
                "opponent_name": games[f"{other}_club_name"],
                "is_home": side == "home",
                "manager": games[f"{side}_club_manager_name"].str.strip(),
                "goals_for": games[f"{side}_club_goals"],
                "goals_against": games[f"{other}_club_goals"],
            }
        )
        sides.append(df)

    cg = pd.concat(sides, ignore_index=True)
    cg = cg.dropna(subset=["goals_for", "goals_against", "manager"])
    cg["points"] = (cg["goals_for"] > cg["goals_against"]) * 3 + (cg["goals_for"] == cg["goals_against"]) * 1
    cg = cg.sort_values(["club_id", "date"]).reset_index(drop=True)
    # Sezon içinde kulübün kaçıncı lig maçı
    cg["match_no"] = cg.groupby(["club_id", "league", "season"]).cumcount() + 1
    return cg


def absorb_short_absences(cg: pd.DataFrame) -> pd.DataFrame:
    """A → X (≤3 maç) → A kalıbını tek bir A dönemi yapar.

    Hoca ceza, hastalık vb. yüzünden 1–3 maç kenarda olmayınca Transfermarkt o maçlara
    yardımcısını yazıyor. Bu gerçek bir hoca değişikliği değil; X'in maçları A'ya sayılır.
    Orijinal isim `manager_raw` sütununda saklanır.
    """
    cg = cg.copy()
    cg["manager_raw"] = cg["manager"]
    while True:
        run = (cg["manager"] != cg.groupby("club_id")["manager"].shift()).cumsum()
        runs = cg.groupby(run).agg(club=("club_id", "first"), mgr=("manager", "first"), n=("game_id", "count"))
        prev_mgr, next_mgr = runs.mgr.shift(), runs.mgr.shift(-1)
        same_club = (runs.club == runs.club.shift()) & (runs.club == runs.club.shift(-1))
        absorb = runs[(runs.n <= INTERIM_MAX_GAMES) & same_club & (prev_mgr == next_mgr)]
        if absorb.empty:
            break
        fix = run.map(prev_mgr[absorb.index]).dropna()
        cg.loc[fix.index, "manager"] = fix
    return cg


def build_spells(cg: pd.DataFrame) -> pd.DataFrame:
    cg = absorb_short_absences(cg)
    new_spell = cg["manager"] != cg.groupby("club_id")["manager"].shift()
    cg["spell_id"] = new_spell.cumsum()

    spells = (
        cg.groupby("spell_id")
        .agg(
            club_id=("club_id", "first"),
            club_name=("club_name", "last"),
            league=("league", "first"),
            manager=("manager", "first"),
            start_date=("date", "min"),
            end_date=("date", "max"),
            start_season=("season", "first"),
            start_match_no=("match_no", "first"),
            games=("game_id", "count"),
            points=("points", "sum"),
        )
        .reset_index()
    )
    spells["ppg"] = (spells["points"] / spells["games"]).round(2)
    spells["is_interim"] = spells["games"] <= INTERIM_MAX_GAMES
    return spells, cg


def build_changes(spells: pd.DataFrame) -> pd.DataFrame:
    """Sezon içi hoca değişikliklerini çıkarır.

    Olay = kalıcı (geçici olmayan) bir hocanın gidişi. Arada geçici hoca varsa,
    o maçlar da "değişiklik sonrası" döneme sayılır ve ilk kalıcı yeni hoca not edilir.
    """
    rows = []
    for club_id, s in spells.groupby("club_id", sort=False):
        s = s.reset_index(drop=True)
        for i in range(1, len(s)):
            prev, cur = s.loc[i - 1], s.loc[i]
            # Önceki hoca geçiciyse bu ayrı bir olay değil, önceki değişikliğin devamı.
            if prev["is_interim"]:
                continue
            # Sezon içi mi? Yeni dönem aynı sezonda ve sezonun ilk maçında başlamıyor.
            in_season = cur["start_season"] == prev["start_season"] or cur["start_match_no"] > 1
            if not in_season:
                continue
            # İlk kalıcı yeni hocayı bul (aradaki geçici hocaları atla)
            j = i
            while j < len(s) and s.loc[j, "is_interim"] and j + 1 < len(s):
                j += 1
            # Birden fazla kısa yardımcı hocadan sonra aynı hoca dönüyorsa değişiklik değil
            if s.loc[j, "manager"] == prev["manager"]:
                continue
            rows.append(
                {
                    "club_id": club_id,
                    "club_name": cur["club_name"],
                    "league": cur["league"],
                    "season": cur["start_season"],
                    "change_date": cur["start_date"],
                    "match_no": cur["start_match_no"],
                    "old_manager": prev["manager"],
                    "old_games": prev["games"],
                    "old_ppg": prev["ppg"],
                    "interim_manager": cur["manager"] if cur["is_interim"] else None,
                    "new_manager": s.loc[j, "manager"],
                    "new_games": s.loc[j, "games"],
                    "new_ppg": s.loc[j, "ppg"],
                    "start_spell_id": cur["spell_id"],
                }
            )
    return pd.DataFrame(rows)


def main(games_path: str, out_dir: str) -> None:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)

    cg = load_club_games(Path(games_path))
    spells, cg = build_spells(cg)
    changes = build_changes(spells)

    cg.to_csv(out / "club_games.csv", index=False)
    spells.to_csv(out / "spells.csv", index=False)
    changes.to_csv(out / "changes.csv", index=False)

    print(f"Lig maçı (takım bazında): {len(cg):,}")
    print(f"Hoca dönemi: {len(spells):,}")
    print(f"Sezon içi hoca değişikliği: {len(changes):,}\n")
    summary = changes.groupby("league").size().rename("degisiklik").to_frame()
    summary["sezon"] = changes.groupby("league")["season"].nunique()
    summary["sezon_basina"] = (summary["degisiklik"] / summary["sezon"]).round(1)
    summary.index = summary.index.map(LEAGUES)
    print(summary.sort_values("sezon_basina", ascending=False).to_string())


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
