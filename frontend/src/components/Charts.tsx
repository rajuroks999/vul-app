import { useMemo } from 'react';
import type { Transaction } from '../types';
import { formatCurrency } from '../lib/format';

interface AreaChartProps {
  transactions: Transaction[];
  currency?: string;
  height?: number;
}

export function BalanceAreaChart({ transactions, currency = 'USD', height = 220 }: AreaChartProps) {
  const { points, areaPath, linePath, min, max, labels } = useMemo(() => {
    const sorted = [...transactions].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const recent = sorted.slice(-30);
    let running = 0;
    const series = recent.map((tx) => {
      running += tx.type === 'credit' ? Number(tx.amount) : -Number(tx.amount);
      return { date: tx.created_at, value: running };
    });

    if (series.length === 0) {
      return {
        points: [],
        areaPath: '',
        linePath: '',
        min: 0,
        max: 0,
        labels: [] as { x: number; text: string }[],
      };
    }

    const width = 640;
    const padX = 8;
    const padY = 16;
    const values = series.map((s) => s.value);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal || 1;
    const stepX = (width - padX * 2) / Math.max(series.length - 1, 1);

    const pts = series.map((s, i) => {
      const x = padX + i * stepX;
      const y = padY + (1 - (s.value - minVal) / range) * (height - padY * 2);
      return { x, y, ...s };
    });

    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1].x.toFixed(1)},${height - padY} L${pts[0].x.toFixed(1)},${height - padY} Z`;

    const labelIdx = [0, Math.floor(pts.length / 2), pts.length - 1];
    const lbls = labelIdx.map((i) => ({
      x: pts[i].x,
      text: new Date(pts[i].date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    }));

    return { points: pts, areaPath: area, linePath: line, min: minVal, max: maxVal, labels: lbls };
  }, [transactions, height]);

  if (points.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-slate-400">
        No transaction data available for chart
      </div>
    );
  }

  return (
    <div className="w-full">
      <svg viewBox={`0 0 640 ${height}`} className="h-auto w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#355c84" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#355c84" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line
            key={ratio}
            x1="0"
            x2="640"
            y1={height * ratio}
            y2={height * ratio}
            stroke="#e2e8f0"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        ))}
        <path d={areaPath} fill="url(#areaFill)" />
        <path d={linePath} fill="none" stroke="#2b4a6b" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.length > 0 && (
          <circle
            cx={points[points.length - 1].x}
            cy={points[points.length - 1].y}
            r="4"
            fill="#10b981"
            stroke="white"
            strokeWidth="2"
          />
        )}
      </svg>
      <div className="mt-1 flex justify-between px-1 text-[11px] font-medium text-slate-400">
        {labels.map((l, i) => (
          <span key={i}>{l.text}</span>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
        <span>Net flow range</span>
        <span className="font-semibold text-slate-700">
          {formatCurrency(min, currency)} – {formatCurrency(max, currency)}
        </span>
      </div>
    </div>
  );
}

interface DonutProps {
  segments: { label: string; value: number; color: string }[];
  size?: number;
}

export function SpendingDonut({ segments, size = 160 }: DonutProps) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-6">
      <svg width={size} height={size} viewBox="0 0 160 160" className="shrink-0 -rotate-90">
        <circle cx="80" cy="80" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="18" />
        {segments.map((seg) => {
          const fraction = seg.value / total;
          const dash = fraction * circumference;
          const el = (
            <circle
              key={seg.label}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth="18"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
            />
          );
          offset += dash;
          return el;
        })}
      </svg>
      <div className="space-y-2">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: seg.color }} />
            <span className="text-slate-600">{seg.label}</span>
            <span className="ml-auto font-semibold text-slate-800">
              {Math.round((seg.value / total) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface BarProps {
  data: { label: string; value: number }[];
  currency?: string;
}

export function MonthlyBars({ data, currency = 'USD' }: BarProps) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex h-40 items-end gap-3">
      {data.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
          <div className="flex w-full flex-1 items-end">
            <div
              className="w-full rounded-t-md bg-gradient-to-t from-navy-700 to-navy-400 transition-all"
              style={{ height: `${Math.max((d.value / max) * 100, 4)}%` }}
              title={formatCurrency(d.value, currency)}
            />
          </div>
          <span className="text-[11px] font-medium text-slate-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
