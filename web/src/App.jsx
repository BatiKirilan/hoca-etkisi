import { useMemo, useState } from "react";
import { ClubTimeline, EffectBar, EventStudyChart, ForestPlot, LeagueBars } from "./charts.jsx";
import { MODES, fmt, fmtSigned, isSig, seasonLabel, useData } from "./lib.js";

function Seg({ value, onChange, options, label }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center" }}>
      {label && <span className="seg-label">{label}</span>}
      <div className="seg" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function EffectTable({ rows, unit }) {
  return (
    <details className="table-view">
      <summary>Tablo olarak göster</summary>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Grup</th>
              <th className="num">n</th>
              <th className="num">Değiştirenler</th>
              <th className="num">Kontrol</th>
              <th className="num">Etki ({unit})</th>
              <th className="num">%95 GA</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id ?? r.label}>
                <td>{r.label}</td>
                <td className="num">{r.n}</td>
                <td className="num">{fmt(r.treated)}</td>
                <td className="num">{fmt(r.control)}</td>
                <td className="num">{fmtSigned(r.effect)}</td>
                <td className="num">
                  {fmtSigned(r.lo)} … {fmtSigned(r.hi)}
                </td>
                <td>{isSig(r) && <span className="badge sig">anlamlı</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function SigText({ row }) {
  return isSig(row) ? "istatistiksel olarak anlamlı" : "istatistiksel olarak anlamsız";
}

export default function App() {
  const { data, error } = useData();
  const [mode, setMode] = useState("elo");
  const [esLeague, setEsLeague] = useState("TR1");
  const [showControl, setShowControl] = useState(false);
  const [scope, setScope] = useState("ALL");
  const [season, setSeason] = useState(2024);
  const [clubId, setClubId] = useState(null);

  if (error) return <main><p style={{ marginTop: 48 }}>Veri yüklenemedi: {error}</p></main>;
  if (!data) return <main><p style={{ marginTop: 48, color: "var(--muted)" }}>Yükleniyor…</p></main>;

  const { overview, results, changes, clubs } = data;
  const R = results[mode];
  const M = MODES[mode];
  const tr = overview.leagues.find((l) => l.id === "TR1");
  const effAll = R.byLeague.find((r) => r.id === "ALL");
  const effTR = R.byLeague.find((r) => r.id === "TR1");
  const leagueName = (id) => (id === "ALL" ? "7 lig" : overview.leagues.find((l) => l.id === id)?.name);
  const club = clubs.find((c) => c.id === clubId) ?? clubs.find((c) => c.name === "Galatasaray") ?? clubs[0];

  const seasonRows = changes
    .filter((c) => c.season === season)
    .sort((a, b) => a.date.localeCompare(b.date));
  const seasonEff = R.bySeason.find((s) => s.season === season);

  return (
    <>
      <div className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <b>Hoca Etkisi</b> · futbol analitiği
          </div>
          <Seg
            label="Rakip gücü"
            value={mode}
            onChange={setMode}
            options={[
              { value: "raw", label: "Ham puan" },
              { value: "elo", label: "Elo düzeltmeli" },
            ]}
          />
        </div>
      </div>

      <main>
        <header className="hero">
          <p className="eyebrow">Süper Lig + Avrupa'nın 6 büyük ligi · 2012–2026 · {fmt(overview.totalChanges, 0)} sezon içi hoca değişikliği</p>
          <h1>Hoca değiştirmek gerçekten işe yarıyor mu?</h1>
          <p className="lede">
            Kötü giden takım hocasını gönderir, yeni hocayla puanlar yükselir. Ama hocasını <em>göndermeyen</em> takımlar da
            aynı şekilde toparlanıyorsa? Benzer kötü seriye girip hocasını tutan takımlarla karşılaştırdık.
          </p>
          <div className="tiles">
            <div className="tile hero-tile">
              <div className="tile-label">Süper Lig'de sezon başına hoca değişikliği</div>
              <div className="tile-value">{fmt(tr.perSeason, 1)}</div>
              <div className="tile-note">7 lig arasında en yüksek. Premier League: {fmt(overview.leagues.find((l) => l.id === "GB1").perSeason, 1)}</div>
            </div>
            <div className="tile">
              <div className="tile-label">Süper Lig: değişikliğin etkisi</div>
              <div className="tile-value">{fmtSigned(effTR.effect)}</div>
              <div className="tile-note">
                {M.effectUnit}, sonraki 10 maç · <SigText row={effTR} />
              </div>
            </div>
            <div className="tile">
              <div className="tile-label">7 lig toplamı: değişikliğin etkisi</div>
              <div className="tile-value">{fmtSigned(effAll.effect)}</div>
              <div className="tile-note">
                {M.effectUnit} · %95 GA {fmtSigned(effAll.lo)} … {fmtSigned(effAll.hi)}
              </div>
            </div>
          </div>
          <p className="card-sub" style={{ marginTop: 10 }}>
            Şu an gösterilen: <b>{M.short}</b>. {M.note} Üstteki düğmeyle değiştirebilirsin.
          </p>
        </header>

        <section>
          <h2>Süper Lig, Avrupa'da en çok hoca değiştiren lig</h2>
          <p className="section-lede">
            Sezon ortasında yapılan hoca değişikliklerinin sezon başına ortalaması. 3 maç veya daha kısa süren geçici hocalar ayrı bir değişiklik
            sayılmadı.
          </p>
          <div className="card">
            <LeagueBars leagues={overview.leagues} />
          </div>
        </section>

        <section>
          <h2>"Yeni hoca etkisi" aslında ortalamaya dönüş</h2>
          <p className="section-lede">
            Önce sadece hocasını değiştiren takımlara bak: puanlar değişiklikten hemen önce dibe vuruyor, sonra hızla toparlanıyor. Sonra
            <b> kontrol grubunu</b> aç: aynı ligde, son 4 maçta birebir aynı puanı toplamış, normal seviyesi ve sezon haftası benzer ama hocasını
            <b> tutmuş</b> takımlar. Her değişiklik 5 kontrol anıyla eşleştirildi.
          </p>
          <div className="card">
            <div className="filters">
              <select value={esLeague} onChange={(e) => setEsLeague(e.target.value)} aria-label="Lig">
                {["TR1", "ALL", "PO1", "GB1", "ES1", "IT1", "L1", "FR1"].map((id) => (
                  <option key={id} value={id}>
                    {leagueName(id)}
                  </option>
                ))}
              </select>
              <Seg
                value={showControl ? "on" : "off"}
                onChange={(v) => setShowControl(v === "on")}
                options={[
                  { value: "off", label: "Sadece değiştirenler" },
                  { value: "on", label: "Kontrol grubuyla" },
                ]}
              />
            </div>
            <div className="card-head">
              <div>
                <p className="card-title">
                  {leagueName(esLeague)}: {M.long}, değişiklikten önceki ve sonraki 10 maç
                </p>
                <p className="card-sub">{R.curves[esLeague].n} değişiklik · gölgeli alanlar %95 güven aralığı</p>
              </div>
            </div>
            <EventStudyChart curve={R.curves[esLeague]} mode={mode} showControl={showControl} />
          </div>
          {showControl ? (
            <div className="callout">
              Kontrol grubundaki takımlar da hocalarını göndermeden <b>aynı hızla</b> toparlanıyor. Kötü seri büyük ölçüde şans; seri bitince takım
              normal seviyesine dönüyor, hoca değişse de değişmese de.
            </div>
          ) : (
            <div className="callout">
              Bu grafik tek başına yanıltıcı:{" "}
              {mode === "raw"
                ? `"yeni hoca geldi, maç başı puan ${fmt(R.curves[esLeague].treated.find((d) => d.rel === -1).mean)}'ten ${fmt(R.curves[esLeague].treated.find((d) => d.rel === 0).mean)}'e çıktı"`
                : `"yeni hoca geldi, takım beklentinin ${fmt(-R.curves[esLeague].treated.find((d) => d.rel === -1).mean)} puan altından beklenti seviyesine çıktı"`}{" "}
              gibi görünüyor. Kontrol grubunu açıp karşılaştır.
            </div>
          )}
        </section>

        <section>
          <h2>Lig lig etki</h2>
          <p className="section-lede">
            Etki = değişiklikten sonraki 10 maçta, değiştirenlerin ortalaması eksi eşleşen kontrollerin ortalaması. Çizgi %95 güven aralığı; sıfırı
            kesiyorsa etki istatistiksel olarak sıfırdan ayırt edilemiyor. Mavi = anlamlı.
          </p>
          <div className="card">
            <ForestPlot rows={R.byLeague.map((r) => ({ ...r, label: r.name }))} unit={M.effectUnit} highlightId="TR1" domain={[-0.25, 0.3]} />
            <EffectTable rows={R.byLeague.map((r) => ({ ...r, label: r.name }))} unit={M.effectUnit} />
          </div>
          <div className="callout">
            Süper Lig'de etki maç başına <b>{fmtSigned(effTR.effect)}</b> puan, yani 10 maçta yaklaşık {fmtSigned(effTR.effect * 10, 1)} puan.
            Anlamlı ve belirgin olumlu etki görülen tek lig Bundesliga.
          </div>
        </section>

        <section>
          <h2>Peki ne zaman işe yarıyor?</h2>
          <p className="section-lede">
            Değişiklikleri koşullara göre ayırdık. Çok sayıda alt grup test edildiği için sınırda anlamlı sonuçları "işaret" olarak oku, kesin
            kanıt olarak değil. Süper Lig'de örnek az olduğu için güven aralıkları geniş.
          </p>
          <div className="filters">
            <Seg
              label="Kapsam"
              value={scope}
              onChange={setScope}
              options={[
                { value: "ALL", label: "7 lig" },
                { value: "TR1", label: "Süper Lig" },
              ]}
            />
          </div>
          {R.subgroups.map((q) => {
            const rows = q.groups.filter((g) => g.scope === scope);
            return (
              <div className="card" key={q.question}>
                <p className="card-title">{q.question}</p>
                <ForestPlot rows={rows} unit="puan/maç" labelWidth={250} domain={[-0.3, 0.3]} />
                <EffectTable rows={rows} unit="puan/maç" />
              </div>
            );
          })}
          <div className="callout">
            Rakip gücü düzeltmesinden sonra da duran iki işaret var: değişiklik <b>deneyimli bir hocayla</b> ve <b>geçici hoca olmadan, doğrudan</b>{" "}
            yapıldığında biraz daha iyi sonuç veriyor. "Güçlü takımda işe yarıyor" bulgusu ise Elo düzeltmesiyle kayboluyor, takım gücünden
            kaynaklanıyormuş.
          </div>
        </section>

        <section>
          <h2>Süper Lig, sezon sezon</h2>
          <p className="section-lede">
            Her sezonun ortalama etkisi ve o sezonun tüm değişiklikleri. Tek bir değişikliğin skoru çok gürültülüdür (10 maç az, şans payı
            büyük); "bu hoca şu kadar puan kazandırdı" diye değil, "benzer durumdaki takımlardan iyi/kötü gitti" diye oku.
          </p>
          <div className="card">
            <ForestPlot
              rows={R.bySeason.map((s) => ({ ...s, id: s.season, label: seasonLabel(s.season) }))}
              unit={M.effectUnit}
              labelWidth={80}
              highlightId={season}
            />
          </div>
          <div className="card">
            <div className="filters">
              <select value={season} onChange={(e) => setSeason(+e.target.value)} aria-label="Sezon">
                {R.bySeason.map((s) => (
                  <option key={s.season} value={s.season}>
                    {seasonLabel(s.season)} sezonu
                  </option>
                ))}
              </select>
              {seasonEff && (
                <span className="card-sub" style={{ margin: 0 }}>
                  {seasonEff.n} değişiklik · ortalama etki {fmtSigned(seasonEff.effect)} · %95 GA {fmtSigned(seasonEff.lo)} … {fmtSigned(seasonEff.hi)}
                </span>
              )}
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Kulüp</th>
                    <th>Giden → gelen</th>
                    <th className="num">Hafta</th>
                    <th className="num">Son 4 maç puanı</th>
                    <th className="num">Sonraki 10 maç</th>
                    <th className="num">Kontrol</th>
                    <th className="num">Etki</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {seasonRows.map((c) => (
                    <tr key={c.club_name + c.date}>
                      <td style={{ whiteSpace: "nowrap" }}>{new Date(c.date).toLocaleDateString("tr-TR")}</td>
                      <td>{c.club_name}</td>
                      <td>
                        {c.old_manager} → {c.interim_manager && <span style={{ color: "var(--muted)" }}>({c.interim_manager}) → </span>}
                        {c.new_manager}
                      </td>
                      <td className="num">{c.match_no}</td>
                      <td className="num">{c.pts_last4}</td>
                      <td className="num">{mode === "elo" ? fmtSigned(c.post_elo) : fmt(c.post_raw)}</td>
                      <td className="num">{mode === "elo" ? fmtSigned(c.control_elo) : fmt(c.control_raw)}</td>
                      <td className="num">
                        <b>{fmtSigned(c[`effect_${mode}`])}</b>
                      </td>
                      <td>
                        <EffectBar value={c[`effect_${mode}`]} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="card-sub">
              Sadece analize uygun değişiklikler listelenir: öncesinde ve sonrasında yeterli maç olanlar (en az 7 maç önce, 5 maç sonra). Etki
              birimi: {M.effectUnit}.
            </p>
          </div>
        </section>

        <section>
          <h2>Kulüp kulüp hoca dönemleri</h2>
          <p className="section-lede">
            Gri bantlar hoca dönemleri, çizgi son 10 maçın kayan ortalaması ({mode === "elo" ? "beklenenin üstünde puan" : "maç başına puan"}). Yaz
            araları boş bırakıldı.
          </p>
          <div className="card">
            <div className="filters">
              <select value={club.id} onChange={(e) => setClubId(+e.target.value)} aria-label="Kulüp">
                {[...clubs]
                  .sort((a, b) => a.name.localeCompare(b.name, "tr"))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              <span className="card-sub" style={{ margin: 0 }}>
                {club.games} Süper Lig maçı · {club.spells.filter((s) => !s.interim).length} kalıcı hoca dönemi
              </span>
            </div>
            <ClubTimeline club={club} mode={mode} />
            <details className="table-view">
              <summary>Hoca dönemlerini tablo olarak göster</summary>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Hoca</th>
                      <th>Başlangıç</th>
                      <th>Bitiş</th>
                      <th className="num">Maç</th>
                      <th className="num">Maç başı puan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {club.spells.map((s, i) => (
                      <tr key={i}>
                        <td>
                          {s.manager} {s.interim && <span className="badge">geçici</span>}
                        </td>
                        <td>{s.start}</td>
                        <td>{s.end}</td>
                        <td className="num">{s.games}</td>
                        <td className="num">{fmt(s.ppg)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </section>

        <section className="method">
          <h2>Yöntem ve sınırlamalar</h2>
          <h3>Nasıl yapıldı</h3>
          <ol>
            <li>
              <b>Veri:</b> Transfermarkt maç verisi (transfermarkt-datasets, 6 Temmuz 2026'ya kadar). Her maçta iki takımın hocasının adı var.
            </li>
            <li>
              <b>Hoca dönemleri:</b> Aynı kulüpte aynı hocayla art arda oynanan lig maçları. 3 veya daha az maç = geçici hoca.
            </li>
            <li>
              <b>Olay:</b> Sezon ortasında kalıcı bir hocanın gidişi. 7 ligde 1.139 olay; öncesinde ve sonrasında yeterli maç olan 954'ü analizde.
            </li>
            <li>
              <b>Kontrol grubu:</b> Aynı ligde, son 4 maçta birebir aynı puanı toplamış, normal seviyesi ve sezon haftası en yakın, son 10 maçtır
              hocası değişmemiş 5 takım-anı. Kontrol seçilirken geleceğe bakılmaz (bkz. aşağıdaki not).
            </li>
            <li>
              <b>Etki:</b> Sonraki 10 maçta değiştirenlerin ortalaması − eşleşen kontrollerin ortalaması. Güven aralıkları olay bazında bootstrap
              (2.000 tekrar).
            </li>
            <li>
              <b>Elo düzeltmesi:</b> 88.216 kulüp maçından (lig, kupa, Avrupa) kendi Elo modelimiz; her maç için rakip gücüne göre beklenen puan.
              Bahis oranları Türkiye'den erişilemediği için kullanılmadı. Farklı Elo ayarlarıyla (K = 10/20/30, ev avantajı 30/60/90) Süper Lig
              sonucu her seferinde sıfıra yakın kaldı.
            </li>
          </ol>
          <h3>Yolda yakalanan hata</h3>
          <p style={{ color: "var(--ink-2)" }}>
            İlk denemede kontrol grubu için "sonraki 10 maçta da hoca değişmesin" şartı vardı. Bu geleceğe göre seçimdir: hocasını tutabilen takımlar
            zaten sonradan iyi gidenlerdir. Bu yanlılık Süper Lig etkisini yapay olarak −0,17'ye çekiyordu. Şart sadece geçmişe bakacak şekilde
            düzeltildi.
          </p>
          <h3>Sınırlamalar</h3>
          <ul>
            <li>Tek bir değişikliğin etkisi çok gürültülü; sonuçlar grup ortalamaları olarak okunmalı.</li>
            <li>Kulüpler hocayı rastgele göndermez; eşleştirme gözlenen formu dengeler ama gözlenmeyen nedenleri (soyunma odası, sakatlıklar) değil.</li>
            <li>Elo sadece sonuçlara bakar; bahis oranlarındaki sakatlık ve kadro bilgisini içermez. 2012/13 Elo'nun oturma dönemidir.</li>
            <li>Çok sayıda alt grup test edildi; sınırda anlamlı sonuçların bir kısmı şans olabilir.</li>
            <li>Sadece sezon içi değişiklikler ve sonraki 10 maç incelendi; uzun vadeli etki (sezon sonu sıralama, sonraki sezon) kapsam dışı.</li>
          </ul>
        </section>

        <footer>
          Veri: Transfermarkt (transfermarkt-datasets). Analiz: Python (pandas, NumPy). Arayüz: React + D3. Kod ve veri hazırlama adımları
          GitHub reposunda.
        </footer>
      </main>
    </>
  );
}
