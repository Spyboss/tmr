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
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LottieLight } from 'lottie-react';
import { useAuth } from '../contexts/AuthContext';
import { useAutoTour, useTour } from '../contexts/TourContext';
import { getInventoryReportAnalytics } from '../services/inventoryService';
import greetingSunrise from '../assets/lottie/greeting-sunrise.json';
import greetingSun from '../assets/lottie/greeting-sun.json';
import greetingSunset from '../assets/lottie/greeting-sunset.json';
import scooterIcon from '../assets/icons/scooter.png';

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

function MotorcycleIcon() {
  return (
    <span
      className="block h-6 w-6 bg-current"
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

function MetricCard({ icon, label, value, note, tone = 'blue', trend, trendValue, trendLabel }) {
  const tones = {
    green: 'text-green-600 dark:text-green-400',
    orange: 'text-orange-600 dark:text-orange-400',
    purple: 'text-purple-600 dark:text-purple-400',
    indigo: 'text-indigo-600 dark:text-indigo-400',
    fuchsia: 'text-fuchsia-600 dark:text-fuchsia-400',
  };

  return (
    <article className={`${card} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <p className={`text-sm font-medium ${muted}`}>{label}</p>
        <span className={`shrink-0 text-2xl ${tones[tone]}`} aria-hidden="true">{icon}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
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
      {!trend && <p className={`mt-2 text-xs ${muted}`}>{note}</p>}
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
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className={muted}>{label}</p>
      <p className="mt-0.5 font-semibold tabular-nums text-slate-950 dark:text-white">{money(payload[0].value)}</p>
    </div>
  );
}

function RevenueTrend({ rows, maxValue, value, trend, trendValue, trendLabel }) {
  const reducedMotion = useReducedMotion();
  const data = rows.map(item => ({ ...item, revenue: Number(item.revenue || 0) }));
  const hasData = data.length > 0;
  const average = hasData ? data.reduce((sum, item) => sum + item.revenue, 0) / data.length : 0;
  const lastIndex = data.length - 1;
  const ceiling = hasData ? niceCeiling(Math.max(maxValue, ...data.map(item => item.revenue))) : 1;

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
          className="mt-4 h-48 sm:h-52 [--chart-cursor:#cbd5e1] [--chart-grid:#e2e8f0] [--chart-line:#0284c7] dark:[--chart-cursor:#334155] dark:[--chart-grid:#1e293b] dark:[--chart-line:#38bdf8]"
          role="img"
          aria-label={`Monthly sales revenue: ${data.map(row => `${row.label} ${money(row.revenue)}`).join(', ')}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: 8 }}>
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
                stroke="var(--chart-line)"
                strokeWidth={2.25}
                fill="url(#dashboard-revenue-fill)"
                isAnimationActive={!reducedMotion}
                animationDuration={600}
                dot={props => <RevenueDot {...props} lastIndex={lastIndex} />}
                activeDot={props => <circle cx={props.cx} cy={props.cy} r={4.5} strokeWidth={2} className="fill-sky-600 stroke-white dark:fill-sky-400 dark:stroke-slate-900" />}
              />
            </AreaChart>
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
  const maxModelSales = Math.max(1, ...currentModels.map(row => row.sold));
  const maxRevenue = Math.max(1, ...revenue.map(row => Number(row.revenue || 0)));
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
          <MetricCard icon={<MotorcycleIcon />} label="Bikes sold this month" value={monthly.soldUnitsMTD || 0} note={unitsDeltaNote} trend={monthly.unitTrendDirection} trendValue={unitsTrendValue} trendLabel={unitsTrendLabel} tone="fuchsia" />
          <MetricCard icon={<DollarOutlined />} label="Sales revenue" value={money(monthly.revenueMTD)} note={`${percent(monthly.revenueTrendPercent)} vs last month`} trend={monthly.revenueTrendDirection} trendValue={percent(monthly.revenueTrendPercent)} trendLabel="vs last month" tone="green" />
          <MetricCard icon={<LineChartOutlined />} label="Projected month-end sales" value={`${Math.round(monthly.projectedMonthEndUnits || 0)} bikes`} note={`Target: ${monthly.targetUnits || 25} bikes`} tone="indigo" />
          <MetricCard icon={<ClockCircleOutlined />} label="90+ day stock" value={`${analytics.stockPenaltySummary?.totalUnits || 0} bikes`} note={`${analytics.stockPenaltySummary?.totalModels || 0} models · ${money(analytics.stockPenaltySummary?.totalValueAtRisk)} at risk`} tone="orange" />
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,1fr)]">
          <article data-tour="dashboard-revenue" className={`${card} p-4 sm:p-5`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-semibold text-slate-900 dark:text-white">Revenue trend</h2><p className={`mt-1 text-xs ${muted}`}>Monthly sales · last six months</p></div>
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
            {currentModels.length ? <div className="space-y-4">{currentModels.map((row, index) => <div key={row.modelId || row.modelName}>
              <div className="mb-1.5 flex justify-between gap-3 text-xs"><span className="min-w-0 truncate text-slate-700 dark:text-slate-300"><span className="mr-2 text-slate-400">0{index + 1}</span>{row.modelName}</span><strong className="shrink-0 text-slate-900 dark:text-slate-100">{row.sold} sold</strong></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-sky-600 to-cyan-400 dark:from-sky-500 dark:to-cyan-300" style={{ width: `${row.sold / maxModelSales * 100}%` }} /></div>
            </div>)}</div> : <Empty description="No bike sales recorded this month" />}
          </article>

          <article data-tour="dashboard-stock-alerts" className={`${card} p-4 sm:p-5`}>
            <div className="mb-5 flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900 dark:text-white">Stock needing attention</h2><p className={`mt-1 text-xs ${muted}`}>Available bikes held for 90 days or more</p></div><WarningOutlined aria-hidden="true" className="text-2xl text-red-600 dark:text-red-400" /></div>
            {alerts.length ? <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 dark:border-red-400/25 dark:bg-red-500/10">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-red-900 dark:text-red-200">
                  <WarningOutlined aria-hidden="true" className="text-red-600 dark:text-red-400" />
                  {stockTotalUnits} bikes need attention
                </span>
                <span className="text-xs font-medium text-red-800 dark:text-red-200">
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
