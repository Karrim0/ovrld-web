"use client";

import { useLanguage } from "@/contexts/language-context";

interface TrendPoint {
  label: string;
  value: number;
}

export function TrendLineChart({
  points,
  valueLabel,
  formatValue = (value) => Math.round(value).toString(),
  emptyMessage,
}: {
  points: TrendPoint[];
  valueLabel: string;
  formatValue?: (value: number) => string;
  emptyMessage?: string;
}) {
  const { t } = useLanguage();
  if (points.length === 0 || points.every((point) => point.value === 0)) {
    return (
      <div className="grid h-48 place-items-center rounded-2xl border border-dashed border-[var(--border)] text-sm text-[var(--muted)]">
        {emptyMessage ?? t("مفيش بيانات تقدم لسه.", "No progress data yet.")}
      </div>
    );
  }

  const width = 640;
  const height = 230;
  const paddingLeft = 68;
  const paddingRight = 24;
  const paddingTop = 24;
  const paddingBottom = 42;
  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;
  const maxValue = Math.max(1, ...points.map((point) => point.value));
  const minValue = Math.min(0, ...points.map((point) => point.value));
  const span = Math.max(1, maxValue - minValue);
  const coordinates = points.map((point, index) => ({
    ...point,
    x: paddingLeft + (points.length === 1 ? chartWidth / 2 : (index / (points.length - 1)) * chartWidth),
    y: paddingTop + chartHeight - ((point.value - minValue) / span) * chartHeight,
  }));
  const polyline = coordinates.map((point) => `${point.x},${point.y}`).join(" ");
  const area = `${paddingLeft},${paddingTop + chartHeight} ${polyline} ${paddingLeft + chartWidth},${paddingTop + chartHeight}`;
  const labelIndexes = new Set([0, Math.floor((points.length - 1) / 2), points.length - 1]);

  return (
    <div dir="ltr" className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full" role="img" aria-label={t(`رسم تطور ${valueLabel}`, `${valueLabel} trend chart`)}>
        <title>{t(`تطور ${valueLabel}`, `${valueLabel} trend`)}</title>
        {[0, 0.5, 1].map((ratio) => {
          const y = paddingTop + chartHeight * ratio;
          const value = maxValue - span * ratio;
          return (
            <g key={ratio}>
              <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke="currentColor" strokeOpacity="0.1" />
              <text x={paddingLeft - 10} y={y + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.72">{formatValue(Math.max(0, value))}</text>
            </g>
          );
        })}
        <polygon points={area} fill="var(--accent-soft)" />
        <polyline points={polyline} fill="none" stroke="var(--accent)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        {coordinates.map((point, index) => (
          <g key={`${point.label}-${index}`}>
            <circle cx={point.x} cy={point.y} r="4.5" fill="var(--surface)" stroke="var(--accent)" strokeWidth="3" />
            {labelIndexes.has(index) ? <text x={point.x} y={height - 12} textAnchor="middle" fontSize="12" fill="currentColor" opacity="0.72">{point.label}</text> : null}
            <title>{point.label}: {formatValue(point.value)}</title>
          </g>
        ))}
      </svg>
    </div>
  );
}
