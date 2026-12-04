import { useEffect, useState } from "react";
import { LEAGUE_ORDER, fmtDate, fmt, fmtSigned, lgName, locCap } from "./lib.js";
import { useT } from "./i18n.jsx";

let cache = null;
let pending = null;
export function prefetchSeason() {
  if (pending) return pending;
  pending = fetch(import.meta.env.BASE_URL + "data/season_2026_27.json")
    .then((r) => r.json())
    .then((j) => (cache = j));
  return pending;
}
function useSeason() {
  const [d, setD] = useState(cache);
  useEffect(() => {
    // önceden yüklenmiş olsa bile state'e aktar (yükleme render ile effect arasında bitebilir)
    if (d) return;
    let alive = true;
    prefetchSeason().then((j) => alive && setD(j));
    return () => {
      alive = false;
    };
  }, []);
  return d;
}

function PaceBars({ pace, lg, setLg }) {
  const t = useT();
  const max = Math.max(...LEAGUE_ORDER.map((id) => Math.max(pace[id].now, pace[id].histByCutoff)));
  return (
    <div className="pace">
      <div className="legend">
        <span>
          <span className="key-rect" style={{ background: "var(--s1)" }} /> {t("se.legendNow")}
        </span>
        <span>
          <span className="key-rect" style={{ background: "var(--axis)" }} /> {t("se.legendHist")}
        </span>
      </div>
      {LEAGUE_ORDER.map((id) => {
        const p = pace[id];
        return (
          <button type="button" key={id} className={"pace-row" + (id === lg ? " active" : "")} onClick={() => setLg(id)}>
            <span className="pace-name">{lgName(id)}</span>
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
  const t = useT();
  if (!h) return <div className="hist none">{t("se.histNone")}</div>;
  const v = mode === "elo" ? h.elo : h.raw;
  return <div className="hist">{t("se.hist", h.n, h.clubs.join(", "), fmtSigned(v), v >= 0 ? "pos" : "neg")}</div>;
}

function ChangeCard({ c, mode }) {
  const t = useT();
  return (
    <div className="sc-card">
      <div className="sc-top">
        <span className="sc-date">{c.date ? fmtDate(c.date) : t("se.noDate")}</span>
        {c.pos && <span className="sc-pos">{t("se.pos", c.pos)}</span>}
        {c.manner && <span className="sc-manner">{t.data(c.manner)}</span>}
      </div>
      <div className="sc-club">{c.club}</div>
      <div className="sc-coaches">
        <span className="muted">{c.out}</span> →{" "}
        {c.interim && (
          <span className="muted">
            ({c.interim}, {t("se.interim")}) →{" "}
          </span>
        )}
        <b>{c.new ?? t("se.tbd")}</b>
      </div>
      {c.new && <History h={c.history} mode={mode} />}
      {c.note && <div className="fine">{t.data(c.note)}</div>}
    </div>
  );
}

export function SeasonView({ lg, setLg, mode }) {
  const t = useT();
  const d = useSeason();
  if (!d) return <p className="fine" style={{ marginTop: 48 }}>{t("app.loading")}</p>;
  const p = d.pace[lg];
  const inSeason = d.changes.filter((c) => c.lg === lg && c.phase === "sezon").sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const summer = d.changes.filter((c) => c.lg === lg && c.phase === "yaz").sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  const ratio = p.histByCutoff ? p.now / p.histByCutoff : null;
  const tempo = ratio == null ? "" : ratio >= 1.25 ? t("se.fast") : ratio <= 0.75 ? t("se.slow") : t("se.normal");
  const withHist = inSeason.filter((c) => c.history);
  const firstTimers = inSeason.filter((c) => c.new && !c.history).length;
  const carousel = d.carousel.filter((c) => c.moves.some((m) => m.lg === lg)).slice(0, 8);
  const th = t("se.th");

  return (
    <>
      <header className="hero">
        <p className="eyebrow">{t("se.eyebrow", lgName(lg), d.season, fmtDate(d.asOf))}</p>
        <h1>{t("se.title")}</h1>
        <p className="lede" style={{ maxWidth: 760 }}>
          {t("se.lede")}
        </p>

        <div className="season-top">
          <div className="answer">
            <div className="answer-kicker">{t("se.kicker")}</div>
            <div className="answer-short">{tempo}</div>
            <p className="answer-long">
              {t("se.long", locCap(lg), p.now, fmt(p.histByCutoff), p.projection != null && p.now > 0 ? fmt(p.projection, 0) : null, fmt(p.histFull))}
            </p>
          </div>
          <div className="card">
            <p className="card-title">{t("se.paceTitle")}</p>
            <PaceBars pace={d.pace} lg={lg} setLg={setLg} />
          </div>
        </div>
      </header>

      <section>
        <h2>{t("se.listTitle", lgName(lg), inSeason.length)}</h2>
        <p className="section-lede">
          {t("se.listLede")}
          {withHist.length > 0 && t("se.listLede2", inSeason.filter((c) => c.new).length, withHist.length, firstTimers)}
        </p>
        {inSeason.length === 0 ? (
          <p className="fine">{t("se.empty")}</p>
        ) : (
          <div className="sc-grid">
            {inSeason.map((c, i) => (
              <ChangeCard key={i} c={c} mode={mode} />
            ))}
          </div>
        )}
        <div className="takeaway" style={{ marginTop: 16 }}>
          {t("se.takeaway")}
        </div>
      </section>

      {carousel.length > 0 && (
        <section>
          <h2>{t("se.carTitle")}</h2>
          <p className="section-lede">{t("se.carLede")}</p>
          <div className="sc-grid">
            {carousel.map((c) => (
              <div className="sc-card" key={c.name}>
                <div className="sc-club">{c.name}</div>
                {c.moves.map((m, i) => (
                  <div key={i} className="move">
                    <span className="muted">{m.date ? fmtDate(m.date) : "–"}</span>
                    <span>
                      {m.role === "out" ? t("se.left") : t("se.joined")} <b>{m.club}</b> <span className="muted">({lgName(m.lg)})</span>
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
            <h2 style={{ display: "inline" }}>{t("se.summer", summer.length)}</h2>
          </summary>
          <div className="table-scroll" style={{ marginTop: 12 }}>
            <table>
              <thead>
                <tr>
                  {th.map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summer.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <b>{c.club}</b>
                    </td>
                    <td>
                      {c.out} {c.manner && <span className="muted">· {t.data(c.manner)}</span>}
                    </td>
                    <td>
                      <b>{c.new}</b>
                    </td>
                    <td className="muted">{c.date ? fmtDate(c.date) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <p className="fine" style={{ marginTop: 32 }}>
        {t("se.source", fmtDate(d.asOf))}
      </p>
    </>
  );
}
