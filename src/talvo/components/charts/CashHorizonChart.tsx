import React, { useLayoutEffect, useRef, useState } from "react";
import type { CashHorizonResult } from "../../utils/finance";
import { formatCompactCurrency, formatCurrency } from "../../utils/finance";
import type { CurrencyCode } from "../../types/crm";
import { gsap, isReducedMotion, MOTION_DURATION, MOTION_EASE, q } from "../../motion/config";

interface CashHorizonChartProps {
  horizon: CashHorizonResult;
  bufferAmount: number;
  currency: CurrencyCode;
  height?: number;
  compact?: boolean;
}

export const CashHorizonChart: React.FC<CashHorizonChartProps> = ({
  horizon,
  bufferAmount,
  currency,
  height = 220,
  compact = false,
}) => {
  const pathRef = useRef<SVGPathElement | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const pts = horizon.points;
  const width = 640;
  const padL = 56;
  const padR = 16;
  const padT = compact ? 28 : 36;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const balances = pts.map((p) => p.balance);
  const maxVal = Math.max(bufferAmount * 1.4, ...balances, 10000);
  const minVal = Math.min(0, ...balances);
  const range = Math.max(1, maxVal - minVal);

  const xOf = (idx: number) => padL + (pts.length <= 1 ? 0 : (idx / (pts.length - 1)) * plotW);
  const yOf = (val: number) => padT + plotH - ((val - minVal) / range) * plotH;

  const linePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yOf(p.balance).toFixed(1)}`)
    .join(" ");

  const areaPath =
    pts.length > 0
      ? `${linePath} L ${xOf(pts.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xOf(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const bufferY = yOf(bufferAmount);
  const lowestIdx = pts.findIndex((p) => p.isoDate === horizon.lowestPoint.isoDate);
  const lowX = xOf(Math.max(0, lowestIdx));
  const lowY = yOf(horizon.lowestPoint.balance);
  const isUnder = horizon.lowestPoint.balance < bufferAmount;

  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!path || isReducedMotion()) return;
    const len = path.getTotalLength();
    gsap.fromTo(
      path,
      { strokeDasharray: len, strokeDashoffset: len },
      {
        strokeDashoffset: 0,
        duration: q(MOTION_DURATION.counter),
        ease: MOTION_EASE.drawInOut,
        clearProps: "strokeDasharray,strokeDashoffset",
      },
    );
  }, [linePath]);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minVal + range * t);
  const hovered = hoveredIdx !== null ? pts[hoveredIdx] : null;

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Gráfico de projeção de saldo operacional"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="talvo-hz-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--citron)" stopOpacity="0.42" />
            <stop offset="100%" stopColor="var(--citron)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {yTicks.map((val, i) => {
          const y = yOf(val);
          return (
            <g key={i}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--line)"
                strokeDasharray="2 3"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[var(--faint)] text-[10px] font-mono-num"
              >
                {formatCompactCurrency(val, currency).replace(" mil", "k")}
              </text>
            </g>
          );
        })}

        {/* Area fill */}
        {areaPath && <path d={areaPath} fill="url(#talvo-hz-fill)" />}

        {/* Buffer threshold line */}
        <line
          x1={padL}
          y1={bufferY}
          x2={width - padR}
          y2={bufferY}
          stroke="var(--bad)"
          strokeWidth="1.2"
          strokeDasharray="4 4"
          opacity="0.75"
        />
        <text
          x={width - padR - 4}
          y={bufferY - 5}
          textAnchor="end"
          className="fill-[var(--bad)] text-[10px] font-semibold font-mono-num"
        >
          Reserva {formatCompactCurrency(bufferAmount, currency).replace(" mil", "k")}
        </text>

        {/* Event markers (inflows on top in citron, outflows on bottom in ink) */}
        {pts.map((pt, idx) => {
          const x = xOf(idx);
          const hasIn = pt.inflow > 0;
          const hasOut = pt.outflow > 0;
          if (!hasIn && !hasOut) return null;
          return (
            <g key={pt.isoDate}>
              {hasIn && (
                <>
                  <line
                    x1={x}
                    y1={padT - 10}
                    x2={x}
                    y2={yOf(pt.balance)}
                    stroke="var(--citron-d)"
                    strokeDasharray="2 3"
                    opacity="0.35"
                  />
                  <circle
                    cx={x}
                    cy={padT - 12}
                    r={Math.min(7, 3.2 + Math.sqrt(pt.inflow / 6000))}
                    fill="var(--citron)"
                    stroke="var(--citron-d)"
                    strokeWidth="1.2"
                  />
                </>
              )}
              {hasOut && (
                <circle
                  cx={x}
                  cy={padT + plotH + 22}
                  r={Math.min(6.5, 2.8 + Math.sqrt(pt.outflow / 6000))}
                  fill="var(--text)"
                  opacity="0.88"
                />
              )}
            </g>
          );
        })}

        {/* Main trajectory line */}
        {linePath && (
          <path
            ref={pathRef}
            d={linePath}
            fill="none"
            stroke="var(--text)"
            strokeWidth="2.1"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Lowest point marker + callout pill */}
        {pts.length > 0 && (
          <g>
            <circle
              cx={lowX}
              cy={lowY}
              r="5.5"
              fill={isUnder ? "var(--bad)" : "var(--good)"}
              stroke="var(--surface)"
              strokeWidth="2"
            />
            <g transform={`translate(${Math.min(Math.max(lowX, padL + 42), width - padR - 42)}, ${Math.min(lowY + 12, padT + plotH - 28)})`}>
              <rect
                x="-40"
                y="0"
                width="80"
                height="28"
                rx="8"
                fill={isUnder ? "var(--bad)" : "var(--ink)"}
              />
              <text
                x="0"
                y="12"
                textAnchor="middle"
                className="fill-white text-[10px] font-bold font-mono-num"
              >
                {formatCompactCurrency(horizon.lowestPoint.balance, currency).replace(" mil", "k")}
              </text>
              <text
                x="0"
                y="23"
                textAnchor="middle"
                className="fill-white/80 text-[8.5px]"
              >
                {horizon.lowestPoint.label}
              </text>
            </g>
          </g>
        )}

        {/* X axis ticks */}
        {pts.map((pt, idx) => {
          const step = Math.max(1, Math.floor(pts.length / 6));
          if (idx !== 0 && idx % step !== 0 && idx !== pts.length - 1) return null;
          const x = xOf(idx);
          return (
            <g key={`x-${idx}`}>
              {idx === 0 ? (
                <>
                  <rect x={x - 16} y={padT + plotH + 4} width="32" height="15" rx="5" fill="var(--text)" />
                  <text
                    x={x}
                    y={padT + plotH + 14.5}
                    textAnchor="middle"
                    className="fill-[var(--surface)] text-[9.5px] font-bold"
                  >
                    Hoje
                  </text>
                </>
              ) : (
                <text
                  x={x}
                  y={padT + plotH + 14}
                  textAnchor="middle"
                  className="fill-[var(--faint)] text-[10px] font-mono-num"
                >
                  {pt.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Interactive hover hit zones */}
        {pts.map((pt, idx) => {
          const x = xOf(idx);
          const colW = plotW / Math.max(1, pts.length);
          return (
            <rect
              key={`hit-${pt.isoDate}`}
              x={x - colW / 2}
              y={padT}
              width={colW}
              height={plotH}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setHoveredIdx(idx)}
            />
          );
        })}

        {/* Hover crosshair */}
        {hovered && hoveredIdx !== null && (
          <g pointerEvents="none">
            <line
              x1={xOf(hoveredIdx)}
              y1={padT}
              x2={xOf(hoveredIdx)}
              y2={padT + plotH}
              stroke="var(--text)"
              strokeDasharray="3 3"
              opacity="0.45"
            />
            <circle
              cx={xOf(hoveredIdx)}
              cy={yOf(hovered.balance)}
              r="4.5"
              fill="var(--citron)"
              stroke="var(--ink)"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>

      {/* Hover Tooltip */}
      {hovered && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] text-[12px]">
          <span className="font-semibold text-[var(--text)]">{hovered.label}</span>
          <span className="font-mono-num font-bold text-[var(--text)]">
            Saldo: {formatCurrency(hovered.balance, currency)}
          </span>
          {hovered.inflow > 0 && (
            <span className="font-mono-num text-[var(--good)]">
              +{formatCurrency(hovered.inflow, currency)}
            </span>
          )}
          {hovered.outflow > 0 && (
            <span className="font-mono-num text-[var(--bad)]">
              −{formatCurrency(hovered.outflow, currency)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
