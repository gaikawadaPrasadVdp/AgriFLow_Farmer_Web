'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Button, Card, Badge, Skeleton, MarketRateTicker } from '@/components/ui';
import { useLocale } from '@/context/LocaleContext';
import { publicService } from '@/services';
import { MarketRatePublic, SeedPublic, PublicStatsResponse } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  Sprout,
  TrendingUp,
  Package,
  Warehouse,
  ShieldCheck,
  Award,
  ChevronRight,
  ArrowRight,
  Sparkles,
  Users,
  CheckCircle2,
  PhoneCall,
  Search,
  ScanLine,
  Coins,
  MapPin,
} from 'lucide-react';

export default function HomePage() {
  const { t, tCrop, locale } = useLocale();
  const [stats, setStats] = useState<PublicStatsResponse | null>(null);
  const [marketRates, setMarketRates] = useState<MarketRatePublic[]>([]);
  const [seeds, setSeeds] = useState<SeedPublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function loadPublicData() {
      try {
        const [statsRes, ratesRes, seedsRes] = await Promise.allSettled([
          publicService.getStats(),
          publicService.getMarketRates(),
          publicService.getSeeds(),
        ]);

        if (statsRes.status === 'fulfilled' && statsRes.value.data) {
          setStats(statsRes.value.data);
        }
        if (ratesRes.status === 'fulfilled' && ratesRes.value.data) {
          setMarketRates(ratesRes.value.data);
        }
        if (seedsRes.status === 'fulfilled' && seedsRes.value.data) {
          setSeeds(seedsRes.value.data);
        }
      } catch (err) {
        console.error('Error loading public homepage data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadPublicData();
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />
      <MarketRateTicker rates={marketRates} />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-forest via-forest-soft to-forest text-white pt-12 pb-24 lg:pt-20 lg:pb-32">
        {/* Background Glows */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-canopy/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/3 right-10 w-80 h-80 bg-amberwarm/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Headline */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-canopy/20 border border-canopy-light/30 text-canopy-light text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-amberwarm" />
                <span>{t('brandName')} • {t('brandSub')}</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight">
                {t('heroHeadline')}
              </h1>

              <p className="text-base sm:text-lg text-meadow/80 max-w-2xl leading-relaxed">
                {t('heroSubheadline')}
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link href="/login">
                  <Button
                    variant="harvest"
                    size="lg"
                    rightIcon={<ArrowRight className="w-5 h-5" />}
                    className="shadow-lg shadow-amberwarm/20 font-bold"
                  >
                    {t('loginBtn')}
                  </Button>
                </Link>
                <Link href="/seeds">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-canopy-light/40 bg-forest-soft/80 text-white hover:bg-canopy-deep hover:text-white"
                  >
                    Farmer Sign In
                  </Button>
                </Link>
                <Link href="/market-rates">
                  <Button
                    variant="ghost"
                    size="lg"
                    leftIcon={<TrendingUp className="w-5 h-5 text-canopy-light" />}
                    className="text-meadow hover:text-white hover:bg-canopy/20"
                  >
                    View Live Mandi Rates
                  </Button>
                </Link>
              </div>

              {/* Platform Live Stats Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-8 border-t border-canopy/30">
                <div className="space-y-1">
                  <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-canopy-light">
                    {loading ? <Skeleton className="h-8 w-16 bg-canopy/30" /> : stats ? `${stats.farmers}` : '—'}
                  </div>
                  <div className="text-xs text-meadow/70 font-medium">Registered Farmers</div>
                </div>

                <div className="space-y-1">
                  <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-amberwarm">
                    {loading ? <Skeleton className="h-8 w-16 bg-canopy/30" /> : stats ? `${stats.crops}` : '—'}
                  </div>
                  <div className="text-xs text-meadow/70 font-medium">Active Crop Fields</div>
                </div>

                <div className="space-y-1">
                  <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                    {loading ? <Skeleton className="h-8 w-16 bg-canopy/30" /> : stats ? `${stats.seeds}` : '—'}
                  </div>
                  <div className="text-xs text-meadow/70 font-medium">Certified Varieties</div>
                </div>

                <div className="space-y-1">
                  <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-canopy-light">
                    {loading ? <Skeleton className="h-8 w-16 bg-canopy/30" /> : stats ? `${stats.warehouses}` : '—'}
                  </div>
                  <div className="text-xs text-meadow/70 font-medium">Storage Warehouses</div>
                </div>
              </div>
            </div>

            {/* Right Live Mandi Rates Feature Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-canopy/40 bg-forest-soft/90 backdrop-blur-xl p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b border-canopy/30 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-canopy/30 text-canopy-light flex items-center justify-center">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-white text-base">Live Mandi Rates</h3>
                      <p className="text-xs text-meadow/70">Today&apos;s prevailing crop rates (per kg)</p>
                    </div>
                  </div>
                  <Badge variant="success" size="sm">
                    LIVE
                  </Badge>
                </div>

                {/* Rates List */}
                <div className="space-y-2.5">
                  {loading ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex justify-between items-center p-3 rounded-xl bg-forest/70">
                        <Skeleton className="h-4 w-24 bg-canopy/30" />
                        <Skeleton className="h-4 w-16 bg-canopy/30" />
                      </div>
                    ))
                  ) : marketRates.length > 0 ? (
                    marketRates.slice(0, 5).map((rate) => (
                      <div
                        key={rate.id || `${rate.crop_type}-${rate.grade}`}
                        className="flex items-center justify-between p-3 rounded-xl bg-forest/70 border border-canopy/25 hover:border-canopy-light/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-canopy/30 text-canopy-light font-bold text-xs flex items-center justify-center">
                            {rate.crop_type.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-white">{tCrop(rate.crop_type)}</div>
                            <div className="text-[11px] text-meadow/70">
                              Grade {rate.grade} • {formatDate(rate.effective_date, locale)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-base font-bold tabular-nums text-amberwarm">
                            {formatCurrency(rate.price_per_kg, locale)}/kg
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-meadow/70">
                            {formatCurrency(Number(rate.price_per_kg) * 100, locale)}/qtl
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-meadow/70 py-4 text-center">No market rates published yet today.</p>
                  )}
                </div>

                <div className="pt-2">
                  <Link href="/market-rates">
                    <Button variant="secondary" size="md" className="w-full bg-forest hover:bg-canopy-deep text-white border-canopy/40">
                      Explore All Mandi Prices
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Services Section */}
      <section className="py-20 bg-canvas border-y border-botanical-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
            <Badge variant="harvest" size="md">
              Farmer Solutions
            </Badge>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-forest tracking-tight">
              Complete Agricultural Lifecycle Support
            </h2>
            <p className="text-botanical-muted text-sm sm:text-base">
              From sowing certified seeds to harvest storage and selling at transparent mandi prices, AgriFlow powers every step.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Service 1 */}
            <Card className="hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-2xl bg-meadow text-canopy-deep flex items-center justify-center mb-5">
                <Package className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-forest mb-2">Certified Seed Sales</h3>
              <p className="text-sm text-botanical-muted mb-4 leading-relaxed">
                Direct access to Sri Siva Sai Seeds certified hybrids with high germination rates, disease tolerance, and optimal yield potential.
              </p>
              <Link href="/seeds" className="text-sm font-semibold text-canopy hover:text-canopy-deep flex items-center gap-1">
                Browse Varieties <ChevronRight className="w-4 h-4" />
              </Link>
            </Card>

            {/* Service 2 */}
            <Card className="hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-2xl bg-harvest-50 text-harvest-700 flex items-center justify-center mb-5">
                <Warehouse className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-forest mb-2">Warehouse Storage</h3>
              <p className="text-sm text-botanical-muted mb-4 leading-relaxed">
                Reserve dedicated warehouse slots for harvested grain with real-time moisture testing and modern pest-free preservation.
              </p>
              <Link href="/services" className="text-sm font-semibold text-harvest-700 hover:text-harvest-800 flex items-center gap-1">
                Storage Facilities <ChevronRight className="w-4 h-4" />
              </Link>
            </Card>

            {/* Service 3 */}
            <Card className="hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center mb-5">
                <ScanLine className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-forest mb-2">AI Crop Health Scan</h3>
              <p className="text-sm text-botanical-muted mb-4 leading-relaxed">
                Instant plant disease detection using mobile camera scans, backed by agronomist field visit scheduling and tailored fertilizer advice.
              </p>
              <Link href="/services" className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                Health Diagnostics <ChevronRight className="w-4 h-4" />
              </Link>
            </Card>

            {/* Service 4 */}
            <Card className="hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-2xl bg-meadow text-canopy-deep flex items-center justify-center mb-5">
                <Coins className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-forest mb-2">Direct Mandi Selling</h3>
              <p className="text-sm text-botanical-muted mb-4 leading-relaxed">
                Submit grain selling offers directly to verified buyers and receive timely bank payouts with zero hidden broker commissions.
              </p>
              <Link href="/market-rates" className="text-sm font-semibold text-canopy hover:text-canopy-deep flex items-center gap-1">
                Live Prices <ChevronRight className="w-4 h-4" />
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* Certified Seeds Preview Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 mb-12">
            <div>
              <Badge variant="success" size="md">
                Certified Supply
              </Badge>
              <h2 className="font-display text-3xl font-bold text-forest tracking-tight mt-2">
                High-Yield Certified Seeds
              </h2>
              <p className="text-botanical-muted text-sm mt-1">
                Rigorous multi-stage quality tested hybrid seeds available directly for registered farmers.
              </p>
            </div>
            <Link href="/seeds">
              <Button variant="outline" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                View Full Catalog
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="p-6 rounded-2xl border border-botanical-line bg-white space-y-4">
                  <Skeleton className="h-32 w-full rounded-xl" />
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ))
            ) : seeds.length > 0 ? (
              seeds.slice(0, 3).map((seed) => (
                <Card key={seed.id} className="flex flex-col justify-between hover:border-canopy/50">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="w-10 h-10 rounded-xl bg-meadow text-canopy-deep flex items-center justify-center font-bold text-sm">
                        <Package className="w-5 h-5" />
                      </div>
                      <Badge variant="success" size="sm">
                        In Stock: {seed.stock_kg} kg
                      </Badge>
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-forest">{seed.name}</h3>
                      <p className="text-xs font-semibold text-canopy">{seed.variety}</p>
                    </div>
                    <p className="text-xs text-botanical-muted line-clamp-2">
                      {seed.description || 'Premium certified seed produced with high purity standards.'}
                    </p>
                  </div>

                  <div className="pt-5 mt-5 border-t border-botanical-line flex items-center justify-between">
                    <div>
                      <span className="text-xs text-botanical-faint block">Farmer Price</span>
                      <span className="font-mono text-lg font-bold tabular-nums text-forest">{formatCurrency(seed.price_per_kg, locale)}/kg</span>
                    </div>
                    <Link href="/login">
                      <Button variant="primary" size="sm">
                        Order Now
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))
            ) : (
              <p className="col-span-3 text-center py-10 text-botanical-muted">Seed catalog updating.</p>
            )}
          </div>
        </div>
      </section>

      {/* Sri Siva Sai Seeds Heritage & Trust Section */}
      <section className="py-20 bg-forest text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <Badge variant="harvest" size="md">
                Brand Heritage
              </Badge>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Backed by Sri Siva Sai Seeds Decades of Trust
              </h2>
              <p className="text-meadow/80 leading-relaxed text-sm sm:text-base">
                For years, Sri Siva Sai Seeds has partnered with thousands of farming families across Andhra Pradesh, Telangana, and neighboring states. AgriFlow brings this deep agronomic experience into a unified digital experience built specifically for the farming community.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-3 text-sm text-meadow/90">
                  <CheckCircle2 className="w-5 h-5 text-canopy-light shrink-0" />
                  <span>Strict seed germination and genetic purity testing laboratories</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-meadow/90">
                  <CheckCircle2 className="w-5 h-5 text-canopy-light shrink-0" />
                  <span>Licensed warehouse network with certified weight and quality receipts</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-meadow/90">
                  <CheckCircle2 className="w-5 h-5 text-canopy-light shrink-0" />
                  <span>Direct-to-bank electronic settlement for grain sale transactions</span>
                </div>
              </div>

              <div className="pt-4">
                <Link href="/about">
                  <Button variant="outline" size="md" className="border-canopy-light/40 text-white hover:bg-forest-soft">
                    Read Company Story
                  </Button>
                </Link>
              </div>
            </div>

            <div className="rounded-3xl bg-forest-soft border border-canopy/40 p-8 space-y-6">
              <h3 className="font-display text-xl font-bold text-white">Direct Farmer Helpline &amp; Office</h3>
              <p className="text-sm text-meadow/80">
                Have questions about seed varieties, warehouse slot availability, or account activation? Reach our Kurnool agricultural office or helpline.
              </p>
              <div className="p-4 rounded-2xl bg-forest border border-canopy/40 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-canopy/25 text-canopy-light flex items-center justify-center shrink-0">
                  <PhoneCall className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs text-meadow/70 font-medium">Direct Office &amp; Toll-Free Support</div>
                  <div className="text-lg font-mono font-bold text-white">+91 9502662924</div>
                  <div className="text-xs text-canopy-light">Toll-Free: 1800-425-7890</div>
                </div>
              </div>

              <div className="pt-2 text-xs text-meadow/70 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amberwarm shrink-0" />
                <span>Plot No. 23, Phase-2, IDA, Kurnool, Andhra Pradesh 518004 • Mon–Sat</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-gradient-to-r from-canopy-deep via-canopy to-forest text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Ready to Accelerate Your Harvest &amp; Income?
          </h2>
          <p className="text-meadow/90 max-w-2xl mx-auto text-sm sm:text-base">
            Farmer accounts are created and activated by your regional Sri Siva Sai Seeds Admin office. Sign in with your registered mobile number or contact us for onboarding.
          </p>
          <div className="flex flex-wrap justify-center gap-4 pt-2">
            <Link href="/contact">
              <Button
                variant="harvest"
                size="lg"
                rightIcon={<ArrowRight className="w-5 h-5" />}
                className="font-bold shadow-xl shadow-black/20"
              >
                Contact Office for Onboarding
              </Button>
            </Link>
            <Link href="/login">
              <Button
                variant="outline"
                size="lg"
                className="border-white/30 text-white hover:bg-white/10 hover:text-white"
              >
                Sign In to Existing Account
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
