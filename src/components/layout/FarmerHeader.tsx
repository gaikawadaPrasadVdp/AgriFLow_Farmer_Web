'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth, useLocale, useNotifications, LocaleCode } from '@/context';
import { Menu, Bell, PlusCircle, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui';

function getTimeGreetingKey(): 'goodMorning' | 'goodAfternoon' | 'goodEvening' {
  const h = new Date().getHours();
  if (h >= 12 && h < 17) return 'goodAfternoon';
  if (h >= 17) return 'goodEvening';
  return 'goodMorning';
}

export function FarmerHeader({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { user, profile } = useAuth();
  const { unreadCount } = useNotifications();
  const { locale, setLocale, t } = useLocale();

  const firstName =
    profile?.name?.split(' ')[0] || user?.name?.split(' ')[0] || 'Farmer';

  return (
    <header className="sticky top-0 z-30 h-18 bg-white/95 backdrop-blur-md border-b border-botanical-line px-4 sm:px-6 lg:px-8 flex items-center justify-between shadow-[0_1px_6px_rgba(21,48,42,0.03)]">
      {/* Left: Mobile Toggle & Farmer Greeting */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          className="lg:hidden p-2 rounded-xl text-forest hover:bg-canvas focus:outline-none"
          aria-label="Open Sidebar"
        >
          <Menu className="w-6 h-6" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-lg sm:text-xl font-bold text-forest truncate">
              {t(getTimeGreetingKey())}, {firstName} 🌾
            </h1>
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-bold bg-meadow text-canopy-deep px-2.5 py-0.5 rounded-full border border-botanical-line">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified Farmer
            </span>
          </div>
          <p className="text-xs text-botanical-muted hidden sm:block truncate">
            {profile?.farm_name ? `${profile.farm_name} • ` : ''}
            {profile?.district
              ? `${profile.district}, ${profile.state || 'India'}`
              : 'Sri Siva Sai Seeds Agricultural Network'}
          </p>
        </div>
      </div>

      {/* Right: Language Pill, Quick Crop CTA, Bell, Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Quick Language Toggle */}
        <div className="hidden sm:inline-flex items-center rounded-xl bg-canvas border border-botanical-line p-0.5">
          {(['en', 'te', 'hi'] as LocaleCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLocale(code)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                locale === code
                  ? 'bg-forest text-white shadow-xs'
                  : 'text-botanical-muted hover:text-forest'
              }`}
            >
              {code === 'en' ? 'EN' : code === 'te' ? 'తె' : 'हि'}
            </button>
          ))}
        </div>

        {/* Quick Register Crop */}
        <Link href="/crops" className="hidden md:inline-flex">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<PlusCircle className="w-4 h-4 text-canopy" />}
          >
            {t('addCrop')}
          </Button>
        </Link>

        {/* Notifications Icon */}
        <Link
          href="/notifications"
          className="relative p-2.5 rounded-xl text-forest hover:bg-canvas transition-colors"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amberwarm text-forest text-[10px] font-black flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>

        {/* Profile Avatar */}
        <Link
          href="/profile"
          className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-canvas transition-colors"
        >
          {profile?.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.avatar_url}
              alt={firstName}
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
        </Link>
      </div>
    </header>
  );
}
