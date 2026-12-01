import React, { useLayoutEffect, useRef } from "react";
import { gsap, isReducedMotion, MOTION_DURATION, MOTION_EASE, MOTION_STAGGER, q } from "../../motion/config";
import type { CurrencyCode } from "../../types/crm";
import { formatCompactCurrency, formatCurrency } from "../../utils/finance";

/**
 * Weekly In & Out mirrored vertical bars (`po` GSAP scaleY reveal)
 */
export const WeeklyCashBars: React.FC<{
  data: Array<{ week: string; inflow: number; outflow: number }>;
  currency: CurrencyCode;
}> = ({ data, currency }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.inflow, d.outflow]));

  useLayoutEffect(() => {
    if (!wrapRef.current || isReducedMotion()) return;
    const bars = wrapRef.current.querySelectorAll("[data-bar]");
    gsap.fromTo(
      bars,
      { scaleY: 0 },
      {
        scaleY: 1,
        duration: q(MOTION_DURATION.barEnter),
        ease: MOTION_EASE.archOut,
        stagger: MOTION_STAGGER.barCol,
        clearProps: "transform",
      },
    );
  }, [data]);

  return (
    <div ref={wrapRef} className="w-full">
      <div className="grid grid-cols-8 gap-2 items-center h-[168px] pt-2">
        {data.map((item) => {
          const inPct = Math.max(8, Math.round((item.inflow / maxVal) * 72));
          const outPct = Math.max(8, Math.round((item.outflow / maxVal) * 72));
          return (
            <div key={item.week} className="flex flex-col items-center h-full justify-center group" title={`${item.week}: +${formatCurrency(item.inflow, currency)} / −${formatCurrency(item.outflow, currency)}`}>
              <div className="flex-1 w-full flex items-end justify-center pb-1">
                <div
                  data-bar
                  style={{ height: `${inPct}px`, transformOrigin: "bottom" }}
                  className="w-4 sm:w-5 rounded-t-full bg-[var(--citron)] relative transition-opacity group-hover:opacity-90"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink)] absolute top-1.5 left-1/2 -translate-x-1/2" />
                </div>
              </div>
              <div className="w-full h-[1px] bg-[var(--line-2)]" />
              <div className="flex-1 w-full flex items-start justify-center pt-1">
                <div
                  data-bar
                  style={{ height: `${outPct}px`, transformOrigin: "top" }}
                  className="w-4 sm:w-5 rounded-b-full bg-[var(--lavender)]/80 relative transition-opacity group-hover:opacity-90"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white absolute bottom-1.5 left-1/2 -translate-x-1/2" />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-8 gap-2 mt-2 text-center">
        {data.map((item) => (
          <span key={item.week} className="text-[10px] font-mono-num text-[var(--faint)] truncate">
            {item.week}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-4 mt-3 text-[11px] text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--citron)]" /> Entradas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--lavender)]" /> Saídas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--text)]" /> Líquido
        </span>
      </div>
    </div>
  );
};

/**
 * Radial SVG Cost Cover Gauge (matching Talvo Overview "Cost cover")
 */
export const CostCoverGauge: React.FC<{
  months: number;
  maxMonths?: number;
}> = ({ months, maxMonths = 6 }) => {
  const arcRef = useRef<SVGPathElement | null>(null);
  const clamped = Math.max(0, Math.min(maxMonths, months));
  const ratio = clamped / maxMonths;
  const r = 74;
  const cx = 100;
  const cy = 92;
  const startAngle = -210;
  const endAngle = 30;
  const totalSweep = endAngle - startAngle;
  const currentAngle = startAngle + totalSweep * ratio;

  const polar = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const describeArc = (startDeg: number, endDeg: number) => {
    const s = polar(startDeg);
    const e = polar(endDeg);
    const largeArc = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
  };

  const bgArc = describeArc(startAngle, endAngle);
  const fgArc = ratio > 0.01 ? describeArc(startAngle, currentAngle) : "";

  useLayoutEffect(() => {
    const el = arcRef.current;
    if (!el || isReducedMotion()) return;
    const len = el.getTotalLength();
    gsap.fromTo(
      el,
      { strokeDasharray: len, strokeDashoffset: len },
      { strokeDashoffset: 0, duration: q(1.0), ease: MOTION_EASE.archOut },
    );
  }, [fgArc]);

  const strokeColor = months >= 2.5 ? "var(--good)" : months >= 1.5 ? "var(--amber)" : "var(--bad)";

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 132" className="w-full max-w-[220px] h-auto">
        <path d={bgArc} fill="none" stroke="var(--well)" strokeWidth="14" strokeLinecap="round" />
        {fgArc && (
          <path
            ref={arcRef}
            d={fgArc}
            fill="none"
            stroke={strokeColor}
            strokeWidth="14"
            strokeLinecap="round"
          />
        )}
        <text x={cx} y={cy - 2} textAnchor="middle" className="fill-[var(--text)] text-[32px] font-extrabold font-mono-num">
          {months.toFixed(1).replace(".", ",")}
        </text>
        <text x={cx} y={cy + 18} textAnchor="middle" className="fill-[var(--muted)] text-[11px] font-medium">
          meses cobertos
        </text>
      </svg>
    </div>
  );
};

/**
 * Donut Ring Chart (used in Budgets & Close Checklist)
 */
export const DonutRing: React.FC<{
  segments: Array<{ label: string; value: number; color: string }>;
  centerTitle: string;
  centerSubtitle: string;
  size?: number;
}> = ({ segments, centerTitle, centerSubtitle, size = 160 }) => {
  const total = Math.max(1, segments.reduce((s, seg) => s + seg.value, 0));
  const r = 60;
  const stroke = 16;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--well)" strokeWidth={stroke} />
        {segments.map((seg, i) => {
          const frac = seg.value / total;
          const dash = Math.max(0, frac * circ - 2);
          const curOffset = offset;
          offset += frac * circ;
          return (
            <circle
              key={i}
              cx="80"
              cy="80"
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={stroke}
              strokeDasharray={`${dash} ${circ}`}
              strokeDashoffset={-curOffset}
              strokeLinecap="butt"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        <span
          className={`${
            centerTitle.length >= 8 ? "text-[14.5px]" : "text-[19px]"
          } font-extrabold font-mono-num text-[var(--text)] leading-tight`}
        >
          {centerTitle}
        </span>
        <span className="text-[11px] text-[var(--muted)] mt-0.5">{centerSubtitle}</span>
      </div>
    </div>
  );
};

/**
 * Comparison Line Chart (used in Reports P&L)
 */
export const ComparisonAreaChart: React.FC<{
  labels: string[];
  current: number[];
  previous: number[];
  currency: CurrencyCode;
}> = ({ labels, current, previous, currency }) => {
  const width = 620;
  const height = 210;
  const padL = 54;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxVal = Math.max(1, ...current, ...previous) * 1.1;

  const xOf = (i: number) => padL + (labels.length <= 1 ? 0 : (i / (labels.length - 1)) * plotW);
  const yOf = (v: number) => padT + plotH - (v / maxVal) * plotH;

  const curLine = current.map((v, i) => `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yOf(v).toFixed(1)}`).join(" ");
  const prevLine = previous.map((v, i) => `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yOf(v).toFixed(1)}`).join(" ");
  const curArea = `${curLine} L ${xOf(current.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xOf(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
      <defs>
        <linearGradient id="talvo-rep-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--citron)" stopOpacity="0.38" />
          <stop offset="100%" stopColor="var(--citron)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((t, i) => {
        const val = maxVal * t;
        const y = yOf(val);
        return (
          <g key={i}>
            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="var(--line)" strokeDasharray="2 3" />
            <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-[var(--faint)] text-[10px] font-mono-num">
              {formatCompactCurrency(val, currency).replace(" mil", "k")}
            </text>
          </g>
        );
      })}
      <path d={curArea} fill="url(#talvo-rep-fill)" />
      <path d={prevLine} fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeDasharray="5 4" opacity="0.7" />
      <path d={curLine} fill="none" stroke="var(--text)" strokeWidth="2.2" strokeLinejoin="round" />
      {labels.map((lbl, i) => (
        <text
          key={lbl}
          x={xOf(i)}
          y={height - 8}
          textAnchor="middle"
          className="fill-[var(--faint)] text-[10px] font-mono-num"
        >
          {lbl}
        </text>
      ))}
    </svg>
  );
};
