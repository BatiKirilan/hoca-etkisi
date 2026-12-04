import { useEffect, useMemo, useRef, useState } from "react";
import { SeasonView, prefetchSeason } from "./season.jsx";
import { ClubTimeline, EffectBar, EventStudyChart, ForestPlot, LeagueBars, StripPlot } from "./charts.jsx";
import {
  LEAGUE_ORDER, LANGS, fmtDate, lgName, loc, locCap, fmt, fmtSigned, meanSd, seasonLabel, setLang, useClubs, useData, verdict,
} from "./lib.js";
import { LANG_LABELS, LangProvider, initialLang, useT } from "./i18n.jsx";

/* ---------- küçük UI parçaları ---------- */

function Seg({ value, onChange, options, label, small }) {
  return (
    <div className="seg-wrap">
      {label && <span className="seg-label">{label}</span>}
      <div className={"seg" + (small ? " small" : "")} role="group" aria-label={label}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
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

function answerLine(t, s, mode) {
  const sig = s.lo > 0 || s.hi < 0;
  const d = s.effect * 10;
  if (!sig) return { short: t("ans.noShort"), long: t("ans.noLong", fmtSigned(d), mode === "elo") };
  if (d > 0) return { short: t("ans.posShort"), long: t("ans.posLong", fmt(d)) };
  return { short: t("ans.negShort"), long: t("ans.negLong", fmt(-d)) };
}

function Hero({ meta, lg, mode, setLg }) {
  const t = useT();
  const s = meta.modes[mode].summary[lg];
  const league = meta.leagues.find((l) => l.id === lg);
  const rank = [...meta.leagues].sort((a, b) => b.perSeason - a.perSeason).findIndex((l) => l.id === lg) + 1;
  const a = answerLine(t, s, mode);
  const elo = mode === "elo";
  return (
    <header className="hero">
      <p className="eyebrow">{t("hero.eyebrow", lgName(lg), fmtDate(meta.dataUntil))}</p>
      <h1>{t("hero.title")}</h1>
      <div className="why-grid">
        <div className="why-text">
          <p className="lede">{t("hero.lede1", lgName(lg), fmt(league.perSeason), rank)}</p>
          <p className="lede">{t("hero.lede2", fmt(meta.totalChanges, 0))}</p>
        </div>
        <div className="card why-chart">
          <p className="card-title">{t("hero.barsTitle")}</p>
          <LeagueBars leagues={meta.leagues} selected={lg} onSelect={setLg} />
          <p className="fine" style={{ marginTop: 2 }}>{t("hero.barsNote")}</p>
        </div>
      </div>

      <div className="answer">
        <div className="answer-kicker">{t("hero.kicker")}</div>
        <div className="answer-short">{a.short}</div>
        <p className="answer-long">{a.long}</p>
      </div>
      <div className="scoreboard">
        <div className="score">
          <div className="score-label">
            <span className="key-dot" style={{ background: "var(--s1)" }} /> <span>{t("hero.sacked")}</span>
          </div>
          <div className="score-value">{pts(s.treated * 10, mode)}</div>
          <div className="score-note">{t("hero.note", elo, s.n, "c")}</div>
        </div>
        <div className="score-vs">vs</div>
        <div className="score">
          <div className="score-label">
            <span className="key-dot" style={{ background: "var(--s2)" }} /> <span>{t("hero.kept")}</span>
          </div>
          <div className="score-value">{pts(s.control * 10, mode)}</div>
          <div className="score-note">{t("hero.note", elo, s.n * 5, "k")}</div>
        </div>
      </div>
      <a className="scroll-cue" href="#nasil">
        {t("hero.cue")}
      </a>
    </header>
  );
}

/* ---------- Simülatör ---------- */

const RES = { G: 3, B: 1, M: 0 };
const RES_NEXT = { M: "B", B: "G", G: "M" };

function Simulator({ meta, changes, kept, lg, mode }) {
  const t = useT();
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

  const unit = t("unit.pts");
  const groups = sim && [
    {
      key: "s", label: t("sim.gSacked"), color: "var(--s1)", n: sim.sv.n, mean: sim.sv.mean == null ? null : sim.sv.mean * 10,
      points: sim.sacked.map((c) => ({
        v: c[`post_${key}`] * 10,
        title: `${c.club} · ${seasonLabel(c.season)}`,
        lines: [[t("sim.ttOutIn"), `${c.old} → ${c.new}`], [t("sim.ttDate"), fmtDate(c.date)], [t("sim.ttNext"), `${pts(c[`post_${key}`] * 10, mode)} ${unit}`]],
      })),
    },
    {
      key: "k", label: t("sim.gKept"), color: "var(--s2)", n: sim.keptN, mean: sim.keptMean == null ? null : sim.keptMean * 10,
      points: sim.samples.map(({ x }) => ({
        v: (key === "elo" ? x[5] : x[4]) * 10,
        title: `${x[0]} · ${seasonLabel(x[1])}`,
        lines: [[t("sim.ttKeptCoach"), x[3]], [t("sim.ttDate"), fmtDate(x[2])], [t("sim.ttNext"), `${pts((key === "elo" ? x[5] : x[4]) * 10, mode)} ${unit}`]],
      })),
    },
  ];
  const v = sim && verdict(t, sim.diff == null ? null : sim.diff * 10, sim.lo == null ? null : sim.lo * 10, sim.hi == null ? null : sim.hi * 10, mode);
  const levels = t("sim.levels"), phs = t("sim.phases");

  return (
    <section id="simulator">
      <h2>{t("sim.title")}</h2>
      <p className="section-lede">{t("sim.lede")}</p>
      <div className="card sim">
        <div className="sim-controls">
          <div className="ctrl">
            <div className="ctrl-label">{t("sim.last4")}</div>
            <div className="results">
              {results.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  className={`res res-${r}`}
                  onClick={() => setResults(results.map((x, j) => (j === i ? RES_NEXT[x] : x)))}
                  aria-label={t("sim.resAria", i + 1, t("sim.resName")[r])}
                >
                  {t("sim.res")[r]}
                </button>
              ))}
              <span className="res-sum">{t("sim.p4", p4)}</span>
            </div>
          </div>
          <div className="ctrl">
            <div className="ctrl-label">{t("sim.level")}</div>
            <Seg small value={lvl} onChange={setLvl} options={levels.map((label, value) => ({ value, label }))} />
          </div>
          <div className="ctrl">
            <div className="ctrl-label">{t("sim.phase")}</div>
            <Seg small value={phase} onChange={setPhase} options={[{ value: "any", label: t("sim.any") }, ...phs.map((label, value) => ({ value, label }))]} />
          </div>
          <div className="ctrl">
            <div className="ctrl-label">{t("sim.coach")}</div>
            <div className="row-gap">
              <Seg small value={exp} onChange={setExp} options={[{ value: "any", label: t("sim.any") }, { value: "yes", label: t("sim.exp") }, { value: "no", label: t("sim.first") }]} />
              <Seg small value={interim} onChange={setInterim} options={[{ value: "any", label: t("sim.any") }, { value: "no", label: t("sim.direct") }, { value: "yes", label: t("sim.interim") }]} />
            </div>
          </div>
          <div className="ctrl">
            <div className="ctrl-label">{t("sim.scope")}</div>
            <Seg small value={scope} onChange={setScope} options={[{ value: "league", label: lgName(lg) }, { value: "all", label: lgName("ALL") }]} />
          </div>
        </div>

        {tooGood ? (
          <div className="sim-empty">{t("sim.tooGood", p4)}</div>
        ) : (
          <div className="sim-out">
            <div className="sim-answer">
              <div className="sim-num">
                <span>
                  <span className="key-dot" style={{ background: "var(--s1)" }} /> {t("sim.sacked")}
                </span>
                <b>{sim.sv.n ? pts(sim.sv.mean * 10, mode) : "–"}</b>
                <span>{t("sim.nTeams", sim.sv.n)}</span>
              </div>
              <div className="sim-num">
                <span>
                  <span className="key-dot" style={{ background: "var(--s2)" }} /> {t("sim.kept")}
                </span>
                <b>{sim.keptN ? pts(sim.keptMean * 10, mode) : "–"}</b>
                <span>{t("sim.nCases", sim.keptN)}</span>
              </div>
              <div className="sim-verdict">
                <Verdict v={v} />
                {sim.sv.n > 0 && sim.sv.n < 10 && <div className="warn">{t("sim.warn", sim.sv.n)}</div>}
              </div>
            </div>
            <StripPlot groups={groups} mode={mode} />
            <p className="fine">{t("sim.fine", pRange[0], pRange[1], phase !== "any")}</p>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- Cevaba nasıl ulaştım (analizler) ---------- */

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
  const t = useT();
  const M = meta.modes[mode];
  const curve = M.curves[lg];
  const elo = mode === "elo";
  const dip = curve.treated.find((d) => d.rel === -1)?.mean;
  const first = curve.treated.find((d) => d.rel === 0)?.mean;
  const leagueRows = LEAGUE_ORDER.map((id) => ({ ...M.summary[id], id, label: lgName(id) }));
  const sigLeagues = leagueRows.filter((r) => r.lo > 0).map((r) => r.label);
  const raw = meta.modes.raw.summary, eloS = meta.modes.elo.summary;
  const when = M.subgroups.ALL.filter((g) => g.q === "Yeni hocanın deneyimi" || g.q === "Geçici hoca var mı?").map((g) => ({
    ...g,
    label: g.label.startsWith("deneyimli") ? t("s5.exp") : g.label.startsWith("ilk kez") ? t("s5.first") : g.label.startsWith("doğrudan") ? t("s5.direct") : t("s5.interim"),
  }));
  const compareRows = [lg, "ALL"].flatMap((id) => [
    { ...raw[id], id: id + "r", label: `${lgName(id)} · ${t("s4.raw")}`, strong: !elo },
    { ...eloS[id], id: id + "e", label: `${lgName(id)} · ${t("s4.elo")}`, strong: elo },
  ]);
  const f2 = (v) => (elo ? fmtSigned(v, 2) : fmt(v, 2));
  return (
    <section id="nasil" className="story">
      <h2>{t("story.title")}</h2>

      <Step n="1" title={t("s1.title")}>
        <p className="step-text">{t("s1.text", locCap(lg), f2(dip), f2(first), elo)}</p>
        <div className="card">
          <EventStudyChart curve={curve} mode={mode} showControl={false} />
          <p className="fine">{t("s1.read")}</p>
        </div>
      </Step>

      <Step n="2" title={t("s2.title")}>
        <p className="step-text">{t("s2.text")}</p>
        <div className="match-chips">
          {t("s2.chips").map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
        <div className="card">
          <EventStudyChart curve={curve} mode={mode} showControl={true} />
        </div>
        <p className="step-text">{t("s2.after")}</p>
      </Step>

      <Step n="3" title={t("s3.title")}>
        <p className="step-text">{t("s3.text", sigLeagues)}</p>
        <div className="card">
          <ForestPlot rows={leagueRows} labelWidth={130} domain={[-0.3, 0.3]} highlight={lg} />
        </div>
      </Step>

      <Step n="4" title={t("s4.title")}>
        <p className="step-text">{t("s4.text")}</p>
        <div className="card">
          <ForestPlot rows={compareRows} labelWidth={250} domain={[-0.3, 0.3]} />
          <p className="fine">{t("s4.read")}</p>
        </div>
      </Step>

      <Step n="5" title={t("s5.title")}>
        <p className="step-text">{t("s5.text")}</p>
        <div className="card">
          <ForestPlot rows={when} labelWidth={230} domain={[-0.3, 0.3]} />
        </div>
      </Step>

      <div className="conclusion">
        <p className="card-title">{t("concl.title")}</p>
        <ul>
          {t("concl.items").map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- En iyi / en kötü değişiklikler ---------- */

function ChangeRow({ c, mode, onClick, rank }) {
  const t = useT();
  const key = mode === "elo" ? "elo" : "raw";
  const e10 = c[`eff_${key}`] * 10;
  return (
    <button type="button" className="change-row" onClick={onClick}>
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
        <span className="muted">{t("unit.pts")}</span>
      </span>
    </button>
  );
}

function BestWorst({ changes, lg, mode, onPick }) {
  const t = useT();
  const key = mode === "elo" ? "elo" : "raw";
  const list = changes.filter((c) => c.lg === lg);
  const sorted = [...list].sort((a, b) => b[`eff_${key}`] - a[`eff_${key}`]);
  const best = sorted.slice(0, 8);
  const worst = sorted.slice(-8).reverse();
  return (
    <section>
      <h2>{t("bw.title", lgName(lg))}</h2>
      <p className="section-lede">{t("bw.lede")}</p>
      <div className="two-col">
        <div className="card">
          <p className="card-title">{t("bw.best")}</p>
          {best.map((c, i) => (
            <ChangeRow key={c.club + c.date} c={c} mode={mode} rank={i + 1} onClick={() => onPick(c)} />
          ))}
        </div>
        <div className="card">
          <p className="card-title">{t("bw.worst")}</p>
          {worst.map((c, i) => (
            <ChangeRow key={c.club + c.date} c={c} mode={mode} rank={i + 1} onClick={() => onPick(c)} />
          ))}
        </div>
      </div>
      <p className="fine">{t("bw.fine")}</p>
    </section>
  );
}

/* ---------- İtfaiyeci hocalar ---------- */

function Coaches({ changes, lg, mode }) {
  const t = useT();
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
  const sorts = t("co.sorts"), th = t("co.th");
  return (
    <section>
      <h2>{t("co.title")}</h2>
      <p className="section-lede">{t("co.lede")}</p>
      <div className="filters">
        <Seg small value={scope} onChange={setScope} options={[{ value: "league", label: lgName(lg) }, { value: "all", label: lgName("ALL") }]} />
        <Seg small value={sort} onChange={setSort} options={["n", "best", "worst"].map((value, i) => ({ value, label: sorts[i] }))} />
      </div>
      <div className="card">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{th[0]}</th>
                <th className="num">{th[1]}</th>
                <th>{th[2]}</th>
                <th className="num">{th[3]}</th>
                <th className="num">{th[4]}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const cl = [...new Set(r.list.map((c) => c.club))];
                return (
                  <tr key={r.name}>
                    <td>
                      <b>{r.name}</b>
                    </td>
                    <td className="num">{r.n}</td>
                    <td className="clubs-cell">{cl.slice(0, 3).join(", ") + (cl.length > 3 ? ` +${cl.length - 3}` : "")}</td>
                    <td className="num">{pts(r.post, mode)}</td>
                    <td className="num">
                      <b className={r.eff >= 0 ? "pos" : "neg"}>{fmtSigned(r.eff)}</b>
                    </td>
                    <td>
                      <EffectBar value={r.eff} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="fine">{t("co.empty")}</p>}
      </div>
    </section>
  );
}

/* ---------- Kulüp karnesi + zaman çizelgesi ---------- */

function Clubs({ meta, changes, allChanges, lg, mode, clubId, setClubId, highlightDate, clubsRef }) {
  const t = useT();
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
  const events = selAll.map((x) => {
    const c = effByDate.get(x.date);
    return { date: x.date, old: x.old, new: x.new, eff: c ? c[`eff_${key}`] * 10 : null };
  });
  const sorts = t("cl.sorts"), legend = t("cl.legend");

  return (
    <section ref={clubsRef}>
      <h2>{t("cl.title")}</h2>
      <p className="section-lede">{t("cl.lede", loc(lg))}</p>
      <div className="filters">
        <Seg small value={sort} onChange={setSort} options={["rate", "best", "worst"].map((value, i) => ({ value, label: sorts[i] }))} />
      </div>
      <div className="clubs-grid">
        <div className="card club-list">
          <div className="club-legend muted">
            {legend.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </div>
          {rows.map((r) => (
            <button type="button" key={r.id} className={"club-row" + (r.id === selId ? " active" : "")} onClick={() => setClubId(r.id)}>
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
                <p className="card-title" style={{ fontSize: 18 }}>
                  {sel.name}
                </p>
                <p className="card-sub">{t("cl.sub", sel.seasons, sel.changes, selChanges.length)}</p>
              </div>
            </div>
          )}
          {timeline ? (
            <ClubTimeline club={timeline} mode={mode} highlightDates={highlightDate ? [highlightDate] : []} events={events} />
          ) : (
            <p className="fine">{t("app.loading")}</p>
          )}
          <p className="fine">{t("cl.read", mode === "elo")}</p>
          {selAll.length > 0 && (
            <div className="mini-changes">
              <div className="mini-head muted">{t("cl.miniHead", selAll.length)}</div>
              {selAll.map((x) => {
                const c = effByDate.get(x.date);
                return (
                  <div key={x.date} className={"mini-change" + (x.date === highlightDate ? " hl" : "")}>
                    <span className="muted">{fmtDate(x.date)}</span>
                    <span>
                      {x.old} → {x.interim ? <span className="muted">({x.interim}) → </span> : null}
                      <b>{x.new}</b>
                      {!x.a && (
                        <span className="why">
                          {" "}
                          {t("cl.notAnalyzed")} {t.data(x.why)}
                        </span>
                      )}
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

/* ---------- Yöntem (katlanır) ---------- */

function Method({ meta, lg, mode }) {
  const t = useT();
  const [scope, setScope] = useState("ALL");
  const groups = meta.modes[mode].subgroups[scope === "ALL" ? "ALL" : lg].map((g) => ({ ...g, label: t.data(g.label) }));
  const qs = [...new Set(groups.map((g) => g.q))];
  return (
    <section className="method">
      <details>
        <summary>
          <h2 style={{ display: "inline" }}>{t("me.title")}</h2>
        </summary>
        <div className="method-body">
          <ol>
            {t("me.items", fmt(meta.totalChanges, 0), fmt(meta.analyzed, 0)).map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ol>
          <div className="filters">
            <Seg small value={scope} onChange={setScope} options={[{ value: "ALL", label: lgName("ALL") }, { value: "LG", label: lgName(lg) }]} />
          </div>
          <div className="two-col">
            {qs.map((q) => (
              <div className="card" key={q}>
                <p className="card-title">{t.data(q)}</p>
                <ForestPlot rows={groups.filter((g) => g.q === q)} labelWidth={200} legend={false} />
              </div>
            ))}
          </div>
          <h3>{t("me.limits")}</h3>
          <ul>
            {t("me.limitItems").map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      </details>
    </section>
  );
}

/* ---------- Sayfa ---------- */

const viewFromHash = () => (location.hash === "#bu-sezon" || location.hash === "#season" ? "season" : "analysis");

function TopBar({ view, goView, lg, setLg, mode, setMode, lang, changeLang }) {
  const t = useT();
  return (
    <div className="topbar">
      <div className="topbar-inner">
        <div className="topbar-row">
          <div className="brand">{t("app.brand")}</div>
          <div className="view-tabs" role="tablist" aria-label={t("app.ariaView")}>
            {[
              ["analysis", t("app.tabAnalysis"), t("app.tabAnalysisExtra")],
              ["season", t("app.tabSeason"), t("app.tabSeasonExtra")],
            ].map(([v, main, extra]) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => goView(v)}>
                <span>{main}</span>
                <span className="tab-extra">{extra}</span>
              </button>
            ))}
          </div>
          <div className="topbar-right">
            <label className="switch" title={t("app.eloNote")}>
              <input type="checkbox" checked={mode === "elo"} onChange={(e) => setMode(e.target.checked ? "elo" : "raw")} />
              <span className="switch-track" />
              <span className="switch-text">{t("app.elo")}</span>
              <span className="switch-short">Elo</span>
            </label>
            <div className="lang" role="group" aria-label={t("app.ariaLang")}>
              {LANGS.map((l) => (
                <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => changeLang(l)}>
                  {LANG_LABELS[l]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="league-chips" role="group" aria-label={t("app.ariaLeague")}>
          {LEAGUE_ORDER.map((id) => (
            <button key={id} type="button" aria-pressed={lg === id} onClick={() => setLg(id)}>
              {lgName(id)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [lang, setLangState] = useState(initialLang);
  setLang(lang); // sayı/tarih biçimi bu render'dan itibaren bu dilde
  const { data, error } = useData();
  const [lg, setLgRaw] = useState("TR1");
  const [mode, setMode] = useState("raw");
  const [view, setView] = useState(viewFromHash);
  const [clubId, setClubId] = useState(null);
  const [highlightDate, setHighlightDate] = useState(null);
  const clubsRef = useRef(null);
  const setLg = (x) => {
    setLgRaw(x);
    setClubId(null);
    setHighlightDate(null);
  };

  useEffect(() => {
    prefetchSeason(); // sekme geçişinde "yükleniyor" boşluğu olmasın
    const onHash = () => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLang = (l) => {
    setLangState(l);
    try {
      localStorage.setItem("lang", l);
    } catch {
      /* gizli mod */
    }
    const u = new URL(location.href);
    if (l === "tr") u.searchParams.delete("lang");
    else u.searchParams.set("lang", l);
    history.replaceState(null, "", u);
  };

  const goView = (v) => {
    if (v === view) return;
    setView(v);
    const u = new URL(location.href);
    u.hash = v === "season" ? "season" : "";
    history.replaceState(null, "", u.hash ? u : u.pathname + u.search);
    window.scrollTo(0, 0);
  };

  const pick = (c) => {
    setClubId(c.clubId);
    setHighlightDate(c.date);
    clubsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <LangProvider value={lang}>
      <Page
        {...{ data, error, lang, changeLang, view, goView, lg, setLg, mode, setMode, clubId, setClubId, setHighlightDate, highlightDate, clubsRef, pick }}
      />
    </LangProvider>
  );
}

function Page({ data, error, lang, changeLang, view, goView, lg, setLg, mode, setMode, clubId, setClubId, setHighlightDate, highlightDate, clubsRef, pick }) {
  const t = useT();
  useEffect(() => {
    document.title = t("meta.title");
  }, [t]);
  const top = <TopBar {...{ view, goView, lg, setLg, mode, setMode, lang, changeLang }} />;
  if (error)
    return (
      <>
        {top}
        <main>
          <p style={{ marginTop: 48 }}>
            {t("app.error")} {error}
          </p>
        </main>
      </>
    );
  if (!data)
    return (
      <>
        {top}
        <main>
          <p style={{ marginTop: 48, color: "var(--muted)" }}>{t("app.loading")}</p>
        </main>
      </>
    );
  const { meta, changes, kept, allChanges } = data;

  return (
    <>
      {top}
      <main>
        <div className="view" key={view}>
          {view === "season" ? (
            <SeasonView lg={lg} setLg={setLg} mode={mode} />
          ) : (
            <>
              <Hero meta={meta} lg={lg} mode={mode} setLg={setLg} />
              <Story meta={meta} lg={lg} mode={mode} />
              <div className="explore-head" id="kesfet">
                <p className="eyebrow">{t("app.exploreKicker")}</p>
                <h2>{t("app.exploreTitle")}</h2>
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
        </div>
        <footer>
          {t("app.footer")} <a href="https://github.com/BatiKirilan/hoca-etkisi">GitHub</a>
        </footer>
      </main>
    </>
  );
}
