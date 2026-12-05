"""Kontrol grubu: benzer kötü seriye girip hocasını GÖNDERMEYEN takımlar.

Kullanım:
    python src/control_group.py data/processed reports/figures

Yöntem (eşleştirme + fark-içinde-fark):
  1. Her (takım, sezon, maç) anı için şu özellikleri hesapla:
       - son 4 maçta toplanan puan (kötü seri ölçüsü)
       - o 4 maçtan önceki sezon ortalaması (takımın "normal" seviyesi)
       - sezonun kaçıncı maçı olduğu
  2. Tedavi grubu: yeni hocanın ilk maçı (göreli maç 0).
  3. Kontrol adayları: o maçta ve önceki 10 maçta hoca DEĞİŞMEMİŞ anlar
     (geleceğe bakılmaz, bkz. add_features içindeki not).
  4. Her değişiklik için aynı ligde, son 4 maç puanı birebir aynı olan ve
     normal seviyesi / sezon aşaması en yakın K kontrol anı seçilir.
  5. Etki = (değişiklik yapanların sonraki 10 maç ortalaması − kontrollerinki).
     Güven aralığı olay bazında bootstrap ile.
"""

import sys
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

WINDOW = 10
K = 5
MIN_BASELINE_GAMES = 3
MIN_POST = 5
RNG = np.random.default_rng(42)

LEAGUE_NAMES = {
    "TR1": "Süper Lig", "PO1": "Liga Portugal", "GB1": "Premier League",
    "ES1": "LaLiga", "IT1": "Serie A", "L1": "Bundesliga", "FR1": "Ligue 1",
}


def add_features(cg: pd.DataFrame) -> pd.DataFrame:
    """Her maç satırına 'bu maçtan hemen önceki' durumu ve sonraki sonuçları ekler."""
    cg = cg.sort_values(["club_id", "league", "season", "date"]).copy()
    g = cg.groupby(["club_id", "league", "season"], sort=False)
    cg["pos"] = g.cumcount()
    cg["n_season"] = g["game_id"].transform("count")

    pts_prev = g["points"].shift(1)
    cg["pts_last4"] = pts_prev.groupby([cg.club_id, cg.league, cg.season]).transform(
        lambda s: s.rolling(4, min_periods=4).sum()
    )
    # last-4'ten önceki maçların ortalaması = takımın normal seviyesi
    pts_before = g["points"].shift(5)
    grp = [cg.club_id, cg.league, cg.season]
    cg["baseline_ppg"] = pts_before.groupby(grp).transform(lambda s: s.expanding().mean())
    cg["baseline_n"] = pts_before.groupby(grp).transform(lambda s: s.expanding().count())

    # Hoca bu maçta ve önceki 10 maçta aynı mı? (spell_id ile)
    # DİKKAT: Sadece geçmişe bakıyoruz. "Sonraki maçlarda da hoca kalsın" şartı
    # koymak geleceğe göre seçim olur: hocayı tutan takımlar zaten sonradan iyi
    # gidenlerdir, bu da kontrol grubunu yapay olarak iyi gösterir.
    # Kontrol takımı daha sonra hocasını gönderebilir; bu, "o anda göndermeme"
    # kararının gerçek sonucudur (intention-to-treat mantığı).
    sid = cg["spell_id"]
    same = pd.Series(True, index=cg.index)
    for k in range(1, WINDOW + 1):
        shifted = g["spell_id"].shift(k)
        same &= shifted.isna() | (shifted == sid)
    cg["stable_manager"] = same
    return cg


def pick_controls(cg: pd.DataFrame, treated: pd.DataFrame) -> pd.DataFrame:
    pool = cg[
        cg["stable_manager"]
        & cg["pts_last4"].notna()
        & (cg["baseline_n"] >= MIN_BASELINE_GAMES)
        & (cg["n_season"] - cg["pos"] >= MIN_POST)
    ]
    pool_groups = {k: v for k, v in pool.groupby(["league", "pts_last4"])}
    pairs = []
    for ev_idx, t in treated.iterrows():
        cand = pool_groups.get((t.league, t.pts_last4))
        if cand is None or cand.empty:
            continue
        # Aynı takımın aynı sezonunu kontrol olarak kullanma
        cand = cand[~((cand.club_id == t.club_id) & (cand.season == t.season))]
        dist = ((cand.baseline_ppg - t.baseline_ppg) / 0.3) ** 2 + ((cand.pos - t.pos) / 6) ** 2
        best = dist.nsmallest(K).index
        for c in best:
            pairs.append({"event_idx": ev_idx, "control_idx": c})
    return pd.DataFrame(pairs)


def windows(cg: pd.DataFrame, anchor_idx, group_label: str, col: str = "points") -> pd.DataFrame:
    """anchor satırlarının etrafındaki -WINDOW..WINDOW-1 maçlarını göreli indeksle döner."""
    key = cg.set_index(["club_id", "league", "season", "pos"])[col]
    out = []
    for i, a in enumerate(anchor_idx):
        r = cg.loc[a]
        for rel in range(-WINDOW, WINDOW):
            p = r.pos + rel
            if p < 0 or p >= r.n_season:
                continue
            out.append((i, a, rel, key[(r.club_id, r.league, r.season, p)]))
    w = pd.DataFrame(out, columns=["unit", "anchor_idx", "rel", "points"])
    w["group"] = group_label
    return w


def effect(treated_post: pd.Series, control_post: pd.Series, pairs: pd.DataFrame, n_boot=2000):
    """Olay başına: tedavi sonrası ort. − eşleşen kontrollerin sonrası ort. Bootstrap CI."""
    ctrl_mean = pairs.assign(cp=pairs.control_idx.map(control_post)).groupby("event_idx")["cp"].mean()
    diff = (treated_post.loc[ctrl_mean.index] - ctrl_mean).dropna().values
    boots = [RNG.choice(diff, len(diff)).mean() for _ in range(n_boot)]
    return diff.mean(), np.percentile(boots, 2.5), np.percentile(boots, 97.5), len(diff)


def post_mean(cg: pd.DataFrame, idx, lo: int, hi: int, col: str = "points") -> pd.Series:
    w = windows(cg, idx, "x", col)
    w = w[w.rel.between(lo, hi)]
    return w.groupby("anchor_idx")["points"].mean()


PLOT_TEXT = {
    "tr": {
        "treated": "Hocasını değiştirenler",
        "control": "Benzer seride hocasını tutanlar (kontrol)",
        "slump": "eşleştirilen\nkötü seri",
        "xlabel": "Göreli maç (0 = değişiklik anı / kontrolde eşdeğer an)",
        "ylabel": "Maç başına ortalama puan",
    },
    "en": {
        "treated": "Changed manager",
        "control": "Same slump, kept manager (control)",
        "slump": "matched\nslump",
        "xlabel": "Relative match (0 = first match after the change / equivalent point for controls)",
        "ylabel": "Average points per match",
    },
}


def plot(tw: pd.DataFrame, cw: pd.DataFrame, title: str, out_path: Path, lang: str = "tr") -> None:
    txt = PLOT_TEXT[lang]
    fig, ax = plt.subplots(figsize=(10, 5.5))
    for w, label, color in ((tw, txt["treated"], "#d62728"),
                            (cw, txt["control"], "#555555")):
        s = w.groupby("rel")["points"].agg(["mean", "std", "count"])
        ci = 1.96 * s["std"] / np.sqrt(s["count"])
        ax.plot(s.index, s["mean"], marker="o", color=color, label=label)
        ax.fill_between(s.index, s["mean"] - ci, s["mean"] + ci, color=color, alpha=0.12)
    ax.axvline(-0.5, color="black", linestyle="--", linewidth=1)
    ax.axvspan(-4.5, -0.5, color="orange", alpha=0.07)
    ax.text(-2.5, 0.12, txt["slump"], ha="center", fontsize=8, color="#a05a00")
    ax.set_ylim(0, 2)
    ax.set_xticks(range(-WINDOW, WINDOW))
    ax.set_xlabel(txt["xlabel"])
    ax.set_ylabel(txt["ylabel"])
    ax.set_title(title)
    ax.legend(loc="upper left")
    ax.grid(alpha=0.25)
    fig.tight_layout()
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, dpi=150)
    plt.close(fig)


def prepare(processed_dir: str, verbose: bool = True, outcome: str = "points"):
    """Veriyi yükler, değişiklikleri kontrol anlarıyla eşleştirir.

    outcome: "points" (ham puan) veya "pts_over_xpts" (Elo'ya göre beklenen
    puanın üstünde alınan puan; rakip gücünü hesaba katar).
    Döner: cg, treated, pairs, t_post, c_post
    """
    d = Path(processed_dir)
    cg = pd.read_csv(d / "club_games.csv", parse_dates=["date"])
    xp = pd.read_csv(d / "game_xpts.csv")
    cg = cg.merge(xp[["game_id", "club_id", "xpts", "elo"]], on=["game_id", "club_id"], how="left")
    cg["pts_over_xpts"] = cg["points"] - cg["xpts"]
    changes = pd.read_csv(d / "changes.csv")
    cg = add_features(cg)
    treated = cg.loc[cg.groupby("spell_id").head(1).index]
    treated = treated[treated.spell_id.isin(changes.start_spell_id)]
    n_all = len(treated)
    treated = treated[
        treated.pts_last4.notna()
        & (treated.baseline_n >= MIN_BASELINE_GAMES)
        & (treated.n_season - treated.pos >= MIN_POST)
    ]
    pairs = pick_controls(cg, treated)
    t_post = post_mean(cg, treated.index, 0, WINDOW - 1, outcome)
    c_post = post_mean(cg, pairs.control_idx.unique(), 0, WINDOW - 1, outcome)
    if verbose:
        print(f"Değişiklik: {n_all}, analize uygun: {len(treated)}, kontrol anı: {len(pairs)}")
    return cg, treated, pairs, t_post, c_post


def main(processed_dir: str, fig_dir: str) -> None:
    d, figs = Path(processed_dir), Path(fig_dir)
    cg = pd.read_csv(d / "club_games.csv", parse_dates=["date"])
    changes = pd.read_csv(d / "changes.csv")
    cg = add_features(cg)  # club_games.csv build_spells'ten spell_id ile geliyor

    # Tedavi satırları: değişikliğin başladığı spell'in ilk maçı
    treated = cg.loc[cg.groupby("spell_id").head(1).index]
    treated = treated[treated.spell_id.isin(changes.start_spell_id)]
    n_all = len(treated)
    treated = treated[
        treated.pts_last4.notna()
        & (treated.baseline_n >= MIN_BASELINE_GAMES)
        & (treated.n_season - treated.pos >= MIN_POST)
    ]
    print(f"Değişiklik: {n_all}, analize uygun (yeterli önceki/sonraki maç): {len(treated)}")

    pairs = pick_controls(cg, treated)
    print(f"Eşleşen değişiklik: {pairs.event_idx.nunique()}, kontrol anı: {len(pairs)}\n")

    # Denge kontrolü: eşleştirme sonrası gruplar önceden benziyor mu?
    ctrl = cg.loc[pairs.control_idx]
    bal = pd.DataFrame({
        "Değişiklik yapanlar": treated.loc[pairs.event_idx.unique(), ["pts_last4", "baseline_ppg", "pos"]].mean(),
        "Kontrol": ctrl[["pts_last4", "baseline_ppg", "pos"]].mean(),
    }).round(2)
    bal.index = ["Son 4 maç puanı", "Normal seviye (PPG)", "Sezon içi maç no"]
    print("Denge tablosu:\n" + bal.to_string() + "\n")

    t_post = post_mean(cg, treated.index, 0, WINDOW - 1)
    c_post = post_mean(cg, pairs.control_idx.unique(), 0, WINDOW - 1)

    rows = []
    for lg in [None] + list(LEAGUE_NAMES):
        p = pairs if lg is None else pairs[pairs.event_idx.map(treated.league) == lg]
        if p.empty:
            continue
        est, lo, hi, n = effect(t_post, c_post, p)
        ev = p.event_idx.unique()
        cm = p.assign(cp=p.control_idx.map(c_post)).groupby("event_idx")["cp"].mean()
        rows.append({
            "Lig": "Tümü" if lg is None else LEAGUE_NAMES[lg],
            "n": n,
            "Değiştirenler sonraki 10": round(t_post.loc[ev].mean(), 2),
            "Kontrol sonraki 10": round(cm.mean(), 2),
            "Etki (puan/maç)": round(est, 2),
            "95% GA": f"[{lo:+.2f}, {hi:+.2f}]",
        })
    res = pd.DataFrame(rows)
    print(res.to_string(index=False))
    res.to_csv(d / "effect_by_league.csv", index=False)

    for lg, name in ((None, "tum_ligler"), ("TR1", "super_lig")):
        p = pairs if lg is None else pairs[pairs.event_idx.map(treated.league) == lg]
        ev = p.event_idx.unique()
        tw = windows(cg, ev, "treated")
        cw = windows(cg, p.control_idx.values, "control")
        label = "7 lig" if lg is None else "Süper Lig"
        plot(tw, cw, f"Hoca değişikliği vs. kontrol grubu — {label} ({len(ev)} değişiklik)",
             figs / f"event_study_control_{name}.png")
        label_en = "7 leagues" if lg is None else "Süper Lig"
        plot(tw, cw, f"Manager change vs. control group — {label_en} ({len(ev)} changes)",
             figs / f"event_study_control_{name}_en.png", lang="en")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
