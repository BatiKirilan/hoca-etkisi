import { useMemo, useRef, useState } from "react";
import { SeasonView } from "./season.jsx";
import { ClubTimeline, EffectBar, EventStudyChart, ForestPlot, LeagueBars, StripPlot } from "./charts.jsx";
import {
  LEAGUE_ORDER, LEAGUE_SHORT, MODES, dateTR, loc, fmt, fmtSigned, isSig, meanSd, seasonLabel, useClubs, useData, verdict,
} from "./lib.js";

/* ---------- küçük UI parçaları ---------- */

function Seg({ value, onChange, options, label, small }) {
  return (
    <div className="seg-wrap">
      {label && <span className="seg-label">{label}</span>}
      <div className={"seg" + (small ? " small" : "")} role="group" aria-label={label}>
        {options.map((o) => (
          <button key={String(o.value)} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Verdict({ v }) {
  return <span className={`verdict ${v.tone}`}>{v.text}</span>;
}

const pts = (x, mode, d = 1) => (mode === "elo" ? fmtSigned(x, d) : fmt(x, d));

/* ---------- 1) Neden + cevap ---------- */

function answerLine(s, mode) {
  const sig = s.lo > 0 || s.hi < 0;
  const d = s.effect * 10;
  if (!sig) return { short: "Ortalamada hayır.", long: `Hocasını gönderen takımlar, aynı kötü seride hocasını tutanlardan sonraki 10 maçta anlamlı bir fark yaratmıyor (${fmtSigned(d)} puan${mode === "elo" ? ", rakip gücüne göre düzeltilmiş" : ""}).` };
  if (d > 0) return { short: "Evet, ama az.", long: `Hocasını gönderenler sonraki 10 maçta ortalama ${fmt(d)} puan daha fazla topluyor.` };
  return { short: "Hayır, tersine.", long: `Hocasını gönderenler sonraki 10 maçta ortalama ${fmt(-d)} puan daha az topluyor.` };
}

function Hero({ meta, lg, mode, setLg }) {
  const s = meta.modes[mode].summary[lg];
  const league = meta.leagues.find((l) => l.id === lg);
  const rank = [...meta.leagues].sort((a, b) => b.perSeason - a.perSeason).findIndex((l) => l.id === lg) + 1;
  const a = answerLine(s, mode);
  return (
    <header className="hero">
      <p className="eyebrow">
        {LEAGUE_SHORT[lg]} · 2012/13–2025/26 sezonları · veri {dateTR(meta.dataUntil)} tarihine kadar
      </p>
      <h1>Hocayı göndermek işe yarıyor mu?</h1>
      <div className="why-grid">
        <div className="why-text">
          <p className="lede">
            <b>{LEAGUE_SHORT[lg]}</b> her sezon ortalama <b>{fmt(league.perSeason)}</b> hocasını sezon ortasında gönderiyor
            {rank === 1 ? ", Avrupa'nın en büyük 7 ligi arasında açık ara en çok" : ` (7 lig arasında ${rank}.)`}. Kararın arkasındaki varsayım hep aynı:{" "}
            <i>yeni hoca gelir, takım toparlanır.</i>
          </p>
          <p className="lede">Bu varsayımı 14 sezonun ve {fmt(meta.totalChanges, 0)} hoca değişikliğinin verisiyle test ettim.</p>
        </div>
        <div className="card why-chart">
          <p className="card-title">Sezon başına sezon içi hoca değişikliği</p>
          <LeagueBars leagues={meta.leagues} selected={lg} onSelect={setLg} />
        </div>
      </div>

      <div className="answer">
        <div className="answer-kicker">Kısa cevap</div>
        <div className="answer-short">{a.short}</div>
        <p className="answer-long">{a.long}</p>
      </div>
      <div className="scoreboard">
        <div className="score">
          <div className="score-label">
            <span className="key-dot" style={{ background: "var(--s1)" }} /> Kötü seride <b>hocasını gönderenler</b>
          </div>
          <div className="score-value">{pts(s.treated * 10, mode)}</div>
          <div className="score-note">puan · sonraki 10 maçta{mode === "elo" ? ", beklentiye göre" : ""} · {s.n} değişiklik</div>
        </div>
        <div className="score-vs">vs</div>
        <div className="score">
          <div className="score-label">
            <span className="key-dot" style={{ background: "var(--s2)" }} /> Aynı seride <b>hocasını tutanlar</b>
          </div>
          <div className="score-value">{pts(s.control * 10, mode)}</div>
          <div className="score-note">puan · sonraki 10 maçta{mode === "elo" ? ", beklentiye göre" : ""} · {s.n * 5} kontrol</div>
        </div>
      </div>
      <a className="scroll-cue" href="#nasil">Bu cevaba nasıl ulaştım ↓</a>
    </header>
  );
}

/* ---------- 2) Simülatör ---------- */

const RES = { G: 3, B: 1, M: 0 };
const RES_NEXT = { M: "B", B: "G", G: "M" };

function Simulator({ meta, changes, kept, lg, mode }) {
  const [results, setResults] = useState(["M", "B", "M", "M"]);
  const [lvl, setLvl] = useState(1);
  const [phase, setPhase] = useState("any");
  const [exp, setExp] = useState("any");
  const [interim, setInterim] = useState("any");
  const [scope, setScope] = useState("league");

  const p4 = results.reduce((a, r) => a + RES[r], 0);
  const tooGood = p4 > meta.simMaxP4;
  const leagues = scope === "league" ? [lg] : LEAGUE_ORDER;
  const pRange = [Math.max(0, p4 - 1), p4 + 1];
  const phases = phase === "any" ? [0, 1, 2] : [phase];
  const key = mode === "elo" ? "elo" : "raw";

  const sim = useMemo(() => {
    if (tooGood) return null;
    const sacked = changes.filter(
      (c) =>
        leagues.includes(c.lg) && c.p4 >= pRange[0] && c.p4 <= pRange[1] && c.lvl === lvl && phases.includes(c.phase) &&
        (exp === "any" || c.exp === (exp === "yes")) && (interim === "any" || (c.interim != null) === (interim === "yes"))
    );
    let n = 0, s = 0, q = 0;
    const samples = [];
    for (const l of leagues)
      for (let p = pRange[0]; p <= pRange[1]; p++)
        for (const ph of phases) {
          const b = kept[`${l}|${p}|${lvl}|${ph}`];
          if (!b) continue;
          n += b.n;
          s += key === "elo" ? b.se : b.sr;
          q += key === "elo" ? b.qe : b.qr;
          if (b.s) samples.push(...b.s.slice(0, scope === "league" ? 8 : 3).map((x) => ({ x, l })));
        }
    const keptMean = n ? s / n : null;
    const keptVar = n > 1 ? (q - (s * s) / n) / (n - 1) : 0;
    const sv = meanSd(sacked.map((c) => c[`post_${key}`]));
    let lo = null, hi = null, diff = null;
    if (sv.n >= 3 && n >= 3) {
      diff = sv.mean - keptMean;
      const se = Math.sqrt(sv.var / sv.n + keptVar / n);
      lo = diff - 1.96 * se;
      hi = diff + 1.96 * se;
    }
    return { sacked, keptN: n, keptMean, samples, sv, diff, lo, hi };
  }, [changes, kept, lg, lvl, phase, exp, interim, scope, p4, key, tooGood]); // eslint-disable-line

  const groups = sim && [
    {
      key: "s", label: "Gönderdi", color: "var(--s1)", n: sim.sv.n, mean: sim.sv.mean == null ? null : sim.sv.mean * 10,
      points: sim.sacked.map((c) => ({
        v: c[`post_${key}`] * 10,
        title: `${c.club} · ${seasonLabel(c.season)}`,
        lines: [["Giden → gelen", `${c.old} → ${c.new}`], ["Tarih", dateTR(c.date)], ["Sonraki 10 maç", `${pts(c[`post_${key}`] * 10, mode)} puan`]],
      })),
    },
    {
      key: "k", label: "Tuttu", color: "var(--s2)", n: sim.keptN, mean: sim.keptMean == null ? null : sim.keptMean * 10,
      points: sim.samples.map(({ x }) => ({
        v: (key === "elo" ? x[5] : x[4]) * 10,
        title: `${x[0]} · ${seasonLabel(x[1])}`,
        lines: [["Hoca (tuttu)", x[3]], ["Tarih", dateTR(x[2])], ["Sonraki 10 maç", `${pts((key === "elo" ? x[5] : x[4]) * 10, mode)} puan`]],
      })),
    },
  ];
  const v = sim && verdict(sim.diff == null ? null : sim.diff * 10, sim.lo == null ? null : sim.lo * 10, sim.hi == null ? null : sim.hi * 10, mode);

  return (
    <section id="simulator">
      <h2>Başkan sen olsan? Hocayı gönder mi, tut mu?</h2>
      <p className="section-lede">Takımının durumunu seç. Geçmişte aynı durumdaki gerçek takımların ne yaptığını ve sonrasında ne olduğunu gör.</p>
      <div className="card sim">
        <div className="sim-controls">
          <div className="ctrl">
            <div className="ctrl-label">Son 4 maç (tıklayarak değiştir)</div>
            <div className="results">
              {results.map((r, i) => (
                <button
                  key={i}
                  className={`res res-${r}`}
                  onClick={() => setResults(results.map((x, j) => (j === i ? RES_NEXT[x] : x)))}
                  aria-label={`${i + 1}. maç: ${r === "G" ? "galibiyet" : r === "B" ? "beraberlik" : "mağlubiyet"}`}
                >
                  {r}
                </button>
              ))}
              <span className="res-sum">{p4} puan</span>
            </div>
          </div>
          <div className="ctrl">
            <div className="ctrl-label">Takımın normal seviyesi (bu seriden önce)</div>
            <Seg small value={lvl} onChange={setLvl} options={[{ value: 0, label: "Alt sıralar" }, { value: 1, label: "Orta sıralar" }, { value: 2, label: "Üst sıralar" }]} />
          </div>
          <div className="ctrl">
            <div className="ctrl-label">Sezonun hangi dönemi?</div>
            <Seg small value={phase} onChange={setPhase} options={[{ value: "any", label: "Fark etmez" }, { value: 0, label: "İlk 1/3" }, { value: 1, label: "Orta" }, { value: 2, label: "Son 1/3" }]} />
          </div>
          <div className="ctrl">
            <div className="ctrl-label">Gelecek hoca</div>
            <div className="row-gap">
              <Seg small value={exp} onChange={setExp} options={[{ value: "any", label: "Fark etmez" }, { value: "yes", label: "Deneyimli" }, { value: "no", label: "İlk kez" }]} />
              <Seg small value={interim} onChange={setInterim} options={[{ value: "any", label: "Fark etmez" }, { value: "no", label: "Doğrudan" }, { value: "yes", label: "Önce geçici" }]} />
            </div>
          </div>
          <div className="ctrl">
            <div className="ctrl-label">Hangi liglerden örnek?</div>
            <Seg small value={scope} onChange={setScope} options={[{ value: "league", label: LEAGUE_SHORT[lg] }, { value: "all", label: "7 lig" }]} />
          </div>
        </div>

        {tooGood ? (
          <div className="sim-empty">Son 4 maçta {p4} puan almış bir takım hocasını pek göndermez 🙂 Birkaç maçı mağlubiyete çevir.</div>
        ) : (
          <div className="sim-out">
            <div className="sim-answer">
              <div className="sim-num">
                <span className="key-dot" style={{ background: "var(--s1)" }} /> Gönderenler
                <b>{sim.sv.n ? pts(sim.sv.mean * 10, mode) : "–"}</b>
                <span>puan · {sim.sv.n} takım</span>
              </div>
              <div className="sim-num">
                <span className="key-dot" style={{ background: "var(--s2)" }} /> Tutanlar
                <b>{sim.keptN ? pts(sim.keptMean * 10, mode) : "–"}</b>
                <span>puan · {sim.keptN} durum</span>
              </div>
              <div className="sim-verdict">
                <Verdict v={v} />
                {sim.sv.n > 0 && sim.sv.n < 10 && <div className="warn">Az vaka var ({sim.sv.n}); sonucu temkinli oku ya da "7 lig"i seç.</div>}
              </div>
            </div>
            <StripPlot groups={groups} mode={mode} />
            <p className="fine">
              Benzer durum: son 4 maçta {pRange[0]}–{pRange[1]} puan, aynı seviye{phase !== "any" ? ", aynı sezon dönemi" : ""}. "Tuttu" grubunda bir kısmı gösteriliyor; ortalama hepsinden. Noktaların üstüne gel.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- 2) Cevaba nasıl ulaştım (analizler) ---------- */

function Step({ n, title, children }) {
  return (
    <div className="step">
      <div className="step-n">{n}</div>
      <div className="step-body">
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

function Story({ meta, lg, mode }) {
  const M = meta.modes[mode];
  const curve = M.curves[lg];
  const dip = curve.treated.find((d) => d.rel === -1)?.mean;
  const first = curve.treated.find((d) => d.rel === 0)?.mean;
  const leagueRows = LEAGUE_ORDER.map((id) => ({ ...M.summary[id], id, label: LEAGUE_SHORT[id] }));
  const sigLeagues = leagueRows.filter((r) => r.lo > 0).map((r) => r.label);
  const raw = meta.modes.raw.summary, elo = meta.modes.elo.summary;
  const when = M.subgroups.ALL.filter((g) => g.q === "Yeni hocanın deneyimi" || g.q === "Geçici hoca var mı?").map((g) => ({
    ...g,
    label:
      g.label.startsWith("deneyimli") ? "Deneyimli hoca geldi" :
      g.label.startsWith("ilk kez") ? "Bu liglerde ilk görevi" :
      g.label.startsWith("doğrudan") ? "Doğrudan kalıcı hoca" : "Önce geçici hoca",
  }));
  return (
    <section id="nasil" className="story">
      <h2>Bu cevaba nasıl ulaştım?</h2>

      <Step n="1" title="İlk bakış: hoca gidince puanlar gerçekten yükseliyor">
        <p className="step-text">
          {loc(lg)} hoca gönderilmeden önceki son maçta takımlar maç başına ortalama {mode === "elo" ? fmtSigned(dip, 2) : fmt(dip, 2)} puan alıyor.
          Yeni hocanın ilk maçında bu {mode === "elo" ? fmtSigned(first, 2) : fmt(first, 2)}'e çıkıyor. "Yeni hoca etkisi" bu.
        </p>
        <div className="card">
          <EventStudyChart curve={curve} mode={mode} showControl={false} />
        </div>
      </Step>

      <Step n="2" title="Adil karşılaştırma: hocasını tutanlar da aynı hızla toparlanıyor">
        <p className="step-text">
          Kötü seri büyük ölçüde şanstır; seri bitince takım zaten normal seviyesine döner. Bunu ayırmak için her hoca değişikliğini,{" "}
          <b>aynı durumda olup hocasını tutan 5 takımla</b> karşılaştırdım:
        </p>
        <div className="match-chips">
          <span>aynı lig</span>
          <span>son 4 maçta aynı puan</span>
          <span>benzer takım seviyesi</span>
          <span>sezonun benzer haftası</span>
        </div>
        <div className="card">
          <EventStudyChart curve={curve} mode={mode} showControl={true} />
        </div>
        <p className="step-text">İki çizgi değişiklikten sonra üst üste biniyor: puanlardaki yükselişi hoca değil, ortalamaya dönüş getiriyor.</p>
      </Step>

      <Step n="3" title="7 ligde de sonuç aynı mı?">
        <p className="step-text">
          Her ligde, hocasını gönderenlerin sonraki 10 maçta tutanlardan kaç puan fazla topladığı. Çizgi %95 güven aralığı; sıfırı kesiyorsa fark
          şanstan ayırt edilemiyor. {sigLeagues.length ? <>Anlamlı bir olumlu etki görülen tek lig: <b>{sigLeagues.join(", ")}</b>.</> : "Hiçbir ligde anlamlı bir fark yok."}
        </p>
        <div className="card">
          <ForestPlot rows={leagueRows} labelWidth={130} domain={[-0.3, 0.3]} highlight={lg} />
        </div>
      </Step>

      <Step n="4" title="Rakip gücü hesaba katılınca da değişmiyor">
        <p className="step-text">
          Yeni hoca kolay bir fikstüre denk gelmiş olabilir. 88 bin maçtan kurduğum Elo modeliyle her maçın beklenen puanını hesapladım ve rakip gücünü
          düzelttim (üstteki "Rakip gücüne göre düzelt" anahtarı).
        </p>
        <div className="compare-grid">
          {[lg, "ALL"].map((id) => (
            <div className="card compare" key={id}>
              <p className="card-title">{LEAGUE_SHORT[id]}</p>
              <div className="compare-row">
                <span>Ham puan</span>
                <b>{fmtSigned(raw[id].effect * 10)}</b>
                <span className="muted">{isSig(raw[id]) ? "anlamlı" : "anlamsız"}</span>
              </div>
              <div className="compare-row">
                <span>Rakip gücü düzeltilmiş</span>
                <b>{fmtSigned(elo[id].effect * 10)}</b>
                <span className="muted">{isSig(elo[id]) ? "anlamlı" : "anlamsız"}</span>
              </div>
            </div>
          ))}
        </div>
        <p className="fine">Sayılar: hocayı göndermenin sonraki 10 maçta getirdiği fark (puan).</p>
      </Step>

      <Step n="5" title="Peki hiç mi işe yaramıyor? Ne zaman biraz daha iyi?">
        <p className="step-text">
          7 ligin tamamına bakınca zayıf ama tutarlı iki işaret var: değişiklik <b>deneyimli bir hocayla</b> ve <b>geçici hoca olmadan, doğrudan</b>{" "}
          yapıldığında biraz daha iyi sonuç veriyor. Fark küçük (10 maçta yarım puan civarı).
        </p>
        <div className="card">
          <ForestPlot rows={when} labelWidth={190} domain={[-0.3, 0.3]} />
        </div>
      </Step>

      <div className="conclusion">
        <p className="card-title">Özetle</p>
        <ul>
          <li>Sezon ortasında hoca değiştirmek, ortalamada sonraki 10 maçta fark yaratmıyor. "Yeni hoca etkisi" büyük ölçüde ortalamaya dönüş.</li>
          <li>Süper Lig Avrupa'da en çok hoca değiştiren lig, ama bundan bir kazanç sağlamıyor.</li>
          <li>Değişiklik yapılacaksa: deneyimli bir hoca, geçici hoca dönemi olmadan.</li>
        </ul>
      </div>
    </section>
  );
}

/* ---------- 4) En iyi / en kötü değişiklikler ---------- */

function ChangeRow({ c, mode, onClick, rank }) {
  const key = mode === "elo" ? "elo" : "raw";
  const e10 = c[`eff_${key}`] * 10;
  return (
    <button className="change-row" onClick={onClick}>
      <span className="rank">{rank}</span>
      <span className="change-main">
        <b>{c.club}</b> <span className="muted">· {seasonLabel(c.season)}</span>
        <span className="change-coaches">
          {c.old} → {c.interim ? <span className="muted">({c.interim}) → </span> : null}
          <b>{c.new}</b>
        </span>
      </span>
      <span className="change-num">
        <b className={e10 >= 0 ? "pos" : "neg"}>{fmtSigned(e10)}</b>
        <span className="muted">puan</span>
      </span>
    </button>
  );
}

function BestWorst({ changes, lg, mode, onPick }) {
  const key = mode === "elo" ? "elo" : "raw";
  const list = changes.filter((c) => c.lg === lg);
  const sorted = [...list].sort((a, b) => b[`eff_${key}`] - a[`eff_${key}`]);
  const best = sorted.slice(0, 8);
  const worst = sorted.slice(-8).reverse();
  return (
    <section>
      <h2>{LEAGUE_SHORT[lg]}: en iyi ve en kötü hoca değişiklikleri</h2>
      <p className="section-lede">
        Sayı: yeni hocayla ilk 10 maçta, aynı kötü seride hocasını tutan takımlara göre kaç puan fazla/az toplandı. Satıra tıkla, kulübün grafiğinde gör.
      </p>
      <div className="two-col">
        <div className="card">
          <p className="card-title">👍 En çok işe yarayanlar</p>
          {best.map((c, i) => (
            <ChangeRow key={c.club + c.date} c={c} mode={mode} rank={i + 1} onClick={() => onPick(c)} />
          ))}
        </div>
        <div className="card">
          <p className="card-title">👎 Ters tepenler</p>
          {worst.map((c, i) => (
            <ChangeRow key={c.club + c.date} c={c} mode={mode} rank={i + 1} onClick={() => onPick(c)} />
          ))}
        </div>
      </div>
      <p className="fine">Tek bir değişikliğin sonucu şansa çok açıktır (10 maç az). Bu liste hikâye için; genel sonuç için en üstteki ortalamaya bak.</p>
    </section>
  );
}

/* ---------- 5) İtfaiyeci hocalar ---------- */

function Coaches({ changes, lg, mode }) {
  const [scope, setScope] = useState("league");
  const [sort, setSort] = useState("n");
  const key = mode === "elo" ? "elo" : "raw";
  const rows = useMemo(() => {
    const m = new Map();
    for (const c of changes) {
      if (scope === "league" && c.lg !== lg) continue;
      if (!m.has(c.new)) m.set(c.new, { name: c.new, list: [] });
      m.get(c.new).list.push(c);
    }
    return [...m.values()]
      .filter((r) => r.list.length >= 2)
      .map((r) => ({
        ...r,
        n: r.list.length,
        post: (r.list.reduce((a, c) => a + c[`post_${key}`], 0) / r.list.length) * 10,
        eff: (r.list.reduce((a, c) => a + c[`eff_${key}`], 0) / r.list.length) * 10,
      }))
      .sort((a, b) => (sort === "n" ? b.n - a.n || b.eff - a.eff : sort === "best" ? b.eff - a.eff : a.eff - b.eff))
      .slice(0, 15);
  }, [changes, lg, scope, sort, key]);
  return (
    <section>
      <h2>İtfaiyeci hocalar</h2>
      <p className="section-lede">Sezon ortasında yangına en az iki kez çağrılan hocalar. "Fark": benzer durumda hocasını tutan takımlara göre, 10 maçta ortalama kaç puan fazla/az.</p>
      <div className="filters">
        <Seg small value={scope} onChange={setScope} options={[{ value: "league", label: LEAGUE_SHORT[lg] }, { value: "all", label: "7 lig" }]} />
        <Seg small value={sort} onChange={setSort} options={[{ value: "n", label: "En çok çağrılan" }, { value: "best", label: "En başarılı" }, { value: "worst", label: "En başarısız" }]} />
      </div>
      <div className="card">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Hoca</th>
                <th className="num">Kaç kez</th>
                <th>Kulüpler</th>
                <th className="num">İlk 10 maç</th>
                <th className="num">Fark</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td>
                    <b>{r.name}</b>
                  </td>
                  <td className="num">{r.n}</td>
                  <td className="clubs-cell">
                    {(() => {
                      const cl = [...new Set(r.list.map((c) => c.club))];
                      return cl.slice(0, 3).join(", ") + (cl.length > 3 ? ` +${cl.length - 3}` : "");
                    })()}
                  </td>
                  <td className="num">{pts(r.post, mode)}</td>
                  <td className="num">
                    <b>{fmtSigned(r.eff)}</b>
                  </td>
                  <td>
                    <EffectBar value={r.eff} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="fine">Bu ligde iki kez sezon ortasında göreve gelen hoca yok.</p>}
      </div>
    </section>
  );
}

/* ---------- 6) Kulüp karnesi + zaman çizelgesi ---------- */

function Clubs({ meta, changes, allChanges, lg, mode, clubId, setClubId, highlightDate, clubsRef }) {
  const [sort, setSort] = useState("rate");
  const timelines = useClubs(lg);
  const key = mode === "elo" ? "elo" : "raw";
  const rows = useMemo(() => {
    return meta.clubs
      .filter((c) => c.lg === lg && c.seasons >= 3)
      .map((c) => {
        const list = changes.filter((x) => x.lg === lg && x.clubId === c.id);
        const eff = list.length ? (list.reduce((a, x) => a + x[`eff_${key}`], 0) / list.length) * 10 : null;
        return { ...c, rate: c.changes / c.seasons, list, eff };
      })
      .sort((a, b) => (sort === "rate" ? b.rate - a.rate : sort === "best" ? (b.eff ?? -99) - (a.eff ?? -99) : (a.eff ?? 99) - (b.eff ?? 99)));
  }, [meta, changes, lg, sort, key]);
  const selId = clubId ?? rows[0]?.id;
  const sel = rows.find((r) => r.id === selId) ?? meta.clubs.find((c) => c.lg === lg && c.id === selId);
  const timeline = timelines?.find((c) => c.id === selId);
  const selChanges = changes.filter((x) => x.lg === lg && x.clubId === selId);
  const effByDate = new Map(selChanges.map((c) => [c.date, c]));
  const selAll = allChanges.filter((x) => x.lg === lg && x.clubId === selId).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <section ref={clubsRef}>
      <h2>Kulüp karnesi</h2>
      <p className="section-lede">{loc(lg)} en az 3 sezon oynamış kulüpler. Bir kulübe tıkla, 14 yılın hoca dönemlerini gör.</p>
      <div className="filters">
        <Seg small value={sort} onChange={setSort} options={[{ value: "rate", label: "En sık hoca değiştiren" }, { value: "best", label: "Değişiklikten en çok kazanan" }, { value: "worst", label: "En çok kaybeden" }]} />
      </div>
      <div className="clubs-grid">
        <div className="card club-list">
          <div className="club-legend muted">
            <span>Kulüp</span>
            <span>değişiklik/sezon</span>
            <span>ort. fark</span>
          </div>
          {rows.map((r) => (
            <button key={r.id} className={"club-row" + (r.id === selId ? " active" : "")} onClick={() => setClubId(r.id)}>
              <span className="club-name">{r.name}</span>
              <span className="club-stat">
                <b>{fmt(r.rate)}</b>
              </span>
              <span className="club-stat">{r.eff == null ? <span className="muted">–</span> : <b className={r.eff >= 0 ? "pos" : "neg"}>{fmtSigned(r.eff)}</b>}</span>
            </button>
          ))}
        </div>
        <div className="card">
          {sel && (
            <div className="card-head">
              <div>
                <p className="card-title" style={{ fontSize: 18 }}>{sel.name}</p>
                <p className="card-sub">
                  {sel.seasons} sezon · {sel.changes} sezon içi hoca değişikliği ({selChanges.length} tanesi analizde)
                </p>
              </div>
            </div>
          )}
          {timeline ? (
            <ClubTimeline club={timeline} mode={mode} highlightDates={highlightDate ? [highlightDate] : []} />
          ) : (
            <p className="fine">Yükleniyor…</p>
          )}
          <p className="fine">Gri bantlar hoca dönemleri. Çizgi: son 10 maçın maç başı {mode === "elo" ? "beklentiye göre puanı" : "puanı"}.</p>
          {selAll.length > 0 && (
            <div className="mini-changes">
              <div className="mini-head muted">
                Tüm sezon içi hoca değişiklikleri ({selAll.length}) · fark: sonraki 10 maçta, hocasını tutan benzer takımlara göre
              </div>
              {selAll.map((x) => {
                const c = effByDate.get(x.date);
                return (
                  <div key={x.date} className={"mini-change" + (x.date === highlightDate ? " hl" : "")}>
                    <span className="muted">{dateTR(x.date)}</span>
                    <span>
                      {x.old} → {x.interim ? <span className="muted">({x.interim}) → </span> : null}
                      <b>{x.new}</b>
                      {!x.a && <span className="why"> analiz dışı: {x.why}</span>}
                    </span>
                    {c ? <b className={c[`eff_${key}`] >= 0 ? "pos" : "neg"}>{fmtSigned(c[`eff_${key}`] * 10)}</b> : <span className="muted">–</span>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------- 8) Yöntem (katlanır) ---------- */

function Method({ meta, lg, mode }) {
  const [scope, setScope] = useState("ALL");
  const groups = meta.modes[mode].subgroups[scope === "ALL" ? "ALL" : lg];
  const qs = [...new Set(groups.map((g) => g.q))];
  return (
    <section className="method">
      <details>
        <summary>
          <h2 style={{ display: "inline" }}>Yöntem, alt gruplar ve sınırlamalar</h2>
        </summary>
        <div className="method-body">
          <ol>
            <li><b>Veri:</b> Transfermarkt maç verisi (transfermarkt-datasets, CC0), 2012–2026, 7 lig. Her maçta iki takımın hocası var.</li>
            <li><b>Değişiklik:</b> Sezon ortasında kalıcı bir hocanın gidişi. 3 maç veya daha kısa süren hocalar geçici sayıldı. {meta.totalChanges} değişikliğin {meta.analyzed}'i analizde (öncesi ve sonrası yeterli maç olanlar).</li>
            <li><b>Kontrol grubu:</b> Her değişiklik için aynı ligde, son 4 maçta aynı puanı almış, normal seviyesi ve sezon haftası benzer, hocasını <i>tutmuş</i> 5 takım.</li>
            <li><b>Etki:</b> Sonraki 10 maçta gönderenler − tutanlar. %95 aralıklar bootstrap ile.</li>
            <li><b>Rakip gücü:</b> Bahis oranları Türkiye'den erişilemediği için 88 bin maçtan kendi Elo modelim; her maç için beklenen puan. Farklı Elo ayarlarında sonuç değişmiyor.</li>
            <li><b>Yakalanan hata:</b> İlk sürümde kontrol takımları "sonradan da hocasını tutanlar" arasından seçiliyordu; bu geleceğe bakmaktır ve Süper Lig sonucunu yapay olarak −1,7 puana çekiyordu. Düzeltildi.</li>
          </ol>
          <div className="filters">
            <Seg small value={scope} onChange={setScope} options={[{ value: "ALL", label: "7 lig" }, { value: "LG", label: LEAGUE_SHORT[lg] }]} />
          </div>
          <div className="two-col">
            {qs.map((q) => (
              <div className="card" key={q}>
                <p className="card-title">{q}</p>
                <ForestPlot rows={groups.filter((g) => g.q === q)} labelWidth={200} />
              </div>
            ))}
          </div>
          <h3>Sınırlamalar</h3>
          <ul>
            <li>Tek bir değişikliğin sonucu çok gürültülü; ortalamalar anlamlı.</li>
            <li>Eşleştirme formu dengeler, gözlenmeyen nedenleri (soyunma odası, sakatlık) dengeleyemez.</li>
            <li>Elo, bahis oranlarındaki kadro/sakatlık bilgisini içermez.</li>
            <li>Çok sayıda alt grup test edildi; sınırda sonuçlar şans olabilir.</li>
          </ul>
        </div>
      </details>
    </section>
  );
}

/* ---------- Sayfa ---------- */

export default function App() {
  const { data, error } = useData();
  const [lg, setLgRaw] = useState("TR1");
  const [mode, setMode] = useState("raw");
  const [view, setView] = useState(() => (location.hash === "#bu-sezon" ? "season" : "analysis"));
  const [clubId, setClubId] = useState(null);
  const [highlightDate, setHighlightDate] = useState(null);
  const clubsRef = useRef(null);
  const setLg = (x) => {
    setLgRaw(x);
    setClubId(null);
    setHighlightDate(null);
  };

  if (error) return <main><p style={{ marginTop: 48 }}>Veri yüklenemedi: {error}</p></main>;
  if (!data) return <main><p style={{ marginTop: 48, color: "var(--muted)" }}>Yükleniyor…</p></main>;
  const { meta, changes, kept, allChanges } = data;

  const pick = (c) => {
    setClubId(c.clubId);
    setHighlightDate(c.date);
    clubsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <div className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <b>Hoca Etkisi</b>
          </div>
          <div className="view-tabs" role="tablist" aria-label="Bölüm">
            {[
              ["analysis", "Analiz 2012–26"],
              ["season", "Bu sezon 26/27"],
            ].map(([v, label]) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => {
                  setView(v);
                  history.replaceState(null, "", v === "season" ? "#bu-sezon" : "#");
                  window.scrollTo({ top: 0 });
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="league-chips" role="group" aria-label="Lig">
            {LEAGUE_ORDER.map((id) => (
              <button key={id} aria-pressed={lg === id} onClick={() => setLg(id)}>
                {LEAGUE_SHORT[id]}
              </button>
            ))}
          </div>
          <label className="switch" title={MODES.elo.note}>
            <input type="checkbox" checked={mode === "elo"} onChange={(e) => setMode(e.target.checked ? "elo" : "raw")} />
            <span className="switch-track" />
            <span className="switch-text">Rakip gücüne göre düzelt</span>
            <span className="switch-short">Elo</span>
          </label>
        </div>
      </div>
      <main>
        {view === "season" ? (
          <SeasonView lg={lg} setLg={setLg} mode={mode} />
        ) : (
          <>
        <Hero meta={meta} lg={lg} mode={mode} setLg={setLg} />
        <Story meta={meta} lg={lg} mode={mode} />
        <div className="explore-head" id="kesfet">
          <p className="eyebrow">Kendin keşfet</p>
          <h2>Simülatör, isimler ve kulüpler</h2>
        </div>
        <Simulator key={lg} meta={meta} changes={changes} kept={kept} lg={lg} mode={mode} />
        <BestWorst changes={changes} lg={lg} mode={mode} onPick={pick} />
        <Coaches changes={changes} lg={lg} mode={mode} />
        <Clubs
          meta={meta}
          changes={changes}
          allChanges={allChanges}
          lg={lg}
          mode={mode}
          clubId={clubId}
          setClubId={(id) => {
            setClubId(id);
            setHighlightDate(null);
          }}
          highlightDate={highlightDate}
          clubsRef={clubsRef}
        />
        <Method meta={meta} lg={lg} mode={mode} />
          </>
        )}
        <footer>
          Veri: Transfermarkt (transfermarkt-datasets, CC0) · Analiz: Python · Arayüz: React + D3 ·{" "}
          <a href="https://github.com/BatiKirilan/hoca-etkisi">GitHub</a>
        </footer>
      </main>
    </>
  );
}
