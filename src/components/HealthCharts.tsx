import React, { useState } from 'react';
import type { PieChartSlice, ProgressChartPoint } from '../utils/healthLogic';
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';

interface HealthStatusPieChartProps {
  slices: PieChartSlice[];
  title?: string;
  subtitle?: string;
  appLanguage?: AppLanguage;
}

export const HealthStatusPieChart: React.FC<HealthStatusPieChartProps> = ({
  slices,
  title = 'Health Checkup Breakdown',
  subtitle = 'Shows how many readings are healthy vs. need extra care',
  appLanguage = 'en',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const t = SITE_STRINGS[appLanguage].charts;
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  if (total === 0) {
    return (
      <div className="glass-card-teal rounded-2xl p-6 flex flex-col justify-between min-h-[290px]">
        <div>
          <h2 className="text-base font-semibold text-[#F0FDFA]">{title}</h2>
          <p className="text-xs text-[#9CD3CB] mt-0.5">{subtitle}</p>
        </div>
        <div className="my-auto py-8 text-center">
          <p className="text-sm text-[#CBE7E3]">{t.emptyPie}</p>
        </div>
      </div>
    );
  }

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const activeSlice = hoveredIdx !== null ? slices[hoveredIdx] : null;
  const activeLabel = activeSlice
    ? t.sliceLabels[activeSlice.label] ?? activeSlice.label
    : t.totalSignals;

  return (
    <div className="glass-card-teal rounded-2xl p-6 flex flex-col justify-between">
      <div className="pb-4 border-b border-white/10">
        <h2 className="text-base font-semibold text-[#F0FDFA]">{title}</h2>
        <p className="text-xs text-[#9CD3CB] mt-0.5">{subtitle}</p>
      </div>

      <div className="pt-5 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" role="img" aria-label={title}>
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke="rgba(255, 255, 255, 0.1)"
              strokeWidth="22"
            />
            {slices.map((slice, idx) => {
              const fraction = slice.value / total;
              const dashLength = Math.max(0, fraction * circumference - 2.5);
              const dashOffset = -runningOffset;
              runningOffset += fraction * circumference;
              const isActive = hoveredIdx === idx;
              return (
                <circle
                  key={slice.label}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={isActive ? '26' : '22'}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  className="transition-all duration-200 cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
            <span className="text-2xl font-bold text-[#F0FDFA] font-mono tabular-nums">
              {activeSlice ? activeSlice.value : total}
            </span>
            <span className="text-[11px] font-medium text-[#CBE7E3] leading-tight mt-0.5 max-w-[84px] truncate">
              {activeLabel}
            </span>
          </div>
        </div>

        <ul className="flex-1 w-full space-y-2.5">
          {slices.map((slice, idx) => {
            const pct = Math.round((slice.value / total) * 100);
            const translatedLabel = t.sliceLabels[slice.label] ?? slice.label;
            return (
              <li
                key={slice.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl border transition-colors cursor-default ${
                  hoveredIdx === idx
                    ? 'bg-white/15 border-white/25'
                    : 'bg-white/7 border-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-xs font-medium text-[#F0FDFA] truncate">{translatedLabel}</span>
                </div>
                <span className="text-xs font-mono font-semibold text-[#F0FDFA] tabular-nums shrink-0">
                  {slice.value} ({pct}%)
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

interface HealthProgressLineChartProps {
  points: ProgressChartPoint[];
  title?: string;
  subtitle?: string;
  appLanguage?: AppLanguage;
}

export const HealthProgressLineChart: React.FC<HealthProgressLineChartProps> = ({
  points,
  title = 'Health Progress Over Time',
  subtitle = 'Tracks where your health started and where it is heading across checkups',
  appLanguage = 'en',
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(Math.max(0, points.length - 1));
  const safeIndex = Math.min(selectedIdx, Math.max(0, points.length - 1));
  const selected = points[safeIndex] ?? null;
  const t = SITE_STRINGS[appLanguage].charts;

  if (points.length === 0) {
    return (
      <div className="glass-card-indigo rounded-2xl p-6 flex flex-col justify-between min-h-[290px]">
        <div>
          <h2 className="text-base font-semibold text-[#F0FDFA]">{title}</h2>
          <p className="text-xs text-[#C7D2FE] mt-0.5">{subtitle}</p>
        </div>
        <div className="my-auto py-8 text-center">
          <p className="text-sm text-[#E0E7FF]">{t.emptyLine}</p>
        </div>
      </div>
    );
  }

  const width = 460;
  const height = 185;
  const padLeft = 36;
  const padRight = 22;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = points.map((pt, idx) => {
    const x = points.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (points.length - 1)) * plotW;
    const clamped = Math.max(0, Math.min(100, pt.wellnessScore));
    const y = padTop + ((100 - clamped) / 100) * plotH;
    return { x, y, pt, idx };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const firstScore = points[0].wellnessScore;
  const latestScore = points[points.length - 1].wellnessScore;
  const delta = latestScore - firstScore;

  return (
    <div className="glass-card-indigo rounded-2xl p-6 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h2 className="text-base font-semibold text-[#F0FDFA]">{title}</h2>
          <p className="text-xs text-[#C7D2FE] mt-0.5">{subtitle}</p>
        </div>
        {points.length > 1 && (
          <span
            className={`text-xs font-semibold tabular-nums ${
              delta >= 0 ? 'text-[#5EEAD4]' : 'text-[#FCD34D]'
            }`}
          >
            {delta >= 0 ? `+${delta} ${t.pointsOverall}` : `${delta} ${t.pointsOverall}`}
          </span>
        )}
      </div>

      <div className="mt-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible" role="img" aria-label={title}>
          <defs>
            <linearGradient id="velacareAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[25, 50, 75, 100].map((tick) => {
            const y = padTop + ((100 - tick) / 100) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(255, 255, 255, 0.14)"
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#9CD3CB] text-[10px] font-mono"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="url(#velacareAreaGrad)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#2DD4BF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.map((c) => {
            const isSelected = safeIndex === c.idx;
            return (
              <g
                key={`${c.pt.date}-${c.idx}`}
                className="cursor-pointer"
                onClick={() => setSelectedIdx(c.idx)}
                onMouseEnter={() => setSelectedIdx(c.idx)}
              >
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 7.5 : 5}
                  fill={isSelected ? '#818CF8' : '#2DD4BF'}
                  stroke="#091D22"
                  strokeWidth="2.5"
                />
                <text
                  x={c.x}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10px] font-mono ${isSelected ? 'fill-[#F0FDFA] font-semibold' : 'fill-[#C7D2FE]'}`}
                >
                  {c.pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {selected && (
        <div className="mt-2 px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="font-mono text-[#5EEAD4] font-medium tabular-nums mr-2">{selected.date}</span>
            <span className="font-semibold text-[#F0FDFA] truncate">{selected.summaryNote}</span>
          </div>
          <span className="font-mono font-semibold text-[#A5B4FC] tabular-nums shrink-0">
            {t.balanceScore} {selected.wellnessScore}/100
          </span>
        </div>
      )}
    </div>
  );
};
