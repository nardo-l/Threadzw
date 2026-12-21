import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BarChart3, Eye, MessageCircle, Share2, Users } from 'lucide-react';
import type { DailyActivityPoint } from '../../hooks/useDashboard';

type Metric = 'visits' | 'productViews' | 'whatsappTaps';
type Range = 7 | 30;

interface Props {
  days: DailyActivityPoint[];
  loading: boolean;
  onShare: () => void;
}

const metrics: { key: Metric; label: string; icon: React.ReactNode }[] = [
  { key: 'visits', label: 'Visits', icon: <Users size={14} /> },
  { key: 'productViews', label: 'Product views', icon: <Eye size={14} /> },
  { key: 'whatsappTaps', label: 'WhatsApp taps', icon: <MessageCircle size={14} /> }
];

const number = (value: number) => new Intl.NumberFormat('en').format(value);
const dateLabel = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export const StoreActivityCard: React.FC<Props> = ({ days, loading, onShare }) => {
  const [range, setRange] = useState<Range>(7);
  const [metric, setMetric] = useState<Metric>('visits');
  const [selected, setSelected] = useState<number | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    const node = chartRef.current;
    if (!node) return;
    const observer = new ResizeObserver(entries => {
      const next = Math.floor(entries[0]?.contentRect.width || node.clientWidth);
      if (next > 0) setWidth(next);
    });
    observer.observe(node);
    setWidth(node.clientWidth || 320);
    return () => observer.disconnect();
  }, []);

  const current = useMemo(() => days.slice(-range), [days, range]);
  const previous = useMemo(() => days.slice(-(range * 2), -range), [days, range]);
  const total = (list: DailyActivityPoint[], key: Metric) => list.reduce((sum, day) => sum + day[key], 0);
  const currentTotal = total(current, metric);
  const previousTotal = total(previous, metric);
  const allZero = current.every(day => day.visits === 0 && day.productViews === 0 && day.whatsappTaps === 0);
  const values = current.map(day => day[metric]);
  const maxValue = Math.max(4, ...values);
  const plotHeight = 126;
  const plotTop = 8;
  const plotBottom = plotTop + plotHeight;
  const svgHeight = 158;
  const leftPad = 26;
  const chartWidth = Math.max(120, width - leftPad);
  const slotWidth = chartWidth / Math.max(1, current.length);
  const barWidth = Math.max(4, slotWidth * 0.6);
  const gridValues = [...new Set([maxValue, Math.round(maxValue * 2 / 3), Math.round(maxValue / 3), 0])];
  const selectedDay = selected === null ? null : current[selected];
  const delta = currentTotal - previousTotal;
  const rangeLabel = range === 7 ? 'last 7 days' : 'last 30 days';
  const insight = useMemo(() => {
    if (currentTotal === 0) return '';
    if (metric === 'visits') {
      const best = current.reduce((winner, day) => day.visits > winner.visits ? day : winner, current[0]);
      return best?.visits ? `Your best day was ${new Date(`${best.fullDate}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })} with ${best.visits} ${best.visits === 1 ? 'visit' : 'visits'}.` : '';
    }
    if (metric === 'whatsappTaps') return `${currentTotal} ${currentTotal === 1 ? 'person tapped' : 'people tapped'} WhatsApp ${range === 7 ? 'this week' : 'in the last 30 days'}.`;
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
          return <button key={item.key} type="button" onClick={() => setMetric(item.key)} aria-pressed={isSelected} className={`min-w-0 rounded-[14px] border bg-[#F6F6F6] px-2 py-3 text-left transition-colors ${isSelected ? 'border-[1.5px] border-[#5E9E48]' : 'border-transparent'}`}>
            <span className="block truncate text-[11px] font-medium text-[#6B6B6B]">{item.label}</span>
            <span className="mt-1 block text-[25px] font-semibold leading-7 tracking-[-.04em] text-[#111]">{number(value)}</span>
            <span className={`mt-1 block whitespace-nowrap text-[9px] font-medium ${value > 0 && prior === 0 ? 'text-[#5E9E48]' : change > 0 ? 'text-[#5E9E48]' : change < 0 ? 'text-[#C34B4B]' : 'text-[#858585]'}`}>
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
        <div ref={chartRef} className="relative w-full" onKeyDown={event => { if (event.key === 'Escape') setSelected(null); }}>
          <svg width={width} height={svgHeight} viewBox={`0 0 ${width} ${svgHeight}`} role="img" aria-label={`${metrics.find(item => item.key === metric)?.label} over the last ${range} days`}>
            {gridValues.map((value, index) => {
              const y = plotBottom - (value / maxValue) * plotHeight;
              return <g key={value}><line x1={leftPad} x2={width} y1={y} y2={y} stroke="#EEEEEE" strokeWidth="1" />{index < gridValues.length && <text x={leftPad - 7} y={y + 3.5} textAnchor="end" fontSize="10" fill="#8A8A8A">{value}</text>}</g>;
            })}
            {current.map((day, index) => {
              const value = day[metric];
              const barHeight = value === 0 ? 4 : Math.max(4, (value / maxValue) * plotHeight);
              const x = leftPad + index * slotWidth + (slotWidth - barWidth) / 2;
              const y = plotBottom - barHeight;
              const isToday = index === current.length - 1;
              return <g key={day.fullDate} role="button" tabIndex={0} aria-label={`${dateLabel(day.fullDate)}: ${value} ${metric === 'visits' ? 'visits' : metric === 'productViews' ? 'product views' : 'WhatsApp taps'}`} onClick={() => setSelected(selected === index ? null : index)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(index); } }}>
                <rect x={x} y={plotTop} width={slotWidth} height={plotHeight + 5} fill="transparent" />
                <rect className="tw-activity-bar" x={x + (slotWidth - barWidth) / 2} y={y} width={barWidth} height={barHeight} rx="6" fill={value === 0 ? '#E5E5E5' : isToday ? '#5E9E48' : '#A9CF8E'} style={{ animationDelay: `${Math.min(index, 20) * 12}ms` }} />
              </g>;
            })}
          </svg>
          {selectedDay && <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg bg-[#111] px-2.5 py-1.5 text-[10px] font-medium text-white shadow-lg" style={{ left: Math.max(48, Math.min(width - 48, leftPad + (selected! + .5) * slotWidth)) }}>
            {dateLabel(selectedDay.fullDate)} · {selectedDay[metric]} {metric === 'visits' ? (selectedDay[metric] === 1 ? 'visit' : 'visits') : metric === 'productViews' ? (selectedDay[metric] === 1 ? 'product view' : 'product views') : (selectedDay[metric] === 1 ? 'WhatsApp tap' : 'WhatsApp taps')}
          </div>}
        </div>
        <div className="mt-1 grid text-[9px] text-[#8A8A8A]" style={{ gridTemplateColumns: `repeat(${current.length}, minmax(0, 1fr))` }}>
          {current.map((day, index) => <span key={day.fullDate} className={`text-center ${range === 30 && index % 5 !== 0 && index !== current.length - 1 ? 'invisible' : ''}`}>{range === 7 ? day.day : new Date(`${day.fullDate}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'UTC' })}</span>)}
        </div>
        {insight && <p className="mt-3 text-[12px] leading-5 text-[#6B6B6B]">{insight}</p>}
      </div>}
    </section>
  );
};

export default StoreActivityCard;
