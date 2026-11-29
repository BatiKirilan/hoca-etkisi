import { useMemo, useState } from "react";
import { scaleLinear, scaleBand, scaleTime } from "d3-scale";
import { line, area } from "d3-shape";
import { extent } from "d3-array";
import { fmt, fmtSigned, isSig, useWidth } from "./lib.js";

/* ---------- ortak parçalar ---------- */

function Tooltip({ x, y, width, children }) {
  if (x == null) return null;
  const left = Math.min(Math.max(x + 14, 0), Math.max(width - 220, 0));
  return (
    <div className="tooltip" style={{ left, top: Math.max(y - 10, 0) }}>
      {children}
    </div>
  );
}

function TTRow({ color, label, value }) {
  return (
    <div className="tt-row">
      <span className="tt-key">
        {color && <span className="key-line" style={{ background: color }} />}
        {label}
      </span>
      <b>{value}</b>
    </div>
  );
}

function YAxis({ scale, ticks, width, format = (t) => fmt(t, 1) }) {
  return (
    <g>
      {ticks.map((t) => (
        <g key={t} transform={`translate(0,${scale(t)})`}>
          <line x1={0} x2={width} stroke="var(--grid)" strokeWidth={1} />
          <text x={-8} dy="0.32em" textAnchor="end" className="axis-text">
            {format(t)}
          </text>
        </g>
      ))}
    </g>
  );
}

/* ---------- 1) Lig başına sezonluk değişiklik: yatay bar ---------- */

export function LeagueBars({ leagues, highlight = "TR1" }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const rows = [...leagues].sort((a, b) => b.perSeason - a.perSeason);
  const m = { top: 4, right: 48, bottom: 8, left: 120 };
  const rowH = 34;
  const h = rows.length * rowH + m.top + m.bottom;
  const iw = Math.max(width - m.left - m.right, 10);
  const x = scaleLinear().domain([0, Math.max(...rows.map((r) => r.perSeason))]).range([0, iw]);
  const y = scaleBand().domain(rows.map((r) => r.id)).range([m.top, h - m.bottom]).padding(0.35);
  const bh = Math.min(y.bandwidth(), 20);

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label="Lig başına sezonluk ortalama hoca değişikliği">
          <g transform={`translate(${m.left},0)`}>
            <line y1={m.top} y2={h - m.bottom} stroke="var(--axis)" />
            {rows.map((r) => {
              const w = x(r.perSeason);
              const yy = y(r.id) + (y.bandwidth() - bh) / 2;
              const color = r.id === highlight ? "var(--s1)" : "var(--axis)";
              const rr = Math.min(4, w);
              return (
                <g
                  key={r.id}
                  tabIndex={0}
                  onPointerMove={(e) => setHover({ r, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY })}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover({ r, x: m.left + w, y: yy })}
                  onBlur={() => setHover(null)}
                  style={{ cursor: "default", outline: "none" }}
                >
                  <rect x={-m.left} y={y(r.id) - 4} width={width} height={y.bandwidth() + 8} fill="transparent" />
                  <path
                    d={`M0,${yy} H${w - rr} Q${w},${yy} ${w},${yy + rr} V${yy + bh - rr} Q${w},${yy + bh} ${w - rr},${yy + bh} H0 Z`}
                    fill={color}
                    opacity={hover && hover.r.id !== r.id ? 0.6 : 1}
                  />
                  <text x={-10} y={yy + bh / 2} dy="0.32em" textAnchor="end" className={r.id === highlight ? "label-strong" : "label-text"}>
                    {r.name}
                  </text>
                  <text x={w + 8} y={yy + bh / 2} dy="0.32em" className={r.id === highlight ? "label-strong" : "label-text"}>
                    {fmt(r.perSeason, 1)}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      )}
      {hover && (
        <Tooltip x={hover.x} y={hover.y} width={width}>
          <div className="tt-title">{hover.r.name}</div>
          <TTRow label="Sezon başına" value={fmt(hover.r.perSeason, 1)} />
          <TTRow label="Toplam değişiklik" value={hover.r.changes} />
          <TTRow label="Sezon" value={hover.r.seasons} />
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- 2) Olay çalışması: değiştirenler vs kontrol ---------- */

export function EventStudyChart({ curve, mode, showControl = true }) {
  const [ref, width] = useWidth();
  const [hoverRel, setHoverRel] = useState(null);
  const height = 340;
  const m = { top: 24, right: 20, bottom: 40, left: 44 };
  const iw = Math.max(width - m.left - m.right, 10);
  const ih = height - m.top - m.bottom;

  const series = [
    { key: "treated", label: "Hocasını değiştirenler", color: "var(--s1)", data: curve.treated },
    ...(showControl ? [{ key: "control", label: "Benzer seride hocasını tutanlar", color: "var(--s2)", data: curve.control }] : []),
  ];
  const all = series.flatMap((s) => s.data.flatMap((d) => [d.lo, d.hi]));
  const step = mode === "raw" ? 0.25 : 0.2;
  let [lo, hi] = extent(all);
  if (mode === "raw") [lo, hi] = [0, Math.max(2, hi)];
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const x = scaleLinear().domain([-10, 9]).range([0, iw]);
  const y = scaleLinear().domain([lo, hi]).range([ih, 0]);
  const ticks = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100);

  const ln = line().x((d) => x(d.rel)).y((d) => y(d.mean));
  const ar = area().x((d) => x(d.rel)).y0((d) => y(d.lo)).y1((d) => y(d.hi));
  const rels = curve.treated.map((d) => d.rel);

  function onMove(e) {
    const px = e.nativeEvent.offsetX - m.left;
    const rel = Math.round(x.invert(px));
    setHoverRel(Math.max(-10, Math.min(9, rel)));
  }

  return (
    <div className="chart" ref={ref}>
      <div className="legend" aria-hidden="true">
        {series.map((s) => (
          <span key={s.key}>
            <span className="key-line" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
        <span>
          <span className="key-dot" style={{ background: "var(--slump)", border: "1px solid var(--axis)" }} />
          Eşleştirilen kötü seri (son 4 maç)
        </span>
      </div>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Hoca değişikliği öncesi ve sonrası, değiştirenler ve kontrol grubu">
          <g transform={`translate(${m.left},${m.top})`}>
            <rect x={x(-4.5)} y={0} width={x(-0.5) - x(-4.5)} height={ih} fill="var(--slump)" />
            <YAxis scale={y} ticks={ticks} width={iw} format={(t) => (mode === "elo" ? fmtSigned(t, 1) : fmt(t, 2))} />
            {mode === "elo" && <line x1={0} x2={iw} y1={y(0)} y2={y(0)} stroke="var(--axis)" strokeWidth={1.5} />}
            <line x1={x(-0.5)} x2={x(-0.5)} y1={-8} y2={ih} stroke="var(--ink-2)" strokeWidth={1} />
            <text x={x(-0.5) + 6} y={-10} className="label-text">
              Hoca değişti →
            </text>
            {series.map((s) => (
              <g key={s.key}>
                <path d={ar(s.data)} fill={s.color} opacity={0.1} />
                <path d={ln(s.data)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {s.data.map((d) => (
                  <circle key={d.rel} cx={x(d.rel)} cy={y(d.mean)} r={hoverRel === d.rel ? 5 : 3.5} fill={s.color} stroke="var(--surface)" strokeWidth={2} />
                ))}
              </g>
            ))}
            {rels.map((r) => (
              <text key={r} x={x(r)} y={ih + 18} textAnchor="middle" className="axis-text">
                {r}
              </text>
            ))}
            <text x={iw / 2} y={ih + 36} textAnchor="middle" className="axis-text">
              Değişikliğe göre maç (0 = yeni hocanın ilk maçı)
            </text>
            {hoverRel != null && <line x1={x(hoverRel)} x2={x(hoverRel)} y1={0} y2={ih} stroke="var(--muted)" strokeWidth={1} />}
            <rect
              width={iw}
              height={ih}
              fill="transparent"
              onPointerMove={onMove}
              onPointerLeave={() => setHoverRel(null)}
            />
          </g>
        </svg>
      )}
      {hoverRel != null && (
        <Tooltip x={m.left + x(hoverRel)} y={m.top + 10} width={width}>
          <div className="tt-title">
            {hoverRel < 0 ? `Değişiklikten ${-hoverRel} maç önce` : `Yeni hocayla ${hoverRel + 1}. maç`}
          </div>
          {series.map((s) => {
            const d = s.data.find((d) => d.rel === hoverRel);
            return <TTRow key={s.key} color={s.color} label={s.label} value={mode === "elo" ? fmtSigned(d?.mean) : fmt(d?.mean)} />;
          })}
          <div className="tt-row" style={{ marginTop: 4, color: "var(--muted)" }}>
            <span>Gözlem (değ. / kontrol)</span>
            <span>
              {curve.treated.find((d) => d.rel === hoverRel)?.n} / {showControl ? curve.control.find((d) => d.rel === hoverRel)?.n : "–"}
            </span>
          </div>
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- 3) Forest plot: etki ± %95 güven aralığı ---------- */

export function ForestPlot({ rows, unit, domain, labelWidth = 150, highlightId }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const rowH = 36;
  const m = { top: 8, right: 64, bottom: 36, left: labelWidth };
  const height = rows.length * rowH + m.top + m.bottom;
  const iw = Math.max(width - m.left - m.right, 10);
  const ext = domain || [
    Math.min(-0.1, ...rows.map((r) => r.lo ?? 0)),
    Math.max(0.1, ...rows.map((r) => r.hi ?? 0)),
  ];
  const x = scaleLinear().domain([Math.floor(ext[0] * 20) / 20, Math.ceil(ext[1] * 20) / 20]).range([0, iw]);
  const ticks = x.ticks(6);

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`Etki ve güven aralığı (${unit})`}>
          <g transform={`translate(${m.left},${m.top})`}>
            {ticks.map((t) => (
              <g key={t} transform={`translate(${x(t)},0)`}>
                <line y1={0} y2={rows.length * rowH} stroke={t === 0 ? "var(--ink-2)" : "var(--grid)"} strokeWidth={t === 0 ? 1.5 : 1} />
                <text y={rows.length * rowH + 16} textAnchor="middle" className="axis-text">
                  {fmtSigned(t, 2)}
                </text>
              </g>
            ))}
            <text x={x(0)} y={rows.length * rowH + 32} textAnchor="middle" className="axis-text">
              ← kötüleştirdi · etki ({unit}) · iyileştirdi →
            </text>
            {rows.map((r, i) => {
              const cy = i * rowH + rowH / 2;
              const sig = isSig(r);
              const color = sig ? "var(--s1)" : "var(--muted)";
              const strong = highlightId && r.id === highlightId;
              return (
                <g
                  key={r.id ?? r.label}
                  tabIndex={0}
                  style={{ outline: "none" }}
                  onPointerMove={(e) => setHover({ r, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY })}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover({ r, x: m.left + x(r.effect), y: m.top + cy })}
                  onBlur={() => setHover(null)}
                >
                  <rect x={-m.left} y={cy - rowH / 2} width={width} height={rowH} fill={hover?.r === r ? "var(--band)" : "transparent"} />
                  <text x={-12} y={cy} dy="0.32em" textAnchor="end" className={strong ? "label-strong" : "label-text"}>
                    {r.label}
                  </text>
                  {r.lo != null && <line x1={x(r.lo)} x2={x(r.hi)} y1={cy} y2={cy} stroke={color} strokeWidth={2} strokeLinecap="round" />}
                  <circle cx={x(r.effect)} cy={cy} r={5} fill={color} stroke="var(--surface)" strokeWidth={2} />
                  <text x={iw + 10} y={cy} dy="0.32em" className={sig ? "label-strong" : "label-text"}>
                    {fmtSigned(r.effect)}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      )}
      {hover && (
        <Tooltip x={hover.x} y={hover.y} width={width}>
          <div className="tt-title">{hover.r.label}</div>
          <TTRow label="Etki" value={`${fmtSigned(hover.r.effect)} ${isSig(hover.r) ? "· anlamlı" : "· anlamsız"}`} />
          <TTRow label="%95 güven aralığı" value={`${fmtSigned(hover.r.lo)} … ${fmtSigned(hover.r.hi)}`} />
          <TTRow label="Değiştirenler (sonraki 10)" value={fmt(hover.r.treated)} />
          <TTRow label="Kontrol (sonraki 10)" value={fmt(hover.r.control)} />
          <TTRow label="Değişiklik sayısı" value={hover.r.n} />
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- 4) Tablodaki mini diverging bar ---------- */

export function EffectBar({ value, max = 1.2 }) {
  const w = 110;
  const half = w / 2;
  const v = Math.max(-max, Math.min(max, value ?? 0));
  const len = (Math.abs(v) / max) * (half - 2);
  return (
    <svg width={w} height={14} aria-hidden="true" style={{ verticalAlign: "middle" }}>
      <line x1={half} x2={half} y1={0} y2={14} stroke="var(--axis)" />
      {value != null && (
        <rect x={v >= 0 ? half + 1 : half - 1 - len} y={3} width={len} height={8} rx={3} fill={v >= 0 ? "var(--pos)" : "var(--neg)"} />
      )}
    </svg>
  );
}

/* ---------- 5) Kulüp zaman çizelgesi ---------- */

export function ClubTimeline({ club, mode }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const height = 320;
  const m = { top: 40, right: 16, bottom: 32, left: 44 };
  const iw = Math.max(width - m.left - m.right, 10);
  const ih = height - m.top - m.bottom;
  const ROLL = 10;

  const pts = useMemo(() => {
    const rows = club.matches.map(([d, s, p, xp, mi]) => ({
      date: new Date(d),
      season: s,
      pts: p,
      val: mode === "elo" ? p - (xp ?? 0) : p,
      mgr: club.managers[mi],
    }));
    // son ROLL maçın kayan ortalaması
    return rows.map((r, i) => {
      const win = [];
      for (let j = i; j >= 0 && win.length < ROLL; j--) win.push(rows[j].val);
      return { ...r, roll: win.reduce((a, b) => a + b, 0) / win.length, n: win.length };
    });
  }, [club, mode]);

  const x = scaleTime().domain(extent(pts, (d) => d.date)).range([0, iw]);
  const yDom = mode === "elo" ? [-1.5, 1.5] : [0, 3];
  const y = scaleLinear().domain(yDom).range([ih, 0]);
  const ticks = mode === "elo" ? [-1.5, -1, -0.5, 0, 0.5, 1, 1.5] : [0, 0.5, 1, 1.5, 2, 2.5, 3];

  // hoca dönemleri (ardışık aynı hoca)
  const spells = useMemo(() => {
    const out = [];
    pts.forEach((p) => {
      const last = out[out.length - 1];
      if (last && last.mgr === p.mgr) {
        last.end = p.date;
        last.n += 1;
      } else out.push({ mgr: p.mgr, start: p.date, end: p.date, n: 1 });
    });
    return out;
  }, [pts]);

  // sezon segmentleri halinde çiz (yaz arası boşluk birleşmesin)
  const seasons = useMemo(() => {
    const g = new Map();
    pts.forEach((p) => {
      if (!g.has(p.season)) g.set(p.season, []);
      g.get(p.season).push(p);
    });
    return [...g.values()];
  }, [pts]);
  const ln = line().x((d) => x(d.date)).y((d) => y(Math.max(yDom[0], Math.min(yDom[1], d.roll))));

  function onMove(e) {
    const px = e.nativeEvent.offsetX - m.left;
    const t = x.invert(px);
    let best = null;
    for (const p of pts) if (!best || Math.abs(p.date - t) < Math.abs(best.date - t)) best = p;
    setHover(best);
  }

  const years = x.ticks(Math.max(2, Math.floor(iw / 80)));

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${club.name} hoca dönemleri ve form grafiği`}>
          <g transform={`translate(${m.left},${m.top})`}>
            {spells.map((s, i) => {
              const x0 = x(s.start) - (i === 0 ? 0 : 1);
              const x1 = i < spells.length - 1 ? x(spells[i + 1].start) - 1 : iw;
              const w = Math.max(x1 - x0, 1);
              const interim = s.n <= 3;
              return (
                <g key={i}>
                  <rect x={x0} y={0} width={w} height={ih} fill={interim ? "transparent" : i % 2 ? "var(--band)" : "var(--band-2)"} />
                  {w > 70 && !interim && (
                    <text x={x0 + 6} y={-8} className="label-text" style={{ fontSize: 11 }}>
                      {s.mgr.length > Math.floor(w / 6.5) ? s.mgr.slice(0, Math.floor(w / 6.5) - 1) + "…" : s.mgr}
                    </text>
                  )}
                  {i > 0 && <line x1={x0} x2={x0} y1={-4} y2={ih} stroke="var(--axis)" strokeWidth={1} />}
                </g>
              );
            })}
            <YAxis scale={y} ticks={ticks} width={iw} format={(t) => (mode === "elo" ? fmtSigned(t, 1) : fmt(t, 1))} />
            {mode === "elo" && <line x1={0} x2={iw} y1={y(0)} y2={y(0)} stroke="var(--axis)" strokeWidth={1.5} />}
            {seasons.map((s, i) => (
              <path key={i} d={ln(s)} fill="none" stroke="var(--s1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {years.map((t) => (
              <text key={+t} x={x(t)} y={ih + 18} textAnchor="middle" className="axis-text">
                {t.getFullYear()}
              </text>
            ))}
            {hover && (
              <>
                <line x1={x(hover.date)} x2={x(hover.date)} y1={0} y2={ih} stroke="var(--muted)" />
                <circle cx={x(hover.date)} cy={y(Math.max(yDom[0], Math.min(yDom[1], hover.roll)))} r={5} fill="var(--s1)" stroke="var(--surface)" strokeWidth={2} />
              </>
            )}
            <rect width={iw} height={ih} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
          </g>
        </svg>
      )}
      {hover && (
        <Tooltip x={m.left + x(hover.date)} y={m.top + 10} width={width}>
          <div className="tt-title">{hover.date.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</div>
          <TTRow label="Hoca" value={hover.mgr} />
          <TTRow color="var(--s1)" label={`Son ${hover.n} maç ort.`} value={mode === "elo" ? fmtSigned(hover.roll) : fmt(hover.roll)} />
          <TTRow label="Bu maçtaki puan" value={hover.pts} />
        </Tooltip>
      )}
    </div>
  );
}
