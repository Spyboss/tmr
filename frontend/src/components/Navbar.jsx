import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  BankOutlined,
  BarChartOutlined,
  CloseOutlined,
  DashboardOutlined,
  EllipsisOutlined,
  FileSearchOutlined,
  FileTextOutlined,
  InboxOutlined,
  LineChartOutlined,
  MenuOutlined,
  MoonOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  SunOutlined,
  ToolOutlined,
} from '@ant-design/icons';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useShortcutHelp } from '../contexts/ShortcutHelpContext';
import { getVerificationStatus } from '../services/verification';
import { getInventoryReportAnalytics } from '../services/inventoryService';
import NotificationBell from './NotificationBell';
import apiClient from '../config/apiClient';

const sections = [
  { label: 'Workspace', links: [
    { label: 'Dashboard', to: '/', icon: <DashboardOutlined /> },
    { label: 'Tools', to: '/tools', icon: <ToolOutlined /> },
  ] },
  { label: 'Sales', links: [
    { label: 'Bills', to: '/bills', icon: <FileTextOutlined /> },
    { label: 'Create bill', to: '/bills/new', icon: <PlusOutlined /> },
    { label: 'Quotations', to: '/quotations', icon: <FileSearchOutlined /> },
  ] },
  { label: 'Inventory', links: [
    { label: 'Bikes & stock', to: '/inventory', icon: <InboxOutlined /> },
    { label: 'Stock analytics', to: '/inventory/report', icon: <LineChartOutlined /> },
    { label: 'Manage models', to: '/admin/bike-models', icon: <AppstoreOutlined /> },
  ] },
  { label: 'Operations', links: [
    { label: 'Warranty claims', to: '/warranty-claims', icon: <SafetyCertificateOutlined /> },
    { label: 'Sales report', to: '/reports/sales-report', icon: <BarChartOutlined /> },
    { label: 'Finance companies', to: '/reports/finance-company-sales', icon: <BankOutlined /> },
  ] },
];

const iconButton = 'grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { isDarkMode, toggleTheme } = useTheme();
  const { toggleHelp } = useShortcutHelp();
  const [dealerName, setDealerName] = useState('TMR Trading Lanka');
  const [verification, setVerification] = useState(null);
  const [signals, setSignals] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setDealerName('TMR Trading Lanka (Pvt) Ltd');
      setVerification(null);
      setSignals(null);
      return undefined;
    }
    let active = true;
    (async () => {
      const [brandingResult, verificationResult] = await Promise.allSettled([
        apiClient.get('/api/branding'),
        getVerificationStatus(),
      ]);
      if (!active) return;
      if (brandingResult.status === 'fulfilled' && brandingResult.value?.dealerName) {
        setDealerName(brandingResult.value.dealerName);
      }
      if (verificationResult.status === 'fulfilled') {
        setVerification(verificationResult.value);
      }
    })();
    // Bell signals load independently so a slow analytics call never delays
    // the rest of the shell (dealer name / verification).
    (async () => {
      const [analyticsResult, claimsResult] = await Promise.allSettled([
        getInventoryReportAnalytics(),
        apiClient.get('/warranty-claims', { params: { status: 'pending', page: 1, limit: 1 } }),
      ]);
      if (!active) return;
      const stock = analyticsResult.status === 'fulfilled'
        ? analyticsResult.value?.stockPenaltySummary
        : null;
      setSignals({
        agedUnits: Number(stock?.totalUnits || 0),
        agedModels: Number(stock?.totalModels || 0),
        agedValue: Number(stock?.totalValueAtRisk || 0),
        pendingClaims: claimsResult.status === 'fulfilled'
          ? Number(claimsResult.value?.total || 0)
          : 0,
      });
    })();
    return () => { active = false; };
  }, [isAuthenticated]);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const close = event => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setAccountOpen(false);
      }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);

  const isActive = to => {
    if (to === '/') return location.pathname === '/';
    if (to === '/bills' && location.pathname.startsWith('/bills/new')) return false;
    if (to === '/inventory' && location.pathname.startsWith('/inventory/report')) return false;
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };
  const handleLogout = async () => {
    await logout();
    setAccountOpen(false);
    navigate('/login');
  };
  const accountMenu = (
    <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 text-sm shadow-xl dark:border-slate-700 dark:bg-slate-900">
      <p className="break-all px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">{user?.email}</p>
      <Link role="menuitem" to="/profile" className="block rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">Your profile</Link>
      <Link role="menuitem" to="/settings" className="block rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">Settings</Link>
      {verification?.enabled && !verification?.verified && <Link role="menuitem" to="/verify" className="block rounded-lg px-3 py-2 text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950">Verify email</Link>}
      <button role="menuitem" type="button" onClick={handleLogout} className="block w-full rounded-lg px-3 py-2 text-left text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950">Sign out</button>
    </div>
  );

  if (!isAuthenticated) {
    return (
      <header className="relative z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-5 dark:border-slate-800 dark:bg-slate-900">
        <Link to="/" className="flex min-w-0 items-center gap-3 font-semibold text-slate-900 dark:text-white">
          <img src="/icon-192.png" alt="" className="h-9 w-9 rounded-lg object-cover" />
          <span className="truncate">{dealerName}</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Login</Link>
          <Link to="/register" className="rounded-lg bg-sky-700 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-800">Register</Link>
        </div>
      </header>
    );
  }

  const navContent = (
    <>
      <Link to="/" aria-label={`${dealerName} home`} className="flex min-h-[76px] items-center gap-3 border-b border-white/[0.07] px-5">
        <span className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/[0.06] ring-1 ring-white/15">
          <img src="/icon-192.png" alt="" className="h-full w-full object-cover" />
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-sky-500" />
        </span>
        <span className="min-w-0">
          <strong title={dealerName} className="block truncate text-[13px] font-semibold leading-tight tracking-wide text-white">{dealerName}</strong>
          <small className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-[9.5px] font-semibold uppercase tracking-[.1em] text-slate-400">
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
            Dealership workspace
          </small>
        </span>
      </Link>

      <nav id="primary-navigation" data-tour="navbar-tabs" aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
        {sections.map(section => (
          <div key={section.label} className="mb-5">
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[.16em] text-slate-500">{section.label}</p>
            <div className="space-y-0.5">
              {section.links.map(item => (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={isActive(item.to) ? 'page' : undefined}
                  className={`group flex min-h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    isActive(item.to) ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center text-[15px] ${isActive(item.to) ? 'text-white' : 'text-slate-400 group-hover:text-white'}`}>{item.icon}</span>
                  <span className="min-w-0 truncate">{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <a
        href="https://dms.uhadev.com"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Explore UHADEV DMS (opens in a new tab)"
        className="group m-3 mt-0 block rounded-xl border border-white/10 bg-gradient-to-br from-sky-500/20 via-white/[0.04] to-transparent p-3.5 transition hover:border-sky-400/40 hover:from-sky-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        <span className="flex items-center justify-between gap-2">
          <strong className="text-[11px] font-semibold uppercase tracking-[.18em] text-sky-300">UHADEV DMS</strong>
          <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[9px] font-medium text-slate-300">Dealership OS</span>
        </span>
        <span className="mt-2 block text-xs font-medium leading-relaxed text-slate-200">
          Sales, stock, bills and warranty running in one place.
        </span>
        <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-300 group-hover:text-sky-200">
          Explore UHADEV DMS <ArrowRightOutlined className="text-[10px] transition group-hover:translate-x-0.5" />
        </span>
      </a>
    </>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col bg-[#111b2b] text-white lg:flex">
        {navContent}
      </aside>
      <div data-tour="navbar-actions" className="fixed left-[252px] right-0 top-0 z-30 hidden h-16 items-center justify-end gap-2 border-b border-slate-200 bg-white/95 px-6 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 lg:flex">
        <button type="button" onClick={toggleHelp} aria-label="Keyboard shortcuts" title="Keyboard shortcuts" className={iconButton}>?</button>
        <button type="button" onClick={toggleTheme} aria-label={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'} title={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'} className={iconButton}>{isDarkMode ? <SunOutlined /> : <MoonOutlined />}</button>
        <NotificationBell signals={signals} verification={verification} />
        <div className="relative">
          <button type="button" aria-haspopup="menu" aria-expanded={accountOpen} onClick={() => setAccountOpen(open => !open)} className="flex max-w-56 items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-800">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-700 text-sm font-semibold text-white">{user?.email?.charAt(0)?.toUpperCase() || 'U'}</span>
            <span className="min-w-0">
              <strong className="block truncate text-xs font-medium text-slate-800 dark:text-slate-100">{user?.name || user?.email || 'Account'}</strong>
              <small className="block truncate text-[10px] text-slate-500 dark:text-slate-400">{user?.role || 'Team member'}</small>
            </span>
            <EllipsisOutlined aria-hidden="true" className="text-slate-400" />
          </button>
          {accountOpen && accountMenu}
        </div>
      </div>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
        <Link to="/" className="flex min-w-0 items-center gap-2.5 font-semibold text-slate-900 dark:text-white">
          <img src="/icon-192.png" alt="TMR" className="h-8 w-8 shrink-0 rounded-md object-cover" />
          <span className="truncate text-sm">{dealerName}</span>
        </Link>
        <div className="flex items-center">
          <button type="button" onClick={toggleTheme} aria-label={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'} className={iconButton}>{isDarkMode ? <SunOutlined /> : <MoonOutlined />}</button>
          <NotificationBell signals={signals} verification={verification} />
          <div className="relative">
            <button type="button" aria-haspopup="menu" aria-expanded={accountOpen} aria-label="Open account menu" onClick={() => setAccountOpen(open => !open)} className={iconButton}>
              <span className="grid h-7 w-7 place-items-center rounded-full bg-sky-700 text-xs font-semibold text-white">{user?.email?.charAt(0)?.toUpperCase() || 'U'}</span>
            </button>
            {accountOpen && accountMenu}
          </div>
          <button type="button" onClick={() => setMobileOpen(open => !open)} aria-controls="mobile-navigation" aria-expanded={mobileOpen} aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'} className={iconButton}>{mobileOpen ? <CloseOutlined /> : <MenuOutlined />}</button>
        </div>
      </header>
      {mobileOpen && <>
        <button type="button" aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" />
        <aside id="mobile-navigation" className="fixed inset-y-14 left-0 z-50 flex w-[min(300px,88vw)] flex-col bg-[#111b2b] text-white shadow-2xl lg:hidden">
          {navContent}
        </aside>
      </>}
    </>
  );
}
