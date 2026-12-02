'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth, useLocale, useNotifications, LocaleCode } from '@/context';
import {
  LayoutDashboard,
  Trees,
  ShoppingBag,
  Warehouse,
  Coins,
  ReceiptText,
  Bell,
  UserCheck,
  Lock,
  LogOut,
  ChevronRight,
  ExternalLink,
  Languages,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const LANG_OPTIONS: Array<{ code: LocaleCode; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
];

export function FarmerSidebar({ onCloseMobile }: { onCloseMobile?: () => void }) {
  const pathname = usePathname();
  const { user, profile, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { locale, setLocale, t } = useLocale();

  const navItems = [
    {
      title: t('navHome'),
      href: '/dashboard',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      title: t('navCrops'),
      href: '/crops',
      icon: <Trees className="w-5 h-5" />,
    },
    {
      title: t('navSeeds'),
      href: '/seed-store',
      icon: <ShoppingBag className="w-5 h-5" />,
    },
    {
      title: t('navWarehouses'),
      href: '/warehouses',
      icon: <Warehouse className="w-5 h-5" />,
    },
    {
      title: t('navGrain'),
      href: '/grain-sales',
      icon: <Coins className="w-5 h-5" />,
    },
    {
      title: t('navTransactions'),
      href: '/transactions',
      icon: <ReceiptText className="w-5 h-5" />,
    },
    {
      title: t('navNotifications'),
      href: '/notifications',
      icon: <Bell className="w-5 h-5" />,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    {
      title: t('navAccount'),
      href: '/profile',
      icon: <UserCheck className="w-5 h-5" />,
    },
    {
      title: t('navSettings'),
      href: '/settings',
      icon: <Lock className="w-5 h-5" />,
    },
  ];

  return (
    <aside className="w-72 h-full bg-forest text-meadow/90 flex flex-col border-r border-forest-soft select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-forest-soft flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-3 group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo.png"
            alt="Sri Siva Sai Seeds"
            className="w-11 h-11 rounded-xl object-cover bg-white p-0.5 shadow-md group-hover:scale-105 transition-transform"
          />
          <div className="min-w-0">
            <div className="font-display text-base font-bold tracking-tight text-white truncate">
              {t('brandName')}
            </div>
            <p className="text-[11px] text-canopy-light font-semibold tracking-wide">
              {t('brandSub')}
            </p>
          </div>
        </Link>
      </div>

      {/* Farmer Identity Card */}
      <div className="p-4 mx-3 mt-3 mb-2 rounded-2xl bg-forest-soft/90 border border-canopy/30">
        <div className="flex items-center gap-3">
          {profile?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatar_url}
              alt={profile.name}
              className="w-11 h-11 rounded-full object-cover border-2 border-canopy-light/60 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-canopy text-white font-bold flex items-center justify-center text-base shrink-0 shadow-inner">
              {profile?.name ? profile.name.charAt(0).toUpperCase() : user?.name ? user.name.charAt(0).toUpperCase() : 'F'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h4 className="text-sm font-bold text-white truncate">
              {profile?.name || user?.name || 'Farmer'}
            </h4>
            {profile?.farmer_code ? (
              <p className="font-mono text-[11px] font-bold text-amberwarm truncate">
                {profile.farmer_code}
              </p>
            ) : null}
            <p className="text-xs text-canopy-light truncate font-medium">
              {profile?.farm_name || profile?.village || 'Registered Farmer'}
            </p>
          </div>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto no-scrollbar">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all group',
                isActive
                  ? 'bg-canopy text-white shadow-md shadow-black/15'
                  : 'text-meadow/80 hover:bg-forest-soft hover:text-white'
              )}
            >
              <div className="flex items-center gap-3 truncate">
                <span className={cn('shrink-0 transition-colors', isActive ? 'text-white' : 'text-canopy-light/80 group-hover:text-white')}>
                  {item.icon}
                </span>
                <span className="truncate">{item.title}</span>
              </div>
              {item.badge !== undefined && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amberwarm text-forest shrink-0">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Language Selector & Bottom Footer Actions */}
      <div className="p-4 border-t border-forest-soft space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-canopy-light">
            <Languages className="w-3.5 h-3.5" />
            {t('languageLabel')}
          </span>
          <div className="inline-flex rounded-lg bg-forest-deep p-0.5 border border-forest-soft">
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLocale(opt.code)}
                className={cn(
                  'px-2 py-1 rounded-md text-[11px] font-bold transition-colors',
                  locale === opt.code
                    ? 'bg-amberwarm text-forest'
                    : 'text-meadow/75 hover:text-white'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between px-3 py-2 rounded-xl text-xs text-meadow/75 hover:bg-forest-soft hover:text-white transition-colors"
        >
          <span className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5" />
            Public Website
          </span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>

        <button
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-amberwarm-soft hover:bg-clay-alert/20 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>{t('logout')}</span>
        </button>
      </div>
    </aside>
  );
}
