"""Hoca değişikliği NE ZAMAN işe yarıyor? Değişiklik bazında etki ve alt grup analizi.

Kullanım:
    python src/heterogeneity.py data/processed reports

Her değişiklik için:
    etki = sonraki 10 maçta alınan puan/maç − eşleşen 5 kontrolün sonraki 10 maç ortalaması
Tek bir değişikliğin etkisi çok gürültülüdür (10 maç az); anlamlı olan grupların ortalaması.

Çıktılar:
    data/processed/change_effects.csv   - değişiklik bazında tablo
    reports/season_table.csv            - sezon sezon özet
    reports/when_it_works.csv           - alt gruplara göre etki
"""

import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from control_group import LEAGUE_NAMES, WINDOW, post_mean, prepare  # noqa: E402

RNG = np.random.default_rng(7)


def ci(x: pd.Series, n_boot: int = 2000):
    x = x.dropna().values
    if len(x) < 2:
        return np.nan, np.nan
    b = [RNG.choice(x, len(x)).mean() for _ in range(n_boot)]
    return np.percentile(b, 2.5), np.percentile(b, 97.5)


def summarize(df: pd.DataFrame, by: str) -> pd.DataFrame:
    rows = []
    for key, g in df.groupby(by, observed=True):
        lo, hi = ci(g["effect"])
        rows.append({
            "grup": key, "n": len(g),
            "değiştirenler": round(g["post_ppg"].mean(), 2),
            "kontrol": round(g["control_post_ppg"].mean(), 2),
            "etki": round(g["effect"].mean(), 2),
            "10 maçta puan": round(g["effect"].mean() * WINDOW, 1),
            "95% GA": f"[{lo:+.2f}, {hi:+.2f}]",
            "anlamlı": "evet" if (lo > 0 or hi < 0) else "",
        })
    return pd.DataFrame(rows)


def build_change_effects(processed_dir: str, outcome: str = "points") -> pd.DataFrame:
    cg, treated, pairs, t_post, c_post = prepare(processed_dir, outcome=outcome)
    changes = pd.read_csv(Path(processed_dir) / "changes.csv")
    spells = pd.read_csv(Path(processed_dir) / "spells.csv", parse_dates=["start_date"])

    ctrl = pairs.assign(cp=pairs.control_idx.map(c_post)).groupby("event_idx")["cp"].mean()
    t = treated.loc[ctrl.index].copy()
    t["post_ppg"] = t_post.loc[t.index]
    t["control_post_ppg"] = ctrl
    t["effect"] = t["post_ppg"] - t["control_post_ppg"]
    # Fikstür zorluğu: sonraki 10 maçta Elo'ya göre beklenen puan ortalaması (yüksek = kolay fikstür)
    t["post_xpts"] = post_mean(cg, t.index, 0, WINDOW - 1, "xpts").loc[t.index]
    t["season_phase"] = pd.cut(t.pos / t.n_season, [0, 1 / 3, 2 / 3, 1],
                               labels=["1. erken (ilk 1/3)", "2. orta", "3. geç (son 1/3)"])

    df = t.merge(changes, left_on="spell_id", right_on="start_spell_id", suffixes=("", "_ch"))

    # Yeni hocanın bu veri setindeki önceki (geçici olmayan) dönem sayısı = deneyim göstergesi
    perm = spells[~spells.is_interim]
    def prior_spells(r):
        return int(((perm.manager == r.new_manager) & (perm.start_date < r.date)).sum())
    df["new_mgr_prior_spells"] = df.apply(prior_spells, axis=1)

    # Takımın normal seviyesi (lig içinde göreli): ligin ortalamasına göre
    df["level"] = pd.cut(df.baseline_ppg, [-0.01, 1.0, 1.5, 3.01],
                         labels=["1. zayıf takım (<1.0 PPG)", "2. orta (1.0–1.5)", "3. güçlü (>1.5)"])
    df["slump"] = pd.cut(df.pts_last4, [-0.1, 1, 3, 12],
                         labels=["1. çok kötü seri (0–1 puan / 4 maç)", "2. kötü (2–3)", "3. vasat (4+)"])
    df["interim"] = np.where(df.interim_manager.notna(), "geçici hoca ile", "doğrudan yeni hoca")
    df["experience"] = np.where(df.new_mgr_prior_spells > 0,
                                "deneyimli (7 ligde önceki görevi var)", "ilk kez (7 ligde ilk görevi)")
    df["league_name"] = df.league.map(LEAGUE_NAMES)

    cols = ["league", "league_name", "club_id", "pos", "n_season", "new_mgr_prior_spells", "season", "club_name", "date", "match_no", "old_manager", "interim_manager",
            "new_manager", "pts_last4", "baseline_ppg", "post_ppg", "control_post_ppg", "effect", "post_xpts",
            "season_phase", "level", "slump", "interim", "experience"]
    out = df[cols].sort_values("date")
    suffix = "" if outcome == "points" else f"_{outcome}"
    out.to_csv(Path(processed_dir) / f"change_effects{suffix}.csv", index=False, float_format="%.2f")
    return out


def main(processed_dir: str, report_dir: str, outcome: str = "points") -> None:
    rep = Path(report_dir)
    rep.mkdir(parents=True, exist_ok=True)
    df = build_change_effects(processed_dir, outcome)
    suffix = "" if outcome == "points" else f"_{outcome}"
    print("\n=== LİG BAZINDA ===")
    print(summarize(df, "league_name").to_string(index=False))
    summarize(df, "league_name").to_csv(rep / f"effect_by_league{suffix}.csv", index=False)
    tr = df[df.league_name == "Süper Lig"]
    pd.set_option("display.width", 200)

    print("\n=== SÜPER LİG — SEZON SEZON ===")
    seasons = summarize(tr.assign(sezon=tr.season.map(lambda s: f"{s}/{str(s + 1)[-2:]}")), "sezon")
    print(seasons.to_string(index=False))
    seasons.to_csv(rep / f"season_table{suffix}.csv", index=False)

    blocks = []
    for label, col in [("Sezonun hangi döneminde?", "season_phase"),
                       ("Takımın normal seviyesi", "level"),
                       ("Serinin kötülüğü", "slump"),
                       ("Geçici hoca var mı?", "interim"),
                       ("Yeni hocanın deneyimi", "experience")]:
        for scope, d in (("7 lig", df), ("Süper Lig", tr)):
            s = summarize(d, col)
            s.insert(0, "kapsam", scope)
            s.insert(0, "soru", label)
            blocks.append(s)
    when = pd.concat(blocks, ignore_index=True)
    when.to_csv(rep / f"when_it_works{suffix}.csv", index=False)
    print("\n=== NE ZAMAN İŞE YARIYOR? ===")
    for q, g in when.groupby("soru", sort=False):
        print(f"\n--- {q} ---")
        print(g.drop(columns="soru").to_string(index=False))


if __name__ == "__main__":
    main(*sys.argv[1:4])
