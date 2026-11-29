import { useEffect, useState } from "react";
import { LEAGUE_ORDER, LEAGUE_SHORT, dateTR, fmt, fmtSigned, loc } from "./lib.js";

let cache = null;
function useSeason() {
  const [d, setD] = useState(cache);
  useEffect(() => {
    if (cache) return;
    fetch(import.meta.env.BASE_URL + "data/season_2026_27.json")
      .then((r) => r.json())
      .then((j) => {
        cache = j;
        setD(j);
      });
  }, []);
  return d;
}

function PaceBars({ pace, lg, setLg }) {
  const max = Math.max(...LEAGUE_ORDER.map((id) => Math.max(pace[id].now, pace[id].histByCutoff)));
  return (
    <div className="pace">
      <div className="legend">
        <span>
          <span className="key-rect" style={{ background: "var(--s1)" }} /> Bu sezon (şu ana kadar)
        </span>
        <span>
          <span className="key-rect" style={{ background: "var(--axis)" }} /> Son 14 sezonda aynı tarihe kadar ortalama
        </span>
      </div>
      {LEAGUE_ORDER.map((id) => {
        const p = pace[id];
        return (
          <button key={id} className={"pace-row" + (id === lg ? " active" : "")} onClick={() => setLg(id)}>
            <span className="pace-name">{LEAGUE_SHORT[id]}</span>
            <span className="pace-bars">
              <span className="pbar now" style={{ width: `${(p.now / max) * 100}%` }} />
              <span className="pbar hist" style={{ width: `${(p.histByCutoff / max) * 100}%` }} />
            </span>
            <span className="pace-num">
              <b>{p.now}</b> <span className="muted">/ {fmt(p.histByCutoff)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function History({ h, mode }) {
  if (!h) return <div className="hist none">Bu 7 ligde daha önce sezon ortasında göreve gelmemiş</div>;
  const v = mode === "elo" ? h.elo : h.raw;
  return (
    <div className="hist">
      Geçmiş karnesi: 2012–2026 arası bu liglerde <b>{h.n} kez</b> sezon ortasında göreve geldi ({h.clubs.join(", ")}). Benzer durumda hocasını tutan
      takımlara göre ilk 10 maçta ortalama{" "}
      <b className={v >= 0 ? "pos" : "neg"}>
        {fmtSigned(v)} puan
      </b>
      .
    </div>
  );
}

function ChangeCard({ c, mode }) {
  return (
    <div className="sc-card">
      <div className="sc-top">
        <span className="sc-date">{c.date ? dateTR(c.date) : "tarih yok"}</span>
        {c.pos && <span className="sc-pos">{c.pos}. sıradayken</span>}
        {c.manner && <span className="sc-manner">{c.manner}</span>}
      </div>
      <div className="sc-club">{c.club}</div>
      <div className="sc-coaches">
        <span className="muted">{c.out}</span> → {c.interim && <span className="muted">({c.interim}, geçici) → </span>}
        <b>{c.new ?? "henüz belli değil"}</b>
      </div>
      {c.new && <History h={c.history} mode={mode} />}
      {c.note && <div className="fine">{c.note}</div>}
    </div>
  );
}

export function SeasonView({ lg, setLg, mode }) {
  const d = useSeason();
  if (!d) return <p className="fine" style={{ marginTop: 48 }}>Yükleniyor…</p>;
  const p = d.pace[lg];
  const inSeason = d.changes.filter((c) => c.lg === lg && c.phase === "sezon").sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const summer = d.changes.filter((c) => c.lg === lg && c.phase === "yaz").sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const ratio = p.histByCutoff ? p.now / p.histByCutoff : null;
  const tempo = ratio == null ? "" : ratio >= 1.25 ? "Normalden hızlı" : ratio <= 0.75 ? "Normalden yavaş" : "Normal hızda";
  const withHist = inSeason.filter((c) => c.history);
  const firstTimers = inSeason.filter((c) => c.new && !c.history).length;
  const carousel = d.carousel.filter((c) => c.moves.some((m) => m.lg === lg)).slice(0, 8);

  return (
    <>
      <header className="hero">
        <p className="eyebrow">
          {LEAGUE_SHORT[lg]} · {d.season} sezonu · {dateTR(d.asOf)} itibarıyla
        </p>
        <h1>Bu sezon: kim gitti, kim geldi?</h1>
        <p className="lede" style={{ maxWidth: 760 }}>
          Ana analizin verisi 2025/26 sezonunda bitiyor. Bu sekmede 2026/27'nin hoca değişikliklerini, geçmiş 14 sezonun verisiyle
          karşılaştırıyorum. Bu sezonun sonuçları henüz veride olmadığı için etki hesaplanmıyor.
        </p>

        <div className="season-top">
          <div className="answer">
            <div className="answer-kicker">Tempo</div>
            <div className="answer-short">{tempo}</div>
            <p className="answer-long">
              {loc(lg)} bu sezon şu ana kadar <b>{p.now}</b> sezon içi hoca değişikliği oldu. Son 14 sezonda aynı tarihe kadar ortalama{" "}
              <b>{fmt(p.histByCutoff)}</b>.{p.projection != null && p.now > 0 && <> Bu hızla sezon sonunda yaklaşık <b>{fmt(p.projection, 0)}</b> değişiklik olur (ortalama {fmt(p.histFull)}).</>}
            </p>
          </div>
          <div className="card">
            <p className="card-title">7 lig: bu sezonun hızı</p>
            <PaceBars pace={d.pace} lg={lg} setLg={setLg} />
          </div>
        </div>
      </header>

      <section>
        <h2>{LEAGUE_SHORT[lg]}: sezon içi değişiklikler ({inSeason.length})</h2>
        <p className="section-lede">
          En yeniden eskiye. Her yeni hoca için ana analizden geçmiş karnesi: daha önce sezon ortasında göreve geldiğinde, benzer durumda hocasını tutan
          takımlara göre ne yaptı?{withHist.length > 0 && <> Bu sezon gelen {inSeason.filter((c) => c.new).length} hocanın {withHist.length}'inin geçmiş karnesi var, {firstTimers}'i bu liglerde ilk kez sezon ortasında göreve geliyor.</>}
        </p>
        {inSeason.length === 0 ? (
          <p className="fine">Bu ligde henüz sezon içi hoca değişikliği yok.</p>
        ) : (
          <div className="sc-grid">
            {inSeason.map((c, i) => (
              <ChangeCard key={i} c={c} mode={mode} />
            ))}
          </div>
        )}
        <div className="takeaway" style={{ marginTop: 16 }}>
          <b>Ana analiz ne diyor?</b> Ortalamada hoca değişikliği sonraki 10 maçta fark yaratmıyor. Biraz daha iyi sonuç veren durum: deneyimli bir hocanın,
          geçici hoca dönemi olmadan doğrudan gelmesi. Bu sezonun değişikliklerinin etkisini, veri güncellenince aynı yöntemle ölçebiliriz.
        </div>
      </section>

      {carousel.length > 0 && (
        <section>
          <h2>Hoca karuseli</h2>
          <p className="section-lede">Bu sezon (yaz dahil) birden fazla değişiklikte adı geçen hocalar. Bir kulüpten ayrılıp başka birine gidenler zincir yaratıyor.</p>
          <div className="sc-grid">
            {carousel.map((c) => (
              <div className="sc-card" key={c.name}>
                <div className="sc-club">{c.name}</div>
                {c.moves.map((m, i) => (
                  <div key={i} className="move">
                    <span className="muted">{m.date ? dateTR(m.date) : "–"}</span>
                    <span>
                      {m.role === "out" ? "ayrıldı:" : "geldi:"} <b>{m.club}</b> <span className="muted">({LEAGUE_SHORT[m.lg]})</span>
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <details className="summer">
          <summary>
            <h2 style={{ display: "inline" }}>Yaz arası değişiklikler ({summer.length})</h2>
          </summary>
          <div className="table-scroll" style={{ marginTop: 12 }}>
            <table>
              <thead>
                <tr>
                  <th>Kulüp</th>
                  <th>Giden</th>
                  <th>Gelen</th>
                  <th>Ayrılış</th>
                </tr>
              </thead>
              <tbody>
                {summer.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <b>{c.club}</b>
                    </td>
                    <td>
                      {c.out} {c.manner && <span className="muted">· {c.manner}</span>}
                    </td>
                    <td>
                      <b>{c.new}</b>
                    </td>
                    <td className="muted">{c.date ? dateTR(c.date) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <p className="fine" style={{ marginTop: 32 }}>
        Kaynak: Wikipedia 2026–27 lig sayfalarının hoca değişiklikleri tabloları (Süper Lig için Türkçe sayfa), {dateTR(d.asOf)} itibarıyla, CC BY-SA 4.0. Eksik
        veya gecikmeli olabilir. Geçmiş karşılaştırmada tarih olarak yeni hocanın ilk maçı kullanıldığı için bu sezonun hızı hafifçe yüksek görünebilir.
      </p>
    </>
  );
}
