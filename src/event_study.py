"""İlk olay çalışması: hoca değişikliğinden önceki ve sonraki 10 maçta ortalama puan.

Kullanım:
    python src/event_study.py data/processed reports/figures

Bu henüz kontrol grubu içermeyen "naif" bakış: değişiklik yapan takımların
önce/sonra puanlarını karşılaştırır. Ortalamaya dönüşü görmek için kontrol
grubu bir sonraki adım.
"""

import sys
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

WINDOW = 10
MIN_SIDE = 5  # değişiklikten önce ve sonra en az bu kadar maç olsun

LEAGUE_NAMES = {
    "TR1": "Süper Lig", "PO1": "Liga Portugal", "GB1": "Premier League",
    "ES1": "LaLiga", "IT1": "Serie A", "L1": "Bundesliga", "FR1": "Ligue 1",
}


def build_event_panel(cg: pd.DataFrame, changes: pd.DataFrame) -> pd.DataFrame:
    """Her değişiklik için -WINDOW..+WINDOW-1 arası maçları göreli indeksle çıkarır.

    Göreli maç 0 = yeni (veya geçici) hocanın ilk lig maçı.
    Pencere sezon sınırını aşmaz.
    """
    rows = []
    groups = {k: g.reset_index(drop=True) for k, g in cg.groupby(["club_id", "league", "season"])}
    for ev_id, ev in changes.iterrows():
        g = groups[(ev.club_id, ev.league, ev.season)]
        pos = ev.match_no - 1  # sezon içi 0 tabanlı sıra
        n_pre, n_post = pos, len(g) - pos
        if n_pre < MIN_SIDE or n_post < MIN_SIDE:
            continue
        lo, hi = max(0, pos - WINDOW), min(len(g), pos + WINDOW)
        w = g.iloc[lo:hi].copy()
        w["rel"] = np.arange(lo, hi) - pos
        w["event_id"] = ev_id
        w["season_ppg"] = g["points"].mean()
        rows.append(w[["event_id", "league", "club_name", "rel", "points", "season_ppg"]])
    return pd.concat(rows, ignore_index=True)


def summarize(panel: pd.DataFrame) -> pd.DataFrame:
    s = panel.groupby("rel")["points"].agg(["mean", "std", "count"])
    s["ci"] = 1.96 * s["std"] / np.sqrt(s["count"])
    return s


def plot(panel: pd.DataFrame, out_path: Path) -> None:
    fig, ax = plt.subplots(figsize=(10, 5.5))
    series = [
        ("Süper Lig", panel[panel.league == "TR1"], "#d62728"),
        ("Diğer 6 lig", panel[panel.league != "TR1"], "#1f77b4"),
    ]
    for label, p, color in series:
        s = summarize(p)
        n_events = p["event_id"].nunique()
        ax.plot(s.index, s["mean"], marker="o", color=color, label=f"{label} ({n_events} değişiklik)")
        ax.fill_between(s.index, s["mean"] - s["ci"], s["mean"] + s["ci"], color=color, alpha=0.12)

    ax.axvline(-0.5, color="black", linestyle="--", linewidth=1)
    ax.text(-0.4, ax.get_ylim()[1] * 0.97, "hoca değişti", va="top", fontsize=9)
    ax.axhline(panel["season_ppg"].mean(), color="gray", linestyle=":", linewidth=1)
    ax.text(WINDOW - 1, panel["season_ppg"].mean() + 0.02, "bu takımların sezon ortalaması",
            ha="right", fontsize=8, color="gray")
    ax.set_xticks(range(-WINDOW, WINDOW))
    ax.set_xlabel("Değişikliğe göre maç (0 = yeni hocanın ilk maçı)")
    ax.set_ylabel("Maç başına ortalama puan")
    ax.set_title("Hoca değişikliği öncesi ve sonrası puan ortalaması (2012–2026, sezon içi değişiklikler)")
    ax.legend(loc="lower right")
    ax.grid(alpha=0.25)
    fig.tight_layout()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=150)


def main(processed_dir: str, fig_dir: str) -> None:
    d = Path(processed_dir)
    cg = pd.read_csv(d / "club_games.csv")
    changes = pd.read_csv(d / "changes.csv")
    panel = build_event_panel(cg, changes)
    panel.to_csv(d / "event_panel.csv", index=False)
    plot(panel, Path(fig_dir) / "event_study_naive.png")

    def pre_post(p):
        pre5 = p[p.rel.between(-5, -1)].groupby("event_id")["points"].mean().mean()
        post5 = p[p.rel.between(0, 4)].groupby("event_id")["points"].mean().mean()
        post_late = p[p.rel.between(5, 9)].groupby("event_id")["points"].mean().mean()
        return pd.Series({
            "değişiklik": p.event_id.nunique(),
            "önceki 5 maç": round(pre5, 2),
            "sonraki 5 maç": round(post5, 2),
            "6-10. maçlar": round(post_late, 2),
            "sezon ort.": round(p.groupby("event_id")["season_ppg"].first().mean(), 2),
        })

    table = panel.groupby("league").apply(pre_post)
    table.index = table.index.map(LEAGUE_NAMES)
    table.loc["Tümü"] = pre_post(panel)
    print(table.to_string())


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
