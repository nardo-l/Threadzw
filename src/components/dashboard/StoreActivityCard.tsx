import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Eye, MessageCircle, Share2, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';
import type { DailyActivityPoint } from '../../hooks/useDashboard';

type Metric = 'visits' | 'productViews' | 'whatsappTaps';
type Range = 7 | 30;

interface Props {
  days: DailyActivityPoint[];
  loading: boolean;
  onShare: () => void;
}

const metrics: { key: Metric; label: string }[] = [
  { key: 'visits', label: 'Visits' },
  { key: 'productViews', label: 'Product views' },
  { key: 'whatsappTaps', label: 'WhatsApp taps' }
];

const number = (value: number) => new Intl.NumberFormat('en').format(value);
const dateLabel = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');

export const StoreActivityCard: React.FC<Props> = ({ days, loading, onShare }) => {
  const [range, setRange] = useState<Range>(7);
  const [metric, setMetric] = useState<Metric>('visits');
  const [selected, setSelected] = useState<number | null>(null);
  const [width, setWidth] = useState(320);
  const [reduceMotion, setReduceMotion] = useState(false);
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loading) return;
    const node = chartRef.current;
    if (!node) return;
    const observer = new ResizeObserver(entries => {
      const next = Math.floor(entries[0]?.contentRect.width || node.clientWidth);
      if (next > 0) setWidth(next);
    });
    observer.observe(node);
    setWidth(node.clientWidth || 320);
    return () => observer.disconnect();
  }, [loading]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  const current = useMemo(() => days.slice(-range), [days, range]);
  const previous = useMemo(() => days.slice(-(range * 2), -range), [days, range]);
  const total = (list: DailyActivityPoint[], key: Metric) => list.reduce((sum, day) => sum + day[key], 0);
  const currentTotal = total(current, metric);
  const previousTotal = total(previous, metric);
  const allZero = current.every(day => day.visits === 0 && day.productViews === 0 && day.whatsappTaps === 0);
  const values = current.map(day => day[metric]);
  const maxValue = Math.max(4, ...values);
  const gridValues = [maxValue, Math.round(maxValue / 2), 0];
  const chartLeft = 26;
  const chartRight = 4;
  const slotWidth = (width - chartLeft - chartRight) / Math.max(1, current.length);
  const barWidth = Math.max(4, slotWidth * 0.6);
  const selectedDay = selected === null ? null : current[selected];
  const rangeLabel = range === 7 ? 'last 7 days' : 'last 30 days';
  const insight = useMemo(() => {
    if (currentTotal === 0) return '';
    if (metric === 'visits') {
      const best = current.reduce((winner, day) => day.visits > winner.visits ? day : winner, current[0]);
      return best?.visits ? `Your best day was ${new Date(`${best.fullDate}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })} with ${best.visits} ${best.visits === 1 ? 'visit' : 'visits'}.` : '';
    }
    if (metric === 'whatsappTaps') return `${currentTotal} WhatsApp ${currentTotal === 1 ? 'tap' : 'taps'} ${range === 7 ? 'this week' : 'in the last 30 days'}.`;
    return `${currentTotal} product ${currentTotal === 1 ? 'view' : 'views'} ${range === 7 ? 'this week' : 'in the last 30 days'}.`;
  }, [current, currentTotal, metric, range]);

  useEffect(() => { setSelected(null); }, [range, metric]);

  if (loading) {
    return <section className="seller-dashboard-card rounded-[22px] bg-white p-5 shadow-[0_5px_22px_rgba(17,17,17,.045)]" aria-label="Loading store activity">
      <div className="mb-5 flex items-center justify-between"><div className="h-5 w-40 animate-pulse rounded bg-[#EEEEEE]" /><div className="h-8 w-24 animate-pulse rounded-full bg-[#EEEEEE]" /></div>
      <div className="grid grid-cols-3 gap-2">{metrics.map(item => <div key={item.key} className="h-[88px] animate-pulse rounded-[14px] bg-[#F6F6F6]" />)}</div>
      <div className="mt-5 h-[170px] animate-pulse rounded-xl bg-[#F6F6F6]" />
    </section>;
  }

  return (
    <section className="seller-dashboard-card rounded-[22px] bg-white p-5 shadow-[0_5px_22px_rgba(17,17,17,.045)]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-[18px] font-semibold tracking-[-.02em] text-[#111]">Your store activity</h3>
        <div className="flex h-8 shrink-0 items-center rounded-full bg-[#F1F1F1] p-0.5" role="group" aria-label="Activity date range">
          {[7, 30].map(value => <button key={value} type="button" onClick={() => setRange(value as Range)} aria-pressed={range === value} className={`h-7 min-w-10 rounded-full px-3 text-[11px] font-semibold transition-colors ${range === value ? 'bg-[#111] text-white' : 'text-[#6B6B6B]'}`}>{value}D</button>)}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {metrics.map(item => {
          const value = total(current, item.key);
          const prior = total(previous, item.key);
          const change = value - prior;
          const isSelected = metric === item.key;
          const metricClassName = isSelected
            ? "min-w-0 rounded-[14px] border-[1.5px] border-[#5E9E48] bg-[#F6F6F6] px-1.5 py-3 text-left transition-colors"
            : "min-w-0 rounded-[14px] border border-transparent bg-[#F6F6F6] px-1.5 py-3 text-left transition-colors";
          const changeClassName = value > 0 && prior === 0
            ? "text-[#5E9E48]"
            : change > 0
              ? "text-[#5E9E48]"
              : change < 0
                ? "text-[#C34B4B]"
                : "text-[#858585]";
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setMetric(item.key)}
              aria-pressed={isSelected}
              className={metricClassName}
            >
              <span className="block truncate text-[12px] font-medium text-[#6B6B6B]">{item.label}</span>
              <span className="mt-1 block text-[26px] font-semibold leading-7 tracking-[-.04em] text-[#111]">{number(value)}</span>
              <span className={`mt-1 block whitespace-nowrap text-[9px] font-medium ${changeClassName}`}>
                {value > 0 && prior === 0 ? 'New' : change === 0 ? 'Same as before' : `${change > 0 ? '+' : ''}${change} vs ${rangeLabel}`}
              </span>
            </button>;
        })}
      </div>

      {allZero ? <div className="flex min-h-[178px] flex-col items-center justify-center py-7 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF5E7] text-[#5E9E48]"><Share2 size={18} /></span>
        <p className="mt-3 text-[13px] font-medium text-[#333]">No visits yet. Share your link to get your first one.</p>
        <button type="button" onClick={onShare} className="mt-3 inline-flex h-9 items-center gap-2 rounded-full bg-[#111] px-4 text-[12px] font-semibold text-white">Share link <ArrowRight size={14} /></button>
      </div> : <div className="mt-4">
        <div ref={chartRef} className="relative w-full">
          <BarChart width={Math.max(1, width)} height={158} data={current} margin={{ top: 8, right: chartRight, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#EEEEEE" vertical={false} />
            <XAxis dataKey="fullDate" height={20} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8A8A8A' }} interval={0}
              tickFormatter={(value, index) => range === 7 ? (current[index]?.day || '') : (index % 5 === 0 || index === current.length - 1 ? new Date(`${value}T12:00:00Z`).getUTCDate().toString() : '')} />
            <YAxis width={chartLeft} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8A8A8A' }} domain={[0, maxValue]} ticks={gridValues} allowDecimals={false} />
            <Bar dataKey={metric} barSize={barWidth} minPointSize={4} radius={[6, 6, 0, 0]} isAnimationActive={!reduceMotion} animationDuration={420} animationEasing="ease-out"
              onClick={(_, index) => setSelected(typeof index === 'number' ? index : null)}>
              {current.map((day, index) => <Cell key={day.fullDate} fill={day[metric] === 0 ? '#E5E5E5' : index === current.length - 1 ? '#5E9E48' : '#A9CF8E'} />)}
            </Bar>
          </BarChart>
          {selectedDay && <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg bg-[#111] px-2.5 py-1.5 text-[10px] font-medium text-white shadow-lg" style={{ left: Math.max(48, Math.min(width - 48, chartLeft + (selected! + .5) * slotWidth)) }}>
            {dateLabel(selectedDay.fullDate)} · {selectedDay[metric]} {metric === 'visits' ? (selectedDay[metric] === 1 ? 'visit' : 'visits') : metric === 'productViews' ? (selectedDay[metric] === 1 ? 'product view' : 'product views') : (selectedDay[metric] === 1 ? 'WhatsApp tap' : 'WhatsApp taps')}
          </div>}
        </div>
        {insight && <p className="mt-3 text-[12px] leading-5 text-[#6B6B6B]">{insight}</p>}
      </div>}
    </section>
  );
};

export default StoreActivityCard;
