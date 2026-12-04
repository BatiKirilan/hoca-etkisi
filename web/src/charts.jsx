import { useMemo, useState } from "react";
import { scaleLinear, scaleBand, scaleTime } from "d3-scale";
import { line, area } from "d3-shape";
import { extent } from "d3-array";
import { fmt, fmtSigned, isSig, useWidth, fmtDate, seasonLabel } from "./lib.js";
import { useT } from "./i18n.jsx";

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

const NARROW = 560;

/* ---------- Simülatör: gerçek vakaların nokta grafiği ---------- */

export function StripPlot({ groups, mode }) {
  // groups: [{key,label,color,mean,points:[{v,title,lines:[]}]}]
  const t = useT();
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const narrow = width < NARROW;
  const rowH = narrow ? 92 : 80;
  const m = { top: narrow ? 26 : 22, right: 16, bottom: 40, left: narrow ? 8 : 110 };
  const height = groups.length * rowH + m.top + m.bottom;
  const iw = Math.max(width - m.left - m.right, 10);
  const all = groups.flatMap((g) => g.points.map((p) => p.v));
  const dom = mode === "elo" ? [Math.min(-10, ...all), Math.max(10, ...all)] : [0, Math.max(24, ...all)];
  const x = scaleLinear().domain(dom).nice().range([0, iw]);
  const ticks = x.ticks(narrow ? 5 : 8);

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
          return { ...p, cx: x(p.v), dy: Math.max(-24, Math.min(24, off)) };
        });
      }),
    [groups, width] // eslint-disable-line
  );

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={t("ch.stripAria")}>
          <g transform={`translate(${m.left},${m.top})`}>
            {ticks.map((tk) => (
              <g key={tk} transform={`translate(${x(tk)},0)`}>
                <line y1={0} y2={groups.length * rowH} stroke={mode === "elo" && tk === 0 ? "var(--axis)" : "var(--grid)"} />
                <text y={groups.length * rowH + 16} textAnchor="middle" className="axis-text">
                  {mode === "elo" ? fmtSigned(tk, 0) : tk}
                </text>
              </g>
            ))}
            <text x={iw / 2} y={groups.length * rowH + 34} textAnchor="middle" className="axis-title">
              {t("ch.stripAxis", mode === "elo")}
            </text>
            {groups.map((g, gi) => {
              const cy = gi * rowH + rowH / 2 + (narrow ? 8 : 0);
              return (
                <g key={g.key}>
                  {narrow ? (
                    <text x={0} y={gi * rowH - 6} className="label-strong">
                      {g.label} <tspan className="axis-text">· {t("ch.cases", g.n)}</tspan>
                    </text>
                  ) : (
                    <>
                      <text x={-12} y={cy - 6} textAnchor="end" className="label-strong">
                        {g.label}
                      </text>
                      <text x={-12} y={cy + 10} textAnchor="end" className="axis-text">
                        {t("ch.cases", g.n)}
                      </text>
                    </>
                  )}
                  {placed[gi].map((p, i) => (
                    <circle
                      key={i}
                      cx={p.cx}
                      cy={cy + p.dy}
                      r={hover?.p === p ? 6 : 4.5}
                      fill={g.color}
                      fillOpacity={hover && hover.p !== p ? 0.3 : 0.8}
                      stroke="var(--surface)"
                      strokeWidth={1.5}
                      onPointerMove={(e) => setHover({ p, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY })}
                      onPointerLeave={() => setHover(null)}
                    />
                  ))}
                  {g.mean != null && (
                    <g pointerEvents="none">
                      <line x1={x(g.mean)} x2={x(g.mean)} y1={cy - 30} y2={cy + 30} stroke="var(--ink)" strokeWidth={2.5} strokeLinecap="round" />
                      <text x={x(g.mean)} y={cy - 36} textAnchor="middle" className="label-strong halo">
                        {t("ch.avg")} {mode === "elo" ? fmtSigned(g.mean) : fmt(g.mean)}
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
  const t = useT();
  const [ref, width] = useWidth();
  const rows = [...leagues].sort((a, b) => b.perSeason - a.perSeason);
  const avg = rows.reduce((a, r) => a + r.perSeason, 0) / rows.length;
  const m = { top: 4, right: 48, bottom: 22, left: 112 };
  const rowH = 32;
  const h = rows.length * rowH + m.top + m.bottom;
  const iw = Math.max(width - m.left - m.right, 10);
  const x = scaleLinear().domain([0, Math.max(...rows.map((r) => r.perSeason))]).range([0, iw]);
  const y = scaleBand().domain(rows.map((r) => r.id)).range([m.top, h - m.bottom]).padding(0.38);
  const bh = Math.min(y.bandwidth(), 18);
  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={h} role="img" aria-label={t("ch.barsAria")}>
          <g transform={`translate(${m.left},0)`}>
            <line y1={m.top} y2={h - m.bottom} stroke="var(--axis)" />
            <line x1={x(avg)} x2={x(avg)} y1={m.top} y2={h - m.bottom + 4} stroke="var(--ink-2)" strokeDasharray="3 3" pointerEvents="none" />
            <text x={x(avg)} y={h - 6} textAnchor="middle" className="axis-text">
              {t("ch.avg")} {fmt(avg)}
            </text>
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
                  <text x={x(r.perSeason) + 8} y={yy + bh / 2} dy="0.32em" className={(sel ? "label-strong" : "label-text") + " halo"}>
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

const meanOf = (data, from, to) => {
  const v = data.filter((d) => d.rel >= from && d.rel <= to).map((d) => d.mean);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

export function EventStudyChart({ curve, mode, showControl }) {
  const t = useT();
  const [ref, width] = useWidth();
  const [hoverRel, setHoverRel] = useState(null);
  const height = 360;
  const m = { top: 40, right: 20, bottom: 44, left: 44 };
  const iw = Math.max(width - m.left - m.right, 10);
  const ih = height - m.top - m.bottom;
  const narrow = width < NARROW;
  const elo = mode === "elo";
  const f2 = (v) => (elo ? fmtSigned(v, 2) : fmt(v, 2));
  const series = [
    { key: "treated", label: t("ch.sacked"), color: "var(--s1)", data: curve.treated },
    ...(showControl ? [{ key: "control", label: t("ch.kept"), color: "var(--s2)", data: curve.control }] : []),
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
  for (let tk = lo; tk <= hi + 1e-9; tk += step) ticks.push(Math.round(tk * 100) / 100);
  const ln = line().x((d) => x(d.rel)).y((d) => y(d.mean));
  const ar = area().x((d) => x(d.rel)).y0((d) => y(d.lo)).y1((d) => y(d.hi));
  const dip = curve.treated.find((d) => d.rel === -1);
  const first = curve.treated.find((d) => d.rel === 0);
  // Takımların kötü seriden önceki "normal" seviyesi (değişiklikten 10–5 maç önce)
  const base = meanOf(curve.treated, -10, -5);
  const post = series.map((s) => meanOf(s.data, 0, 9));
  // açıklama metni yeni hoca dönemindeki en yüksek noktanın üstünde dursun
  const peakAfter = Math.max(...series.flatMap((s) => s.data.filter((d) => d.rel >= 0 && d.rel <= (showControl ? 9 : 4)).map((d) => d.hi)));
  const relLabel = (rel) => (rel < 0 ? rel : `+${rel + 1}`);
  const showTick = (rel) => !narrow || (rel < 0 ? rel % 2 === 0 : rel % 2 === 0);

  return (
    <div className="chart" ref={ref}>
      <div className="legend" aria-hidden="true">
        {series.map((s, i) => (
          <span key={s.key}>
            <span className="key-line" style={{ background: s.color }} />
            {s.label}
            {post[i] != null && <span className="legend-val">{t("ch.post10", f2(post[i]))}</span>}
          </span>
        ))}
        {base != null && (
          <span>
            <span className="key-dash" />
            {t("ch.baseline", f2(base))}
          </span>
        )}
      </div>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={t("ch.esAria")}>
          <g transform={`translate(${m.left},${m.top})`}>
            <text x={-m.left} y={-26} className="axis-title">
              {elo ? t("ch.ppgElo") : t("ch.ppg")}
            </text>
            <rect x={x(-4.5)} y={0} width={x(-0.5) - x(-4.5)} height={ih} fill="var(--slump)" />
            <text x={(x(-4.5) + x(-0.5)) / 2} y={ih - 8} textAnchor="middle" className="axis-text">
              {t("ch.slump")}
            </text>
            <YAxis scale={y} ticks={ticks} width={iw} format={(v) => (elo ? fmtSigned(v, 1) : fmt(v, 1))} />
            {elo && <line x1={0} x2={iw} y1={y(0)} y2={y(0)} stroke="var(--axis)" strokeWidth={1.5} />}
            {base != null && <line x1={0} x2={iw} y1={y(base)} y2={y(base)} stroke="var(--ink-2)" strokeWidth={1.25} strokeDasharray="5 4" />}
            <line x1={x(-0.5)} x2={x(-0.5)} y1={-8} y2={ih} stroke="var(--ink-2)" />
            <text x={x(-0.5)} y={-12} textAnchor="middle" className="label-strong">
              {t("ch.changed")}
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
              <text x={x(-1) - 8} y={y(dip.mean) + 4} textAnchor="end" className="annot halo">
                {t("ch.dip")} {f2(dip.mean)}
              </text>
            )}
            {first && !showControl && (
              <text x={x(0) + 6} y={y(peakAfter) - 12} className="annot halo">
                {t("ch.bounce")} {f2(first.mean)}
              </text>
            )}
            {showControl && post[0] != null && (
              <text x={x(4.5)} y={y(peakAfter) - 12} textAnchor="middle" className="annot halo">
                {t("ch.same")}
              </text>
            )}
            {curve.treated.map((d) =>
              showTick(d.rel) ? (
                <text key={d.rel} x={x(d.rel)} y={ih + 18} textAnchor="middle" className="axis-text">
                  {relLabel(d.rel)}
                </text>
              ) : null
            )}
            <text x={x(-0.5) - 8} y={ih + 36} textAnchor="end" className="axis-title">
              {narrow ? t("ch.beforeS") : t("ch.before")}
            </text>
            <text x={x(-0.5) + 8} y={ih + 36} className="axis-title">
              {narrow ? t("ch.afterS") : t("ch.after")}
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
          <div className="tt-title">{hoverRel < 0 ? t("ch.ttBefore", -hoverRel) : t("ch.ttAfter", hoverRel + 1)}</div>
          {series.map((s) => {
            const d = s.data.find((d) => d.rel === hoverRel);
            return <TTRow key={s.key} color={s.color} label={s.label} value={f2(d?.mean)} />;
          })}
          <div style={{ color: "var(--muted)", marginTop: 4 }}>{elo ? t("ch.ttUnitElo") : t("ch.ttUnit")}</div>
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- Forest plot ---------- */

export function ForestPlot({ rows, domain = [-0.3, 0.3], labelWidth = 200, highlight, legend = true }) {
  const t = useT();
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const stacked = width < NARROW; // dar ekranda etiket satırın üstünde
  const rowH = stacked ? 48 : 34;
  const m = { top: 6, right: 56, bottom: 50, left: stacked ? 8 : labelWidth };
  const height = rows.length * rowH + m.top + m.bottom;
  const iw = Math.max(width - m.left - m.right, 10);
  const x = scaleLinear().domain(domain).range([0, iw]);
  const ticks = x.ticks(stacked ? 4 : 6);
  const H = rows.length * rowH;
  return (
    <div className="chart" ref={ref}>
      {legend && (
        <div className="legend" aria-hidden="true">
          <span>
            <span className="key-dot" style={{ background: "var(--s1)" }} />
            {t("ch.fLegSig")}
          </span>
          <span>
            <span className="key-dot" style={{ background: "var(--muted)" }} />
            {t("ch.fLegNs")}
          </span>
        </div>
      )}
      {width > 0 && (
        <svg width={width} height={height}>
          <g transform={`translate(${m.left},${m.top})`}>
            <rect x={x(0)} y={0} width={iw - x(0)} height={H} fill="var(--pos-zone)" />
            {ticks.map((tk) => (
              <g key={tk} transform={`translate(${x(tk)},0)`}>
                <line y1={0} y2={H} stroke={tk === 0 ? "var(--ink-2)" : "var(--grid)"} strokeWidth={tk === 0 ? 1.25 : 1} />
                <text y={H + 16} textAnchor="middle" className="axis-text">
                  {fmtSigned(tk * 10, 0)}
                </text>
              </g>
            ))}
            <text x={0} y={H + 36} className="axis-title">
              {t("ch.fLeft")}
            </text>
            <text x={iw} y={H + 36} textAnchor="end" className="axis-title">
              {t("ch.fRight")}
            </text>
            {rows.map((r, i) => {
              const cy = i * rowH + rowH / 2 + (stacked ? 8 : 0);
              const sig = isSig(r);
              const color = sig ? "var(--s1)" : "var(--muted)";
              const cl = (v) => x(Math.max(domain[0], Math.min(domain[1], v)));
              const strong = (highlight && r.id === highlight) || r.strong;
              return (
                <g key={i} onPointerMove={(e) => setHover({ r, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY })} onPointerLeave={() => setHover(null)}>
                  <rect x={-m.left} y={i * rowH} width={width} height={rowH} fill={hover?.r === r ? "var(--band)" : "transparent"} />
                  {stacked ? (
                    <text x={0} y={cy - 13} className={(strong ? "label-strong" : "label-text") + " halo"}>
                      {r.label}
                    </text>
                  ) : (
                    <text x={-12} y={cy} dy="0.32em" textAnchor="end" className={strong ? "label-strong" : "label-text"}>
                      {r.label}
                    </text>
                  )}
                  {r.lo != null && <line x1={cl(r.lo)} x2={cl(r.hi)} y1={cy} y2={cy} stroke={color} strokeWidth={2} strokeLinecap="round" />}
                  <circle cx={cl(r.effect)} cy={cy} r={5} fill={color} stroke="var(--surface)" strokeWidth={2} />
                  <text x={iw + 10} y={cy} dy="0.32em" className={sig ? "label-strong" : "label-text"}>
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
          <TTRow label={t("ch.fDiff")} value={`${fmtSigned(hover.r.effect * 10)} ${t("unit.pts")}`} />
          <TTRow label={t("ch.fCI")} value={`${fmtSigned(hover.r.lo * 10)} … ${fmtSigned(hover.r.hi * 10)}`} />
          <TTRow label={t("ch.fN")} value={hover.r.n} />
          <div style={{ color: "var(--muted)", marginTop: 4 }}>{isSig(hover.r) ? t("ch.fSig") : t("ch.fNs")}</div>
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

export function ClubTimeline({ club, mode, highlightDates = [], events = [] }) {
  // events: [{date, eff (10 maç, null = analiz dışı), old, new}]
  const t = useT();
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const [evHover, setEvHover] = useState(null);
  const height = 320;
  const m = { top: 46, right: 16, bottom: 40, left: 44 };
  const iw = Math.max(width - m.left - m.right, 10);
  const ih = height - m.top - m.bottom;
  const ROLL = 10;
  const elo = mode === "elo";

  const pts = useMemo(() => {
    const rows = club.m.map(([d, s, p, xp, mi]) => ({ date: new Date(d), season: s, pts: p, val: elo ? p - (xp ?? 0) : p, mgr: club.managers[mi] }));
    return rows.map((r, i) => {
      const win = [];
      for (let j = i; j >= 0 && win.length < ROLL; j--) win.push(rows[j].val);
      return { ...r, roll: win.reduce((a, b) => a + b, 0) / win.length };
    });
  }, [club, elo]);
  const avg = pts.length ? pts.reduce((a, p) => a + p.val, 0) / pts.length : null;

  const x = scaleTime().domain(extent(pts, (d) => d.date)).range([0, iw]);
  const yDom = elo ? [-1.2, 1.2] : [0, 3];
  const y = scaleLinear().domain(yDom).range([ih, 0]);
  const ticks = elo ? [-1, -0.5, 0, 0.5, 1] : [0, 1, 2, 3];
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
  const dom = x.domain();

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={t("ch.tlAria", club.name)}>
          <g transform={`translate(${m.left},${m.top})`}>
            <text x={-m.left} y={-32} className="axis-title">
              {elo ? t("ch.tlYElo") : t("ch.tlY")}
            </text>
            {spells.map((s, i) => {
              const x0 = x(s.start);
              const x1 = i < spells.length - 1 ? x(spells[i + 1].start) : iw;
              const w = Math.max(x1 - x0, 1);
              const interim = s.n <= 3;
              const lab = s.mgr.length * 6.2 > w - 8 ? (w > 40 ? s.mgr.split(" ").slice(-1)[0] : "") : s.mgr;
              const isHl = hl.has(s.start.toISOString().slice(0, 10));
              return (
                <g key={i}>
                  <rect x={x0} y={0} width={w} height={ih} fill={interim ? "transparent" : i % 2 ? "var(--band)" : "var(--band-2)"} />
                  {!interim && lab && lab.length * 6.2 < w - 6 && (
                    <text x={x0 + 4} y={-8} className="label-text" style={{ fontSize: 11 }}>
                      {lab}
                    </text>
                  )}
                  {i > 0 && <line x1={x0} x2={x0} y1={-4} y2={ih} stroke={isHl ? "var(--ink)" : "var(--axis)"} strokeWidth={isHl ? 2 : 1} />}
                </g>
              );
            })}
            <YAxis scale={y} ticks={ticks} width={iw} format={(v) => (elo ? fmtSigned(v, 1) : fmt(v, 0))} />
            {elo && <line x1={0} x2={iw} y1={y(0)} y2={y(0)} stroke="var(--axis)" strokeWidth={1.5} />}
            {avg != null && (
              <g pointerEvents="none">
                <line x1={0} x2={iw} y1={clampY(avg)} y2={clampY(avg)} stroke="var(--ink-2)" strokeWidth={1.25} strokeDasharray="5 4" />
                <text x={iw - 4} y={clampY(avg) - 6} textAnchor="end" className="annot halo">
                  {t("ch.tlAvg")} {elo ? fmtSigned(avg, 2) : fmt(avg, 2)}
                </text>
              </g>
            )}
            {seasons.map((s, i) => (
              <path key={i} d={ln(s)} fill="none" stroke="var(--s1)" strokeWidth={2} strokeLinejoin="round" />
            ))}
            {years.map((tk) => (
              <text key={+tk} x={x(tk)} y={ih + 30} textAnchor="middle" className="axis-text">
                {tk.getFullYear()}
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
                const tt = x.invert(e.nativeEvent.offsetX - m.left);
                let best = null;
                for (const p of pts) if (!best || Math.abs(p.date - tt) < Math.abs(best.date - tt)) best = p;
                setEvHover(null);
                setHover(best);
              }}
              onPointerLeave={() => setHover(null)}
            />
            {events.map((ev, i) => {
              const d = new Date(ev.date);
              if (d < dom[0] || d > dom[1]) return null;
              const cx = x(d);
              const fill = ev.eff == null ? "var(--muted)" : ev.eff >= 0 ? "var(--pos)" : "var(--neg)";
              const on = evHover === ev || hl.has(ev.date);
              return (
                <g
                  key={i}
                  onPointerMove={(e) => {
                    setHover(null);
                    setEvHover({ ...ev, px: e.nativeEvent.offsetX, py: e.nativeEvent.offsetY });
                  }}
                  onPointerLeave={() => setEvHover(null)}
                  style={{ cursor: "default" }}
                >
                  <rect x={cx - 8} y={ih + 1} width={16} height={16} fill="transparent" />
                  <path d={`M${cx},${ih + 3} L${cx + (on ? 7 : 5.5)},${ih + (on ? 15 : 13)} L${cx - (on ? 7 : 5.5)},${ih + (on ? 15 : 13)} Z`} fill={fill} stroke="var(--surface)" strokeWidth={1.5} />
                </g>
              );
            })}
          </g>
        </svg>
      )}
      {hover && (
        <Tooltip x={m.left + x(hover.date)} y={m.top + 10} width={width}>
          <div className="tt-title">{fmtDate(hover.date)}</div>
          <TTRow label={t("ch.tlCoach")} value={hover.mgr} />
          <TTRow color="var(--s1)" label={t("ch.tlRoll")} value={elo ? fmtSigned(hover.roll, 2) : fmt(hover.roll, 2)} />
          <TTRow label={t("ch.tlSeason")} value={seasonLabel(hover.season)} />
        </Tooltip>
      )}
      {evHover && (
        <Tooltip x={evHover.px} y={evHover.py - 90} width={width}>
          <div className="tt-title">
            {t("ch.tlChange")} · {fmtDate(evHover.date)}
          </div>
          <div style={{ marginBottom: 2 }}>
            {evHover.old} → <b style={{ color: "var(--ink)" }}>{evHover.new}</b>
          </div>
          <TTRow label={t("ch.tlDiff")} value={evHover.eff == null ? t("ch.tlNA") : `${fmtSigned(evHover.eff)} ${t("unit.pts")}`} />
        </Tooltip>
      )}
    </div>
  );
}
