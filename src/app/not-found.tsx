import React from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Button } from '@/components/ui';
import { Sprout, ArrowLeft, LayoutDashboard, TrendingUp } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex flex-col min-h-screen bg-canvas">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-botanical-line p-8 sm:p-10 text-center shadow-sm space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-meadow text-forest flex items-center justify-center mx-auto">
            <Sprout className="w-8 h-8 text-canopy" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <span className="inline-block font-mono text-xs font-bold uppercase tracking-widest text-canopy-deep bg-meadow px-3 py-1 rounded-full">
              404 • Page Not Found
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest">
              This field path does not exist
            </h1>
            <p className="text-sm text-botanical-muted leading-relaxed">
              The link you visited may have moved or been mistyped. Jump back to the homepage, live mandi prices, or your farmer dashboard.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/">
              <Button variant="outline" size="md" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                Public Home
              </Button>
            </Link>
            <Link href="/market-rates">
              <Button variant="secondary" size="md" leftIcon={<TrendingUp className="w-4 h-4" />}>
                Mandi Rates
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="primary" size="md" leftIcon={<LayoutDashboard className="w-4 h-4" />}>
                Farmer Portal
              </Button>
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
