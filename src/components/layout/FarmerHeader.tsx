'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth, useLocale, useNotifications, useTheme, LocaleCode } from '@/context';
import { Menu, Bell, PlusCircle, ShieldCheck, CheckCheck, UserCheck, Lock, LogOut, ChevronDown, Moon, Sun } from 'lucide-react';
import { Button, Tooltip } from '@/components/ui';
import { formatDateTime } from '@/lib/utils';

function getTimeGreetingKey(): 'goodMorning' | 'goodAfternoon' | 'goodEvening' {
  const h = new Date().getHours();
  if (h >= 12 && h < 17) return 'goodAfternoon';
  if (h >= 17) return 'goodEvening';
  return 'goodMorning';
}

export function FarmerHeader({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { user, profile, logout } = useAuth();
  const { unreadCount, recentNotifications, refreshRecent, markAsRead, markAllAsRead } =
    useNotifications();
  const { locale, setLocale, t } = useLocale();
  const { isDark, toggleTheme } = useTheme();

  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const firstName =
    profile?.name?.split(' ')[0] || user?.name?.split(' ')[0] || 'Farmer';

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 min-h-[72px] py-2 bg-white/95 backdrop-blur-md border-b border-botanical-line px-4 sm:px-6 lg:px-8 flex items-center justify-between shadow-[0_1px_6px_rgba(21,48,42,0.03)]">
      {/* Left: Mobile Toggle & Farmer Greeting */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-forest hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
          aria-label="Open Sidebar"
        >
          <Menu className="w-6 h-6" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-lg sm:text-xl font-bold text-forest truncate">
              {t(getTimeGreetingKey())}, {firstName} 🌾
            </h1>
            <Tooltip content={t('verifiedFarmerTooltip')}>
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-bold bg-meadow text-canopy-deep px-2.5 py-0.5 rounded-full border border-botanical-line cursor-default">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {t('verifiedFarmer')}
              </span>
            </Tooltip>
          </div>
          <p className="text-xs text-botanical-muted hidden sm:block truncate">
            {profile?.farmer_code ? (
              <span className="font-mono font-bold text-canopy-deep mr-1.5">{profile.farmer_code} • </span>
            ) : null}
            {profile?.farm_name ? `${profile.farm_name} • ` : ''}
            {profile?.district
              ? `${profile.district}, ${profile.state || 'India'}`
              : t('networkTagline')}
          </p>
        </div>
      </div>

      {/* Right: Language Pill, Quick Crop CTA, Bell Popover, Profile Menu */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Quick Language Toggle */}
        <div
          role="group"
          aria-label="Select Language"
          className="hidden sm:inline-flex items-center rounded-xl bg-canvas border border-botanical-line p-0.5"
        >
          {(['en', 'te', 'hi'] as LocaleCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLocale(code)}
              aria-pressed={locale === code}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy ${
                locale === code
                  ? 'bg-forest text-white shadow-xs'
                  : 'text-botanical-muted hover:text-forest'
              }`}
            >
              {code === 'en' ? 'EN' : code === 'te' ? 'తె' : 'हि'}
            </button>
          ))}
        </div>

        {/* Dark / Light Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-forest hover:bg-canvas border border-botanical-line transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
        >
          {isDark ? (
            <Sun key="sun" className="w-4 h-4 text-amberwarm animate-icon-morph" aria-hidden="true" />
          ) : (
            <Moon key="moon" className="w-4 h-4 animate-icon-morph" aria-hidden="true" />
          )}
        </button>

        {/* Quick Register Crop */}
        <Link href="/crops" className="hidden md:inline-flex">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<PlusCircle className="w-4 h-4 text-canopy" aria-hidden="true" />}
          >
            {t('addCrop')}
          </Button>
        </Link>

        {/* Notifications Popover */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              setMenuOpen(false);
              if (next) refreshRecent();
            }}
            aria-expanded={notifOpen}
            aria-haspopup="true"
            aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
            className="relative p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-forest hover:bg-canvas transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amberwarm text-forest text-[10px] font-mono font-black tabular-nums flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-botanical-line shadow-xl z-40 overflow-hidden animate-reveal origin-top-right">
              <div className="px-4 py-3 border-b border-botanical-line bg-canvas/60 flex items-center justify-between">
                <span className="text-xs font-extrabold text-forest uppercase tracking-wider">
                  {t('recentAlerts')} ({unreadCount})
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-canopy-deep hover:text-forest"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('markAllRead')}
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-botanical-line">
                {recentNotifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-botanical-muted">
                    {t('noNotificationsYet')}
                  </div>
                ) : (
                  recentNotifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3.5 text-xs flex items-start justify-between gap-2 ${
                        n.is_read ? 'bg-white' : 'bg-meadow/40'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-bold text-forest truncate">{n.title}</div>
                        <p className="text-botanical-muted line-clamp-2">{n.message}</p>
                        <div className="text-[10px] text-botanical-faint">
                          {formatDateTime(n.created_at)}
                        </div>
                      </div>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => markAsRead(n.id)}
                          className="shrink-0 text-[11px] font-bold text-canopy-deep hover:underline"
                        >
                          {t('markRead')}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="p-2.5 border-t border-botanical-line bg-canvas/40 text-center">
                <Link
                  href="/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="text-xs font-bold text-canopy-deep hover:text-forest"
                >
                  {t('viewAllNotifications')}
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Profile Dropdown */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setMenuOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 p-1.5 min-h-[44px] rounded-xl hover:bg-canvas transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
          >
            {profile?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt={firstName}
                width={32}
                height={32}
                className="w-8 h-8 rounded-full object-cover border border-botanical-line"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-forest text-white font-bold text-xs flex items-center justify-center shadow-xs">
                {firstName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="text-xs font-bold text-forest hidden lg:inline-block max-w-[100px] truncate">
              {firstName}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-botanical-muted hidden lg:inline-block" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-52 rounded-2xl bg-white border border-botanical-line shadow-xl z-40 py-1.5 animate-scaleUp origin-top-right"
            >
              <Link
                href="/profile"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-forest hover:bg-meadow/60"
              >
                <UserCheck className="w-4 h-4 text-canopy" aria-hidden="true" />
                {t('navAccount')}
              </Link>
              <Link
                href="/settings"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-forest hover:bg-meadow/60"
              >
                <Lock className="w-4 h-4 text-canopy" aria-hidden="true" />
                {t('navSettings')}
              </Link>
              <div className="my-1 border-t border-botanical-line" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-clay-alert hover:bg-red-50 text-left"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                {t('logout')}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
