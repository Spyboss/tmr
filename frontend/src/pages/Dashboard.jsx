import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Empty, Spin } from 'antd';
import {
  ArrowDownOutlined,
  ArrowRightOutlined,
  ArrowUpOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CompassOutlined,
  DashboardOutlined,
  DollarOutlined,
  FileTextOutlined,
  LineChartOutlined,
  PlusOutlined,
  ReloadOutlined,
  ShoppingCartOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LottieLight } from 'lottie-react';
import { useAuth } from '../contexts/AuthContext';
import { useAutoTour, useTour } from '../contexts/TourContext';
import { getInventoryReportAnalytics } from '../services/inventoryService';
import greetingSunrise from '../assets/lottie/greeting-sunrise.json';
import greetingSun from '../assets/lottie/greeting-sun.json';
import greetingSunset from '../assets/lottie/greeting-sunset.json';
import scooterIcon from '../assets/icons/scooter.png';
import firstPlaceRibbon from '../assets/icons/first-place-ribbon.png';
import secondPlaceRibbon from '../assets/icons/second-place-ribbon.png';
import thirdPlaceRibbon from '../assets/icons/third-place-ribbon.png';
import metricBikes from '../assets/icons/metric-bikes.png';
import metricRevenue from '../assets/icons/metric-revenue.png';
import metricAnalytics from '../assets/icons/metric-analytics.png';
import metricStock from '../assets/icons/metric-stock.png';
import { getBikeModelImage } from '../utils/bikeImages';

const podiumRankIcons = { 1: firstPlaceRibbon, 2: secondPlaceRibbon, 3: thirdPlaceRibbon };

function MetricWatermarkIcon({ src, className = 'block h-20 w-20 bg-current' }) {
  return (
    <span
      className={className}
      style={{
        maskImage: `url(${src})`,
        WebkitMaskImage: `url(${src})`,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
      }}
    />
  );
}

const money = value => `Rs. ${Number(value || 0).toLocaleString('en-LK', { maximumFractionDigits: 0 })}`;
const percent = value => `${Math.abs(Number(value || 0) * 100).toFixed(1)}%`;
const card = 'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/80';
const muted = 'text-slate-500 dark:text-slate-400';

const trendTone = trend => trend === 'increasing'
  ? 'bg-emerald-500 text-white shadow-sm dark:bg-emerald-400 dark:text-emerald-950'
  : trend === 'decreasing'
    ? 'bg-rose-500 text-white shadow-sm dark:bg-rose-400 dark:text-rose-950'
    : 'bg-slate-500 text-white shadow-sm dark:bg-slate-600 dark:text-white';

function TrendBadge({ trend, value, label, srLabel }) {
  const icon = trend === 'increasing' ? <ArrowUpOutlined /> : trend === 'decreasing' ? <ArrowDownOutlined /> : null;
  return (
    <span role="img" aria-label={srLabel} className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium leading-4 ${trendTone(trend)}`}>
        {icon}
        {value}
      </span>
      {label && <span className={`text-xs ${muted}`}>{label}</span>}
    </span>
  );
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => (
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  ));
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return undefined;
    const onChange = event => setReduced(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function GreetingSticker({ asset, emoji }) {
  const reduced = useReducedMotion();
  if (reduced) {
    return <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center text-3xl sm:h-12 sm:w-12">{emoji}</span>;
  }
  return (
    <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center sm:h-12 sm:w-12">
      <LottieLight src={asset} loop autoplay className="h-full w-full" />
    </span>
  );
}

function MotorcycleIcon({ className = 'h-6 w-6' }) {
  return (
    <span
      className={`block ${className} bg-current`}
      style={{
        maskImage: `url(${scooterIcon})`,
        WebkitMaskImage: `url(${scooterIcon})`,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
      }}
      aria-hidden="true"
    />
  );
}

function MetricCard({ icon, label, value, note, noteClassName, tone = 'blue', trend, trendValue, trendLabel, watermark }) {
  const tones = {
    green: 'text-green-600 dark:text-green-400',
    orange: 'text-orange-600 dark:text-orange-400',
    purple: 'text-purple-600 dark:text-purple-400',
    indigo: 'text-indigo-600 dark:text-indigo-400',
    fuchsia: 'text-fuchsia-600 dark:text-fuchsia-400',
  };
  const badges = {
    green: 'bg-green-100 text-green-600 dark:bg-green-400/15 dark:text-green-400',
    orange: 'bg-orange-100 text-orange-600 dark:bg-orange-400/15 dark:text-orange-400',
    purple: 'bg-purple-100 text-purple-600 dark:bg-purple-400/15 dark:text-purple-400',
    indigo: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-400',
    fuchsia: 'bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-400/15 dark:text-fuchsia-400',
  };
  const surfaces = {
    fuchsia: 'border-fuchsia-200/70 bg-gradient-to-br from-white via-fuchsia-50/40 to-fuchsia-100/80 dark:border-fuchsia-400/20 dark:from-slate-900/80 dark:via-slate-900/80 dark:to-fuchsia-500/[0.14]',
    green: 'border-green-200/70 bg-gradient-to-br from-white via-green-50/40 to-green-100/80 dark:border-green-400/20 dark:from-slate-900/80 dark:via-slate-900/80 dark:to-green-500/[0.14]',
    indigo: 'border-indigo-200/70 bg-gradient-to-br from-white via-indigo-50/40 to-indigo-100/80 dark:border-indigo-400/20 dark:from-slate-900/80 dark:via-slate-900/80 dark:to-indigo-500/[0.14]',
    orange: 'border-orange-200/70 bg-gradient-to-br from-white via-orange-50/40 to-orange-100/80 dark:border-orange-400/20 dark:from-slate-900/80 dark:via-slate-900/80 dark:to-orange-500/[0.14]',
  };

  return (
    <article className={`relative overflow-hidden rounded-xl border shadow-sm ${surfaces[tone] || card} p-4`}>
      {watermark && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-2 right-2 z-0 leading-none opacity-[0.18] dark:opacity-[0.24] ${tones[tone]}`}
          style={{
            maskImage: 'linear-gradient(to top left, rgba(0,0,0,1) 0%, rgba(0,0,0,0.9) 30%, rgba(0,0,0,0.5) 58%, rgba(0,0,0,0.15) 82%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to top left, rgba(0,0,0,1) 0%, rgba(0,0,0,0.9) 30%, rgba(0,0,0,0.5) 58%, rgba(0,0,0,0.15) 82%, transparent 100%)',
          }}
        >
          {watermark}
        </span>
      )}
      <div className="relative z-10 flex items-start gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl ${badges[tone] || badges.purple}`} aria-hidden="true">{icon}</span>
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-medium ${muted}`}>{label}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <p className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-2xl">{value}</p>
            {trend && trendValue && (
              <TrendBadge
                trend={trend}
                value={trendValue}
                label={trendLabel}
                srLabel={`${label}: ${value}, ${trendValue} ${trendLabel || ''}`.trim()}
              />
            )}
          </div>
          {!trend && <p className={`mt-1.5 text-xs ${noteClassName || muted}`}>{note}</p>}
        </div>
      </div>
    </article>
  );
}

function niceCeiling(value) {
  const target = Math.max(Number(value) || 0, 1) * 1.18;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = magnitude / 2;
  return Math.ceil(target / step) * step;
}

function MonthTick({ x, y, payload, index, lastIndex }) {
  const tickIndex = index ?? payload.index;
  const textAnchor = tickIndex === 0 ? 'start' : tickIndex === lastIndex ? 'end' : 'middle';
  return (
    <text
      x={x}
      y={y + 12}
      textAnchor={textAnchor}
      className={tickIndex === lastIndex
        ? 'fill-sky-700 text-[11px] font-semibold dark:fill-sky-300'
        : 'fill-slate-500 text-[11px] dark:fill-slate-400'}
    >
      {payload.value}
    </text>
  );
}

function RevenueDot({ cx, cy, index, lastIndex }) {
  if (cx == null || cy == null) return null;
  if (index === lastIndex) {
    return (
      <g>
        <circle cx={cx} cy={cy} r={9} fill="var(--chart-line)" opacity={0.14} />
        <circle cx={cx} cy={cy} r={4} strokeWidth={2} className="fill-sky-600 stroke-white dark:fill-sky-400 dark:stroke-slate-900" />
      </g>
    );
  }
  return <circle cx={cx} cy={cy} r={2.75} strokeWidth={1.75} className="fill-white stroke-sky-600 dark:fill-slate-900 dark:stroke-sky-400" />;
}

function RevenueTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const current = payload.find(item => item.dataKey === 'revenue');
  const previous = payload.find(item => item.dataKey === 'previousYearRevenue');
  if (!current && !previous) return null;
  const previousLabel = previous?.payload?.previousYearLabel;
  return (
    <div className="min-w-[170px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className={muted}>{label}</p>
      {current && (
        <div className="mt-1 flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-sky-600 dark:bg-sky-400" />
            This year
          </span>
          <span className="font-semibold tabular-nums text-slate-950 dark:text-white">{money(current.value)}</span>
        </div>
      )}
      {previous && (
        <div className="mt-0.5 flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span aria-hidden="true" className="w-3 border-t-2 border-dotted border-slate-400 dark:border-slate-500" />
            Last year{previousLabel ? ` (${previousLabel})` : ''}
          </span>
          <span className="font-medium tabular-nums text-slate-700 dark:text-slate-200">{money(previous.value)}</span>
        </div>
      )}
    </div>
  );
}

function RevenueTrend({ rows, maxValue, value, trend, trendValue, trendLabel }) {
  const reducedMotion = useReducedMotion();
  const data = rows.map(item => ({
    ...item,
    revenue: Number(item.revenue || 0),
    previousYearRevenue: Number(item.previousYearRevenue || 0),
  }));
  const hasData = data.length > 0;
  const hasPreviousYear = hasData && data.some(item => item.previousYearRevenue > 0);
  const average = hasData ? data.reduce((sum, item) => sum + item.revenue, 0) / data.length : 0;
  const lastIndex = data.length - 1;
  const ceiling = hasData
    ? niceCeiling(Math.max(maxValue, ...data.map(item => item.revenue), ...data.map(item => item.previousYearRevenue)))
    : 1;
  const ariaLabel = hasData
    ? `Monthly sales revenue: ${data.map(row => `${row.label} ${money(row.revenue)}${hasPreviousYear ? `, last year ${money(row.previousYearRevenue)}` : ''}`).join('; ')}`
    : '';

  return (
    <div className="mt-1">
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <strong className="text-2xl font-semibold tabular-nums tracking-tight text-slate-950 dark:text-white sm:text-[28px]">{value}</strong>
          {trendValue && (
            <TrendBadge
              trend={trend}
              value={trendValue}
              label={trendLabel}
              srLabel={`Sales revenue: ${value}, ${trendValue} ${trendLabel || ''}`.trim()}
            />
          )}
        </div>
        {hasData && (
          <p className={`mb-1 text-xs ${muted}`}>
            {data.length}-month avg <span className="font-medium tabular-nums text-slate-700 dark:text-slate-300">{money(average)}</span>
          </p>
        )}
      </div>

      {hasData ? (
        <div
          className="mt-4 h-48 sm:h-52 [--chart-cursor:#cbd5e1] [--chart-grid:#e2e8f0] [--chart-line:#0284c7] [--chart-prev:#64748b] dark:[--chart-cursor:#334155] dark:[--chart-grid:#1e293b] dark:[--chart-line:#38bdf8] dark:[--chart-prev:#94a3b8]"
          role="img"
          aria-label={ariaLabel}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: 8 }}>
              <defs>
                <linearGradient id="dashboard-revenue-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-line)" stopOpacity={0.24} />
                  <stop offset="100%" stopColor="var(--chart-line)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--chart-grid)" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} interval={0} tick={props => <MonthTick {...props} lastIndex={lastIndex} />} />
              <YAxis hide domain={[0, ceiling]} />
              <Tooltip
                cursor={{ stroke: 'var(--chart-cursor)', strokeWidth: 1 }}
                content={<RevenueTooltip />}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="This year"
                stroke="var(--chart-line)"
                strokeWidth={2.25}
                fill="url(#dashboard-revenue-fill)"
                isAnimationActive={!reducedMotion}
                animationDuration={600}
                dot={props => <RevenueDot {...props} lastIndex={lastIndex} />}
                activeDot={props => <circle cx={props.cx} cy={props.cy} r={4.5} strokeWidth={2} className="fill-sky-600 stroke-white dark:fill-sky-400 dark:stroke-slate-900" />}
              />
              {hasPreviousYear && (
                <Line
                  type="monotone"
                  dataKey="previousYearRevenue"
                  name="Last year"
                  stroke="var(--chart-prev)"
                  strokeWidth={1.75}
                  strokeDasharray="2 5"
                  strokeLinecap="round"
                  dot={{ r: 2.25, fill: 'var(--chart-prev)', strokeWidth: 0 }}
                  activeDot={{ r: 4.5, fill: 'var(--chart-prev)', strokeWidth: 0 }}
                  isAnimationActive={!reducedMotion}
                  animationDuration={600}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : <Empty className="py-10" description="No revenue data for this period" />}
    </div>
  );
}

export default function Dashboard() {
  const { startTour } = useTour();
  useAutoTour('dashboard');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const { user } = useAuth();

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setAnalytics(await getInventoryReportAnalytics());
    } catch (loadError) {
      console.error('Could not load dashboard analytics:', loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const monthly = analytics?.monthlyPerformance || {};
  const revenue = analytics?.revenueSeries || [];
  const modelRows = analytics?.salesByModelPerMonth?.rows || [];
  const alerts = analytics?.stockPenaltyAlerts || [];
  const stockSummary = analytics?.stockPenaltySummary || {};
  const stockTotalUnits = Number(stockSummary.totalUnits ?? alerts.reduce((sum, row) => sum + Number(row.agedUnits || 0), 0));
  const stockTotalModels = Number(stockSummary.totalModels ?? alerts.length);
  const stockTotalValueAtRisk = Number(stockSummary.totalValueAtRisk ?? alerts.reduce((sum, row) => sum + Number(row.stockValueAtRisk || 0), 0));
  const monthKey = monthly.monthKey;
  const currentModels = useMemo(
    () => modelRows
      .map(row => ({ ...row, sold: Number(row.months?.[monthKey] || 0) }))
      .filter(row => row.sold > 0)
      .sort((a, b) => b.sold - a.sold || a.modelName.localeCompare(b.modelName))
      .slice(0, 5),
    [modelRows, monthKey]
  );
  const podiumTop = currentModels.slice(0, 3).map((row, index) => ({ row, rank: index + 1 }));
  const podiumArrangement = podiumTop.length === 3 ? [podiumTop[1], podiumTop[0], podiumTop[2]] : podiumTop;
  const podiumRest = currentModels.slice(3, 5).map((row, index) => ({ row, rank: index + 4 }));
  const maxRevenue = Math.max(1, ...revenue.map(row => Number(row.revenue || 0)));
  const hasPreviousYearRevenue = revenue.some(row => Number(row.previousYearRevenue || 0) > 0);
  const target = Math.max(1, Number(monthly.targetUnits || 25));
  const progress = Math.min(100, Math.max(0, Number(monthly.soldUnitsMTD || 0) / target * 100));
  const firstName = user?.name?.trim()?.split(/\s+/)[0] || user?.email?.split('@')[0] || 'there';
  const now = new Date();
  const dateLabel = new Intl.DateTimeFormat('en-LK', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Asia/Colombo',
  }).format(now);
  const colomboHour = Number(new Intl.DateTimeFormat('en-LK', {
    hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Colombo',
  }).format(now));
  const greeting = colomboHour < 12
    ? { text: 'Good morning', emoji: '🌅', asset: greetingSunrise }
    : colomboHour < 17
      ? { text: 'Good afternoon', emoji: '☀️', asset: greetingSun }
      : { text: 'Good evening', emoji: '🌇', asset: greetingSunset };
  const unitsDelta = Number(monthly.soldUnitsMTD || 0) - Number(monthly.lastMonthSamePeriodUnits || 0);
  const unitsDeltaNote = unitsDelta === 0
    ? 'Same as last month'
    : `${Math.abs(unitsDelta)} ${Math.abs(unitsDelta) === 1 ? 'bike' : 'bikes'} ${unitsDelta > 0 ? 'more' : 'fewer'} than last month`;
  const unitsTrendValue = `${Math.abs(unitsDelta)} ${Math.abs(unitsDelta) === 1 ? 'bike' : 'bikes'}`;
  const unitsTrendLabel = unitsDelta === 0 ? 'same as last month' : `${unitsDelta > 0 ? 'more' : 'fewer'} than last month`;

  return (
    <main className="mx-auto max-w-[1600px] space-y-4 px-4 py-5 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <GreetingSticker asset={greeting.asset} emoji={greeting.emoji} />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-[28px]">{greeting.text}, {firstName}</h1>
            <p className={`mt-1 text-sm ${muted}`}>{dateLabel}</p>
          </div>
        </div>
        <div data-tour="dashboard-quick-actions" className="flex flex-wrap items-center gap-2">
          <Link to="/inventory/add" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"><PlusOutlined /> Add stock</Link>
          <Link to="/bills/new" className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"><ShoppingCartOutlined /> New sale</Link>
          <Button aria-label="Refresh dashboard" icon={<ReloadOutlined />} onClick={load} loading={loading} size="large" />
          <Button icon={<CompassOutlined />} onClick={() => startTour('dashboard')}>Take a tour</Button>
        </div>
      </header>

      {loading && <div data-tour-wait="dashboard-loading" className={`${card} flex min-h-64 items-center justify-center`}><Spin size="large" /></div>}
      {!loading && error && <Alert type="error" showIcon message="Dashboard data could not be loaded" description="Your other pages are still available. Try refreshing the dashboard." action={<Button icon={<ReloadOutlined />} onClick={load}>Retry</Button>} />}

      {!loading && !error && analytics && <>
        <section data-tour="dashboard-metrics" aria-label="Key business metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard icon={<MotorcycleIcon className="h-5 w-5" />} watermark={<img src={metricBikes} alt="" className="h-20 w-20 object-contain" />} label="Bikes sold this month" value={monthly.soldUnitsMTD || 0} note={unitsDeltaNote} trend={monthly.unitTrendDirection} trendValue={unitsTrendValue} trendLabel={unitsTrendLabel} tone="fuchsia" />
          <MetricCard icon={<DollarOutlined />} watermark={<img src={metricRevenue} alt="" className="h-20 w-20 object-contain" />} label="Sales revenue" value={money(monthly.revenueMTD)} note={`${percent(monthly.revenueTrendPercent)} vs last month`} trend={monthly.revenueTrendDirection} trendValue={percent(monthly.revenueTrendPercent)} trendLabel="vs last month" tone="green" />
          <MetricCard icon={<LineChartOutlined />} watermark={<MetricWatermarkIcon src={metricAnalytics} />} label="Projected month-end sales" value={`${Math.round(monthly.projectedMonthEndUnits || 0)} bikes`} note={`Target: ${monthly.targetUnits || 25} bikes`} tone="indigo" />
          <MetricCard icon={<ClockCircleOutlined />} watermark={<img src={metricStock} alt="" className="h-20 w-20 object-contain" />} label="90+ day stock" value={`${analytics.stockPenaltySummary?.totalUnits || 0} bikes`} note={`${analytics.stockPenaltySummary?.totalModels || 0} models · ${money(analytics.stockPenaltySummary?.totalValueAtRisk)} at risk`} noteClassName="text-red-700 dark:text-red-300" tone="orange" />
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,1fr)]">
          <article data-tour="dashboard-revenue" className={`${card} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="font-semibold text-slate-900 dark:text-white">Revenue trend</h2>
                  {hasPreviousYearRevenue && (
                    <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-sky-600 dark:bg-sky-400" />
                        This year
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className="w-4 border-t-2 border-dotted border-slate-400 dark:border-slate-500" />
                        Last year
                      </span>
                    </span>
                  )}
                </div>
                <p className={`mt-1 text-xs ${muted}`}>{hasPreviousYearRevenue ? 'Monthly sales · last six months vs last year' : 'Monthly sales · last six months'}</p>
              </div>
              <Link className="text-xs font-medium text-sky-700 hover:text-sky-600 dark:text-sky-300" to="/inventory/report">Full report <ArrowRightOutlined /></Link>
            </div>
            <RevenueTrend
              rows={revenue}
              maxValue={maxRevenue}
              value={money(monthly.revenueMTD)}
              trend={monthly.revenueTrendDirection}
              trendValue={percent(monthly.revenueTrendPercent)}
              trendLabel="vs last month"
            />
          </article>

          <article data-tour="dashboard-sales-pace" className={`${card} p-4 sm:p-5`}>
            <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900 dark:text-white">Sales pace</h2><p className={`mt-1 text-xs ${muted}`}>{monthly.monthLabel || 'This month'}</p></div><DashboardOutlined aria-hidden="true" className="text-2xl text-sky-600 dark:text-sky-400" /></div>
            <div className="mt-4 flex items-end gap-2"><strong className="text-4xl font-semibold tracking-tight text-slate-950 dark:text-white">{monthly.soldUnitsMTD || 0}</strong><span className={`mb-1 text-sm ${muted}`}>bikes sold</span></div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-sky-600 to-cyan-400 dark:from-sky-500 dark:to-cyan-300" style={{ width: `${progress}%` }} /></div>
            <div className={`mt-2 flex justify-between text-xs ${muted}`}><span>Progress toward monthly target</span><span>{monthly.targetUnits || 25}</span></div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70"><p className={`text-[11px] ${muted}`}>Expected by today</p><strong className="mt-1 block text-lg text-slate-900 dark:text-slate-100">{Math.round(monthly.expectedUnitsByToday || 0)} bikes</strong></div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70"><p className={`text-[11px] ${muted}`}>Month-end projection</p><strong className="mt-1 block text-lg text-slate-900 dark:text-slate-100">{Math.round(monthly.projectedMonthEndUnits || 0)} bikes</strong></div>
            </div>
          </article>
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <article data-tour="dashboard-models" className={`${card} p-4 sm:p-5`}>
            <div className="mb-5 flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900 dark:text-white">Top-selling models</h2><p className={`mt-1 text-xs ${muted}`}>Units sold this month</p></div><Link to="/inventory/report" className="text-xs font-medium text-sky-700 dark:text-sky-300">View report <ArrowRightOutlined /></Link></div>
            {currentModels.length ? <>
              <div className="grid grid-cols-3 items-end gap-2 sm:gap-3">{podiumArrangement.map(({ row, rank }) => {
                const image = getBikeModelImage(row.modelName);
                const isFirst = rank === 1;
                const tone = isFirst
                  ? { card: 'border-amber-300/80 bg-amber-50/70 shadow-sm dark:border-amber-400/30 dark:bg-amber-400/[0.07]', sold: 'text-amber-700 dark:text-amber-300' }
                  : rank === 2
                    ? { card: 'border-slate-300 bg-slate-100/80 dark:border-slate-400/40 dark:bg-slate-400/10', sold: 'text-slate-600 dark:text-slate-300' }
                    : { card: 'border-orange-300/80 bg-orange-50/70 dark:border-orange-400/30 dark:bg-orange-400/[0.08]', sold: 'text-orange-800 dark:text-orange-300' };
                const rankIcon = podiumRankIcons[rank];
                return <div key={row.modelId || row.modelName} className={`relative flex min-w-0 flex-col items-center rounded-xl border px-2 pb-3 text-center ${tone.card} ${isFirst ? 'pt-6' : 'pt-4'}`}>
                  {isFirst && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-950 shadow-sm">Top seller</span>}
                  {rankIcon && <img src={rankIcon} alt={`Rank ${rank}`} className="absolute -left-2 -top-3 h-9 w-9 drop-shadow-sm" />}
                  {image
                    ? <img src={image} alt="" loading="lazy" className={`w-full object-contain drop-shadow-md dark:drop-shadow-[0_10px_12px_rgba(0,0,0,0.45)] ${isFirst ? 'h-28' : 'h-24'}`} />
                    : <span className={`grid w-full place-items-center rounded-lg bg-slate-100/70 text-slate-400 ring-1 ring-slate-200/80 dark:bg-slate-800/60 dark:text-slate-500 dark:ring-slate-700 ${isFirst ? 'h-28' : 'h-24'}`}><MotorcycleIcon /></span>}
                  <p className="mt-2 w-full truncate text-xs font-semibold text-slate-900 dark:text-slate-100">{row.modelName}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400"><strong className={`text-base font-semibold tabular-nums ${tone.sold}`}>{row.sold}</strong> sold</p>
                </div>;
              })}</div>
              {podiumRest.length > 0 && <div className="mt-4 space-y-2">{podiumRest.map(({ row, rank }) => {
                const image = getBikeModelImage(row.modelName);
                return <div key={row.modelId || row.modelName} className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900/40">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">{rank}</span>
                  {image
                    ? <img src={image} alt="" loading="lazy" className="h-12 w-16 shrink-0 object-contain drop-shadow-sm" />
                    : <span className="grid h-12 w-16 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"><MotorcycleIcon /></span>}
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">{row.modelName}</p>
                    <p className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400"><strong className="text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">{row.sold}</strong> sold</p>
                  </div>
                </div>;
              })}</div>}
            </> : <Empty description="No bike sales recorded this month" />}
          </article>

          <article data-tour="dashboard-stock-alerts" className={`${card} p-4 sm:p-5`}>
            <div className="mb-5 flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900 dark:text-white">Stock needing attention</h2><p className={`mt-1 text-xs ${muted}`}>Available bikes held for 90 days or more</p></div><WarningOutlined aria-hidden="true" className="text-2xl text-red-700 dark:text-red-600" /></div>
            {alerts.length ? <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-red-300 bg-red-100 px-3 py-2.5 dark:border-red-400/40 dark:bg-red-500/20">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-red-900 dark:text-red-100">
                  <WarningOutlined aria-hidden="true" className="text-red-700 dark:text-red-300" />
                  {stockTotalUnits} bikes need attention
                </span>
                <span className="text-xs font-medium text-red-700 dark:text-red-300">
                  {stockTotalModels} models &middot; {money(stockTotalValueAtRisk)} at risk
                </span>
              </div>
              <div className="space-y-2">{alerts.slice(0, 4).map(row => <Link key={row.modelId || row.modelName} to="/inventory/report" className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 transition hover:border-red-300 hover:bg-red-50/40 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-red-400/40 dark:hover:bg-red-500/5">
                <span className="min-w-0">
                  <strong className="block truncate text-xs font-medium text-slate-800 dark:text-slate-200">{row.modelName}</strong>
                  <small className="mt-1 block text-xs">
                    <span className="font-medium text-red-700 dark:text-red-300">Oldest: {row.oldestAgeDays} days</span>
                    <span className={`ml-2 ${muted}`}>{money(row.stockValueAtRisk)} at risk</span>
                  </small>
                </span>
                <span className="shrink-0 rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm dark:bg-red-500">{row.agedUnits} bikes</span>
              </Link>)}</div>
            </> : <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300"><CheckCircleOutlined /> No available bikes have crossed the 90-day threshold.</div>}
            <Link to="/inventory/report" className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-sky-700 dark:text-sky-300">Open inventory analytics <ArrowRightOutlined /></Link>
          </article>
        </section>
      </>}
    </main>
  );
}
