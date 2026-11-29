import { useMemo, useState } from "react";
import { scaleLinear, scaleBand, scaleTime } from "d3-scale";
import { line, area } from "d3-shape";
import { extent } from "d3-array";
import { fmt, fmtSigned, isSig, useWidth, dateTR, seasonLabel } from "./lib.js";

/* ---------- ortak ---------- */

export function Tooltip({ x, y, width, children }) {
  if (x == null) return null;
  const left = Math.min(Math.max(x + 14, 0), Math.max(width - 240, 0));
  return (
    <div className="tooltip" style={{ left, top: Math.max(y - 10, 0) }}>
      {children}
    </div>
  );
}

export function TTRow({ color, label, value }) {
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

function YAxis({ scale, ticks, width, format }) {
  return (
    <g>
      {ticks.map((t) => (
        <g key={t} transform={`translate(0,${scale(t)})`}>
          <line x1={0} x2={width} stroke="var(--grid)" />
          <text x={-8} dy="0.32em" textAnchor="end" className="axis-text">
            {format(t)}
          </text>
        </g>
      ))}
    </g>
  );
}

function roundedBarH(x0, y, w, h, r = 4) {
  // yatay bar: sol uç (taban) kare, sağ uç yuvarlak
  const rr = Math.min(r, Math.abs(w), h / 2);
  if (w >= 0)
    return `M${x0},${y} H${x0 + w - rr} Q${x0 + w},${y} ${x0 + w},${y + rr} V${y + h - rr} Q${x0 + w},${y + h} ${x0 + w - rr},${y + h} H${x0} Z`;
  return `M${x0},${y} H${x0 + w + rr} Q${x0 + w},${y} ${x0 + w},${y + rr} V${y + h - rr} Q${x0 + w},${y + h} ${x0 + w + rr},${y + h} H${x0} Z`;
}

/* ---------- Simülatör: gerçek vakaların nokta grafiği ---------- */

export function StripPlot({ groups, mode }) {
  // groups: [{key,label,color,mean,points:[{v,title,lines:[]}]}]
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const rowH = 74;
  const m = { top: 10, right: 16, bottom: 36, left: 110 };
  const height = groups.length * rowH + m.top + m.bottom;
  const iw = Math.max(width - m.left - m.right, 10);
  const all = groups.flatMap((g) => g.points.map((p) => p.v));
  const dom = mode === "elo" ? [Math.min(-10, ...all), Math.max(10, ...all)] : [0, Math.max(24, ...all)];
  const x = scaleLinear().domain(dom).nice().range([0, iw]);
  const ticks = x.ticks(8);

  // basit "beeswarm": aynı x civarındaki noktaları dikeyde dağıt
  const placed = useMemo(
    () =>
      groups.map((g) => {
        const bins = new Map();
        return g.points.map((p) => {
          const bx = Math.round(x(p.v) / 9);
          const k = bins.get(bx) ?? 0;
          bins.set(bx, k + 1);
          const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 9;
          return { ...p, cx: x(p.v), dy: Math.max(-26, Math.min(26, off)) };
        });
      }),
    [groups, width] // eslint-disable-line
  );

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Benzer durumdaki gerçek takımların sonraki 10 maçta topladığı puan">
          <g transform={`translate(${m.left},${m.top})`}>
            {ticks.map((t) => (
              <g key={t} transform={`translate(${x(t)},0)`}>
                <line y1={0} y2={groups.length * rowH} stroke={mode === "elo" && t === 0 ? "var(--axis)" : "var(--grid)"} />
                <text y={groups.length * rowH + 16} textAnchor="middle" className="axis-text">
                  {mode === "elo" ? fmtSigned(t, 0) : t}
                </text>
              </g>
            ))}
            <text x={iw / 2} y={groups.length * rowH + 32} textAnchor="middle" className="axis-text">
              {mode === "elo" ? "10 maçta beklentiye göre puan" : "Sonraki 10 maçta puan"} · her nokta bir takım
            </text>
            {groups.map((g, gi) => {
              const cy = gi * rowH + rowH / 2;
              return (
                <g key={g.key}>
                  <text x={-12} y={cy - 6} textAnchor="end" className="label-strong">
                    {g.label}
                  </text>
                  <text x={-12} y={cy + 10} textAnchor="end" className="axis-text">
                    {g.n} vaka
                  </text>
                  {placed[gi].map((p, i) => (
                    <circle
                      key={i}
                      cx={p.cx}
                      cy={cy + p.dy}
                      r={hover?.p === p ? 6 : 4.5}
                      fill={g.color}
                      fillOpacity={hover && hover.p !== p ? 0.35 : 0.85}
                      stroke="var(--surface)"
                      strokeWidth={1.5}
                      onPointerMove={(e) => setHover({ p, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY })}
                      onPointerLeave={() => setHover(null)}
                      style={{ cursor: "default" }}
                    />
                  ))}
                  {g.mean != null && (
                    <g>
                      <line x1={x(g.mean)} x2={x(g.mean)} y1={cy - 32} y2={cy + 32} stroke="var(--ink)" strokeWidth={2.5} />
                      <text x={x(g.mean)} y={cy - 35} textAnchor="middle" className="label-strong">
                        ort. {mode === "elo" ? fmtSigned(g.mean) : fmt(g.mean)}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      )}
      {hover && (
        <Tooltip x={hover.x} y={hover.y} width={width}>
          <div className="tt-title">{hover.p.title}</div>
          {hover.p.lines.map((l, i) => (
            <div key={i} className="tt-row">
              <span>{l[0]}</span>
              <b>{l[1]}</b>
            </div>
          ))}
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- Lig başına sezonluk değişiklik ---------- */

export function LeagueBars({ leagues, selected, onSelect }) {
  const [ref, width] = useWidth();
  const rows = [...leagues].sort((a, b) => b.perSeason - a.perSeason);
  const m = { top: 4, right: 48, bottom: 4, left: 120 };
  const rowH = 32;
  const h = rows.length * rowH + m.top + m.bottom;
  const iw = Math.max(width - m.left - m.right, 10);
  const x = scaleLinear().domain([0, Math.max(...rows.map((r) => r.perSeason))]).range([0, iw]);
  const y = scaleBand().domain(rows.map((r) => r.id)).range([m.top, h - m.bottom]).padding(0.38);
  const bh = Math.min(y.bandwidth(), 18);
  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label="Lig başına sezonluk ortalama hoca değişikliği">
          <g transform={`translate(${m.left},0)`}>
            <line y1={m.top} y2={h - m.bottom} stroke="var(--axis)" />
            {rows.map((r) => {
              const yy = y(r.id) + (y.bandwidth() - bh) / 2;
              const sel = r.id === selected;
              return (
                <g key={r.id} onClick={() => onSelect?.(r.id)} style={{ cursor: "pointer" }} className="bar-row">
                  <rect x={-m.left} y={y(r.id) - 6} width={width} height={y.bandwidth() + 12} fill="transparent" />
                  <path d={roundedBarH(0, yy, x(r.perSeason), bh)} fill={sel ? "var(--s1)" : "var(--axis)"} />
                  <text x={-10} y={yy + bh / 2} dy="0.32em" textAnchor="end" className={sel ? "label-strong" : "label-text"}>
                    {r.name}
                  </text>
                  <text x={x(r.perSeason) + 8} y={yy + bh / 2} dy="0.32em" className={sel ? "label-strong" : "label-text"}>
                    {fmt(r.perSeason)}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      )}
    </div>
  );
}

/* ---------- Olay çalışması ---------- */

export function EventStudyChart({ curve, mode, showControl }) {
  const [ref, width] = useWidth();
  const [hoverRel, setHoverRel] = useState(null);
  const height = 340;
  const m = { top: 30, right: 20, bottom: 40, left: 44 };
  const iw = Math.max(width - m.left - m.right, 10);
  const ih = height - m.top - m.bottom;
  const series = [
    { key: "treated", label: "Hocasını gönderenler", color: "var(--s1)", data: curve.treated },
    ...(showControl ? [{ key: "control", label: "Hocasını tutanlar", color: "var(--s2)", data: curve.control }] : []),
  ];
  const all = series.flatMap((s) => s.data.flatMap((d) => [d.lo, d.hi]));
  const step = mode === "raw" ? 0.5 : 0.4;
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
  const dip = curve.treated.find((d) => d.rel === -1);
  const after = curve.treated.find((d) => d.rel === 3);

  return (
    <div className="chart" ref={ref}>
      <div className="legend" aria-hidden="true">
        {series.map((s) => (
          <span key={s.key}>
            <span className="key-line" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Hoca değişikliği öncesi ve sonrası maç başı puan">
          <g transform={`translate(${m.left},${m.top})`}>
            <rect x={x(-4.5)} y={0} width={x(-0.5) - x(-4.5)} height={ih} fill="var(--slump)" />
            <text x={(x(-4.5) + x(-0.5)) / 2} y={ih - 8} textAnchor="middle" className="axis-text">
              kötü seri
            </text>
            <YAxis scale={y} ticks={ticks} width={iw} format={(t) => (mode === "elo" ? fmtSigned(t, 1) : fmt(t, 1))} />
            {mode === "elo" && <line x1={0} x2={iw} y1={y(0)} y2={y(0)} stroke="var(--axis)" strokeWidth={1.5} />}
            <line x1={x(-0.5)} x2={x(-0.5)} y1={-14} y2={ih} stroke="var(--ink-2)" />
            <text x={x(-0.5)} y={-18} textAnchor="middle" className="label-strong">
              hoca değişti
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
            {dip && (
              <g>
                <text x={x(-1) - 8} y={y(dip.mean) + 4} textAnchor="end" className="annot">
                  dip
                </text>
              </g>
            )}
            {after && !showControl && (
              <text x={x(3)} y={y(after.mean) - 14} textAnchor="middle" className="annot">
                "yeni hoca etkisi"?
              </text>
            )}
            {after && showControl && (
              <text x={x(4)} y={y(after.mean) - 16} textAnchor="middle" className="annot">
                ikisi de aynı seviyeye dönüyor
              </text>
            )}
            {curve.treated.map((d) => (
              <text key={d.rel} x={x(d.rel)} y={ih + 18} textAnchor="middle" className="axis-text">
                {d.rel < 0 ? d.rel : `+${d.rel + 1}`}
              </text>
            ))}
            <text x={x(-5.5)} y={ih + 34} textAnchor="middle" className="axis-text">
              ← değişiklikten önceki maçlar
            </text>
            <text x={x(4.5)} y={ih + 34} textAnchor="middle" className="axis-text">
              yeni hocayla maçlar →
            </text>
            {hoverRel != null && <line x1={x(hoverRel)} x2={x(hoverRel)} y1={0} y2={ih} stroke="var(--muted)" />}
            <rect
              width={iw}
              height={ih}
              fill="transparent"
              onPointerMove={(e) => setHoverRel(Math.max(-10, Math.min(9, Math.round(x.invert(e.nativeEvent.offsetX - m.left)))))}
              onPointerLeave={() => setHoverRel(null)}
            />
          </g>
        </svg>
      )}
      {hoverRel != null && (
        <Tooltip x={m.left + x(hoverRel)} y={m.top + 10} width={width}>
          <div className="tt-title">{hoverRel < 0 ? `Değişiklikten ${-hoverRel} maç önce` : `Yeni hocayla ${hoverRel + 1}. maç`}</div>
          {series.map((s) => {
            const d = s.data.find((d) => d.rel === hoverRel);
            return <TTRow key={s.key} color={s.color} label={s.label} value={mode === "elo" ? fmtSigned(d?.mean, 2) : fmt(d?.mean, 2)} />;
          })}
          <div style={{ color: "var(--muted)", marginTop: 4 }}>{mode === "elo" ? "maç başı, beklentiye göre" : "maç başı puan"}</div>
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- Forest plot (yöntem bölümü) ---------- */

export function ForestPlot({ rows, domain = [-0.3, 0.3], labelWidth = 200, highlight }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const rowH = 34;
  const m = { top: 6, right: 70, bottom: 30, left: labelWidth };
  const height = rows.length * rowH + m.top + m.bottom;
  const iw = Math.max(width - m.left - m.right, 10);
  const x = scaleLinear().domain(domain).range([0, iw]);
  const ticks = x.ticks(6);
  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height}>
          <g transform={`translate(${m.left},${m.top})`}>
            {ticks.map((t) => (
              <g key={t} transform={`translate(${x(t)},0)`}>
                <line y1={0} y2={rows.length * rowH} stroke={t === 0 ? "var(--ink-2)" : "var(--grid)"} />
                <text y={rows.length * rowH + 16} textAnchor="middle" className="axis-text">
                  {fmtSigned(t * 10, 0)}
                </text>
              </g>
            ))}
            {rows.map((r, i) => {
              const cy = i * rowH + rowH / 2;
              const color = isSig(r) ? "var(--s1)" : "var(--muted)";
              const cl = (v) => x(Math.max(domain[0], Math.min(domain[1], v)));
              return (
                <g key={i} onPointerMove={(e) => setHover({ r, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY })} onPointerLeave={() => setHover(null)}>
                  <rect x={-m.left} y={cy - rowH / 2} width={width} height={rowH} fill={hover?.r === r ? "var(--band)" : "transparent"} />
                  <text x={-12} y={cy} dy="0.32em" textAnchor="end" className={highlight && r.id === highlight ? "label-strong" : "label-text"}>
                    {r.label}
                  </text>
                  {r.lo != null && <line x1={cl(r.lo)} x2={cl(r.hi)} y1={cy} y2={cy} stroke={color} strokeWidth={2} strokeLinecap="round" />}
                  <circle cx={cl(r.effect)} cy={cy} r={5} fill={color} stroke="var(--surface)" strokeWidth={2} />
                  <text x={iw + 10} y={cy} dy="0.32em" className={isSig(r) ? "label-strong" : "label-text"}>
                    {fmtSigned(r.effect * 10)}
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
          <TTRow label="10 maçta fark" value={`${fmtSigned(hover.r.effect * 10)} puan`} />
          <TTRow label="%95 aralık" value={`${fmtSigned(hover.r.lo * 10)} … ${fmtSigned(hover.r.hi * 10)}`} />
          <TTRow label="Değişiklik sayısı" value={hover.r.n} />
          <div style={{ color: "var(--muted)", marginTop: 4 }}>{isSig(hover.r) ? "İstatistiksel olarak anlamlı" : "Sıfırdan ayırt edilemiyor"}</div>
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- Tablolarda küçük diverging bar ---------- */

export function EffectBar({ value, max = 12, w = 120 }) {
  const half = w / 2;
  const v = Math.max(-max, Math.min(max, value ?? 0));
  const len = (Math.abs(v) / max) * (half - 2);
  return (
    <svg width={w} height={14} aria-hidden="true" style={{ verticalAlign: "middle" }}>
      <line x1={half} x2={half} y1={0} y2={14} stroke="var(--axis)" />
      {value != null && <rect x={v >= 0 ? half + 1 : half - 1 - len} y={3} width={len} height={8} rx={3} fill={v >= 0 ? "var(--pos)" : "var(--neg)"} />}
    </svg>
  );
}

/* ---------- Kulüp zaman çizelgesi ---------- */

export function ClubTimeline({ club, mode, highlightDates = [] }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const height = 300;
  const m = { top: 40, right: 16, bottom: 30, left: 44 };
  const iw = Math.max(width - m.left - m.right, 10);
  const ih = height - m.top - m.bottom;
  const ROLL = 10;

  const pts = useMemo(() => {
    const rows = club.m.map(([d, s, p, xp, mi]) => ({ date: new Date(d), season: s, pts: p, val: mode === "elo" ? p - (xp ?? 0) : p, mgr: club.managers[mi] }));
    return rows.map((r, i) => {
      const win = [];
      for (let j = i; j >= 0 && win.length < ROLL; j--) win.push(rows[j].val);
      return { ...r, roll: win.reduce((a, b) => a + b, 0) / win.length };
    });
  }, [club, mode]);

  const x = scaleTime().domain(extent(pts, (d) => d.date)).range([0, iw]);
  const yDom = mode === "elo" ? [-1.2, 1.2] : [0, 3];
  const y = scaleLinear().domain(yDom).range([ih, 0]);
  const ticks = mode === "elo" ? [-1, -0.5, 0, 0.5, 1] : [0, 1, 2, 3];
  const clampY = (v) => y(Math.max(yDom[0], Math.min(yDom[1], v)));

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
  const seasons = useMemo(() => {
    const g = new Map();
    pts.forEach((p) => {
      if (!g.has(p.season)) g.set(p.season, []);
      g.get(p.season).push(p);
    });
    return [...g.values()];
  }, [pts]);
  const ln = line().x((d) => x(d.date)).y((d) => clampY(d.roll));
  const years = x.ticks(Math.max(2, Math.floor(iw / 80)));
  const hl = new Set(highlightDates);

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${club.name} hoca dönemleri ve form`}>
          <g transform={`translate(${m.left},${m.top})`}>
            {spells.map((s, i) => {
              const x0 = x(s.start);
              const x1 = i < spells.length - 1 ? x(spells[i + 1].start) : iw;
              const w = Math.max(x1 - x0, 1);
              const interim = s.n <= 3;
              const lab = s.mgr.length * 6.2 > w - 8 ? (w > 40 ? s.mgr.split(" ").slice(-1)[0] : "") : s.mgr;
              return (
                <g key={i}>
                  <rect x={x0} y={0} width={w} height={ih} fill={interim ? "transparent" : i % 2 ? "var(--band)" : "var(--band-2)"} />
                  {!interim && lab && lab.length * 6.2 < w - 6 && (
                    <text x={x0 + 4} y={-8} className="label-text" style={{ fontSize: 11 }}>
                      {lab}
                    </text>
                  )}
                  {i > 0 && <line x1={x0} x2={x0} y1={-4} y2={ih} stroke={hl.has(s.start.toISOString().slice(0, 10)) ? "var(--ink)" : "var(--axis)"} strokeWidth={hl.has(s.start.toISOString().slice(0, 10)) ? 2 : 1} />}
                </g>
              );
            })}
            <YAxis scale={y} ticks={ticks} width={iw} format={(t) => (mode === "elo" ? fmtSigned(t, 1) : fmt(t, 0))} />
            {mode === "elo" && <line x1={0} x2={iw} y1={y(0)} y2={y(0)} stroke="var(--axis)" strokeWidth={1.5} />}
            {seasons.map((s, i) => (
              <path key={i} d={ln(s)} fill="none" stroke="var(--s1)" strokeWidth={2} strokeLinejoin="round" />
            ))}
            {years.map((t) => (
              <text key={+t} x={x(t)} y={ih + 18} textAnchor="middle" className="axis-text">
                {t.getFullYear()}
              </text>
            ))}
            {hover && (
              <>
                <line x1={x(hover.date)} x2={x(hover.date)} y1={0} y2={ih} stroke="var(--muted)" />
                <circle cx={x(hover.date)} cy={clampY(hover.roll)} r={5} fill="var(--s1)" stroke="var(--surface)" strokeWidth={2} />
              </>
            )}
            <rect
              width={iw}
              height={ih}
              fill="transparent"
              onPointerMove={(e) => {
                const t = x.invert(e.nativeEvent.offsetX - m.left);
                let best = null;
                for (const p of pts) if (!best || Math.abs(p.date - t) < Math.abs(best.date - t)) best = p;
                setHover(best);
              }}
              onPointerLeave={() => setHover(null)}
            />
          </g>
        </svg>
      )}
      {hover && (
        <Tooltip x={m.left + x(hover.date)} y={m.top + 10} width={width}>
          <div className="tt-title">{dateTR(hover.date)}</div>
          <TTRow label="Hoca" value={hover.mgr} />
          <TTRow color="var(--s1)" label="Son 10 maç, maç başı" value={mode === "elo" ? fmtSigned(hover.roll, 2) : fmt(hover.roll, 2)} />
          <TTRow label="Sezon" value={seasonLabel(hover.season)} />
        </Tooltip>
      )}
    </div>
  );
}
