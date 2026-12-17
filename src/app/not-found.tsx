'use client';

import React from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Button } from '@/components/ui';
import { useLocale } from '@/context';
import { ArrowLeft, LayoutDashboard, TrendingUp } from 'lucide-react';

export default function NotFoundPage() {
  const { t } = useLocale();
  return (
    <div className="flex flex-col min-h-screen bg-canvas">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-botanical-line p-8 sm:p-10 text-center shadow-sm space-y-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo.png"
            alt="Sri Siva Sai Seeds"
            className="w-14 h-14 rounded-2xl object-cover bg-white p-0.5 border border-botanical-line mx-auto"
          />
          <div className="space-y-2">
            <span className="inline-block font-mono text-xs font-bold uppercase tracking-widest text-canopy-deep bg-meadow px-3 py-1 rounded-full">
              {t('notFoundBadge')}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest">
              {t('notFoundTitle')}
            </h1>
            <p className="text-sm text-botanical-muted leading-relaxed">
              {t('notFoundDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/">
              <Button variant="outline" size="md" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                {t('navPublicHome')}
              </Button>
            </Link>
            <Link href="/market-rates">
              <Button variant="secondary" size="md" leftIcon={<TrendingUp className="w-4 h-4" />}>
                {t('navPublicRates')}
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="primary" size="md" leftIcon={<LayoutDashboard className="w-4 h-4" />}>
                {t('farmerPortalBtn')}
              </Button>
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
