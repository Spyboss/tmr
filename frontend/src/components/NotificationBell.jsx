import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BellOutlined, MailOutlined, SafetyCertificateOutlined, WarningOutlined } from '@ant-design/icons';

const buttonClass = 'relative grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';
const money = value => `Rs. ${Number(value || 0).toLocaleString('en-LK', { maximumFractionDigits: 0 })}`;

/**
 * Header notification bell. Data is fetched once by Navbar (signals) and
 * passed in, so the desktop top bar and mobile header share one request.
 */
export default function NotificationBell({ signals, verification }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = event => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const items = [];
  if (signals?.agedUnits > 0) {
    items.push({
      key: 'aged',
      to: '/inventory/report',
      icon: <WarningOutlined />,
      tone: 'bg-red-100 text-red-700 dark:bg-red-400/15 dark:text-red-300',
      title: `${signals.agedUnits} ${signals.agedUnits === 1 ? 'bike' : 'bikes'} held 90+ days`,
      detail: `${signals.agedModels} ${signals.agedModels === 1 ? 'model' : 'models'} · ${money(signals.agedValue)} at risk`
    });
  }
  if (signals?.pendingClaims > 0) {
    items.push({
      key: 'claims',
      to: '/warranty-claims',
      icon: <SafetyCertificateOutlined />,
      tone: 'bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
      title: `${signals.pendingClaims} pending warranty ${signals.pendingClaims === 1 ? 'claim' : 'claims'}`,
      detail: 'Waiting for action'
    });
  }
  if (verification?.enabled && !verification?.verified) {
    items.push({
      key: 'verify',
      to: '/verify',
      icon: <MailOutlined />,
      tone: 'bg-sky-100 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300',
      title: 'Verify your email',
      detail: 'Required for some actions'
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={items.length ? `Notifications: ${items.length} ${items.length === 1 ? 'needs' : 'need'} attention` : 'Notifications'}
        onClick={() => setOpen(value => !value)}
        className={buttonClass}
      >
        <BellOutlined />
        {items.length > 0 && (
          <span aria-hidden="true" className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white dark:ring-slate-900">
            {items.length}
          </span>
        )}
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close notifications" tabIndex={-1} onClick={() => setOpen(false)} className="fixed inset-0 z-40 cursor-default" />
          <div role="menu" aria-label="Notifications" className="fixed right-3 top-16 z-50 w-72 rounded-xl border border-slate-200 bg-white p-1.5 text-sm shadow-xl dark:border-slate-700 dark:bg-slate-900 lg:absolute lg:right-0 lg:top-full lg:mt-2">
            <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[.16em] text-slate-500 dark:text-slate-400">Notifications</p>
            {items.length === 0 ? (
              <p className="px-3 pb-3 pt-1 text-xs text-slate-500 dark:text-slate-400">You&apos;re all caught up.</p>
            ) : items.map(item => (
              <Link key={item.key} role="menuitem" to={item.to} onClick={() => setOpen(false)} className="flex items-start gap-2.5 rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800">
                <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[13px] ${item.tone}`} aria-hidden="true">{item.icon}</span>
                <span className="min-w-0">
                  <strong className="block text-xs font-medium text-slate-800 dark:text-slate-100">{item.title}</strong>
                  <small className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">{item.detail}</small>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
