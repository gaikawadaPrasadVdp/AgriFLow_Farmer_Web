'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth, useLocale } from '@/context';
import { farmerService } from '@/services';
import { DashboardOrder, DashboardOut, WeatherOut } from '@/types';
import { Card, Button, Badge, Skeleton, Alert, MarketRateTicker, Modal } from '@/components/ui';
import { formatCurrency, formatDate, parseApiError } from '@/lib/utils';
import { getCropAssetPath, formatQuintals } from '@/lib/cropAssets';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import {
  Trees,
  Warehouse,
  ShoppingBag,
  Coins,
  TrendingUp,
  PlusCircle,
  ArrowRight,
  ScanLine,
  Wind,
  Droplets,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Calendar,
} from 'lucide-react';

const WEATHER_CACHE_KEY = 'agriflow_weather_cache_v1';

interface CachedWeather {
  weather: WeatherOut;
  source: 'backend' | 'open-meteo';
  updatedAt: string;
}

function mapWmoWeather(code: number, tempC: number, windKmh: number): { condition: string; advisory: string } {
  if (code === 0) {
    return {
      condition: 'Clear Sky',
      advisory:
        tempC >= 37
          ? 'High heat today — schedule irrigation early morning or late evening.'
          : 'Clear weather — ideal for spraying, weeding, and grain drying.',
    };
  }
  if (code <= 3) {
    return {
      condition: 'Partly Cloudy',
      advisory: 'Favorable field conditions for sowing, top-dressing, and intercultural work.',
    };
  }
  if (code >= 45 && code <= 48) {
    return {
      condition: 'Mist / Fog',
      advisory: 'High morning humidity — monitor leaves for fungal leaf-spot symptoms.',
    };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return {
      condition: 'Rain / Showers',
      advisory: 'Pause pesticide spraying and ensure open field drainage and covered harvested grain.',
    };
  }
  if (code >= 95) {
    return {
      condition: 'Thunderstorm',
      advisory: 'Storm alert — suspend field work and secure harvested bags inside dry storage.',
    };
  }
  return {
    condition: 'Mild Weather',
    advisory:
      windKmh >= 25
        ? 'Gusty winds — avoid foliar spraying to prevent drift.'
        : 'Normal agricultural conditions — follow scheduled irrigation and nutrition plan.',
  };
}

function CropProgressRing({ percent, stage }: { percent: number; stage: string }) {
  const clamped = Math.min(100, Math.max(0, percent || 0));
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  const st = stage.toLowerCase();
  const strokeColor =
    clamped >= 100 || st.includes('harvest')
      ? '#15302A'
      : clamped >= 75
      ? '#1F5C42'
      : clamped >= 50
      ? '#2E7D5B'
      : '#CBD5E1';

  return (
    <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r={r} fill="none" stroke="#E1E8D8" strokeWidth="5.5" />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute font-mono text-xs font-bold text-forest">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}

export default function FarmerDashboardPage() {
  const { user, profile } = useAuth();
  const { t, tCrop, tStatus, locale } = useLocale();
  const [data, setData] = useState<DashboardOut | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const showSkeleton = useDelayedLoading(loading && !data, 300);
  const [error, setError] = useState<string | null>(null);
  const [fallbackWeather, setFallbackWeather] = useState<CachedWeather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [lastUpdatedTime, setLastUpdatedTime] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<DashboardOrder | null>(null);
  const [showAllOrdersModal, setShowAllOrdersModal] = useState(false);

  const loadFallbackWeather = async () => {
    setWeatherLoading(true);
    try {
      const resp = await fetch(
        'https://api.open-meteo.com/v1/forecast?latitude=15.8281&longitude=78.0373&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m'
      );
      if (resp.ok) {
        const json = await resp.json();
        const cur = json?.current;
        if (cur) {
          const tempC = Math.round(Number(cur.temperature_2m ?? 30));
          const feelsC = Math.round(Number(cur.apparent_temperature ?? tempC));
          const windKmh = Math.round(Number(cur.wind_speed_10m ?? 10));
          const hum = Math.round(Number(cur.relative_humidity_2m ?? 55));
          const mapped = mapWmoWeather(Number(cur.weather_code ?? 1), tempC, windKmh);
          const next: CachedWeather = {
            weather: {
              temperature_c: tempC,
              feels_like_c: feelsC,
              condition: mapped.condition,
              advisory: mapped.advisory,
              humidity_percent: hum,
              wind_kmh: windKmh,
            },
            source: 'open-meteo',
            updatedAt: new Date().toISOString(),
          };
          setFallbackWeather(next);
          try {
            localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(next));
          } catch {
            // ignore storage quota error
          }
          return;
        }
      }
    } catch {
      // keep existing cache if network fails
    } finally {
      setWeatherLoading(false);
    }
  };

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await farmerService.getDashboard();
      if (res.data) {
        setData(res.data);
        setLastUpdatedTime(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
        if (res.data.weather) {
          const next: CachedWeather = {
            weather: res.data.weather,
            source: 'backend',
            updatedAt: new Date().toISOString(),
          };
          setFallbackWeather(next);
          try {
            localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(next));
          } catch {
            // ignore storage error
          }
        } else {
          await loadFallbackWeather();
        }
      }
    } catch (err: unknown) {
      setError(parseApiError(err) || 'Unable to fetch live dashboard metrics. Please refresh.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WEATHER_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedWeather;
        if (parsed?.weather) setFallbackWeather(parsed);
      }
    } catch {
      // ignore corrupted cache
    }
    fetchDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hour = new Date().getHours();
  const timeGreeting =
    hour < 12 ? t('goodMorning') : hour < 17 ? t('goodAfternoon') : t('goodEvening');
  const activeWeather = data?.weather || fallbackWeather?.weather || null;

  const quickActions = [
    {
      href: '/seed-store',
      label: t('buySeedsAction'),
      sub: 'Certified hybrids',
      bg: 'bg-[#E8F5E9] border-canopy/20',
      img: '/images/cotton-seeds.png',
    },
    {
      href: '/grain-sales',
      label: t('grainSalesAction'),
      sub: 'Sell harvest & mandi',
      bg: 'bg-amberwarm-soft/70 border-amberwarm/30',
      img: '/images/paddy-seeds.jpg',
    },
    {
      href: '/crops',
      label: t('addCrop'),
      sub: 'Track growth stages',
      bg: 'bg-meadow border-canopy/25',
      img: '/images/maize.png',
    },
    {
      href: '/seed-store?tab=purchases',
      label: t('myOrders'),
      sub: 'Invoices & pickups',
      bg: 'bg-[#E3F2FD] border-blue-200',
      img: '/images/groundnut.png',
    },
  ];

  return (
    <div className="space-y-7 animate-fadeIn">
      {data?.mandi_prices && data.mandi_prices.length > 0 && (
        <div className="-mx-4 sm:-mx-6 lg:-mx-8 -mt-4 sm:-mt-6 lg:-mt-8 mb-2">
          <MarketRateTicker rates={data.mandi_prices} href="/grain-sales?tab=rates" />
        </div>
      )}

      {/* Weather Advisory + Greeting Hero Card (matches home_screen.dart dark canopy gradient) */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1B4D3E] via-[#15302A] to-[#12382D] text-white p-6 sm:p-8 shadow-xl relative overflow-hidden border border-canopy/30">
        <div className="absolute -right-12 -top-12 w-72 h-72 rounded-full bg-canopy-light/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-canopy-light text-xs font-bold border border-white/15">
              <span>{t('brandName')}</span>
              <span>•</span>
              <span>{data?.farm_name || profile?.farm_name || 'Partner Farm'}</span>
              {(data?.farmer_code || profile?.farmer_code) && (
                <>
                  <span>•</span>
                  <span className="font-mono text-amberwarm">
                    {data?.farmer_code || profile?.farmer_code}
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {timeGreeting}, {data?.farmer_name || profile?.name || user?.name || 'Farmer'}
            </h2>
            <p className="text-xs sm:text-sm text-meadow/80">
              {profile?.village ? `${profile.village}, ` : ''}
              {profile?.district
                ? `${profile.district}, ${profile.state || 'Andhra Pradesh'}`
                : 'Live crop health, seed ordering, storage booking & direct bank settlement.'}
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link href="/crops">
                <Button variant="harvest" size="sm" leftIcon={<PlusCircle className="w-4 h-4" />}>
                  {t('addCrop')}
                </Button>
              </Link>
              <Link href="/warehouses">
                <Button
                  variant="ghost"
                  size="sm"
                  className="bg-white/10 text-white hover:bg-white/20"
                  leftIcon={<Warehouse className="w-4 h-4" />}
                >
                  {t('bookStorage')}
                </Button>
              </Link>
            </div>
          </div>

          {/* Embedded Weather Advisory Module */}
          <div className="lg:col-span-5 bg-white/10 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/15 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-canopy-light">
                Field Weather Advisory
                {!data?.weather && fallbackWeather?.source === 'open-meteo' && ' • Regional Live'}
              </span>
              <button
                type="button"
                onClick={fetchDashboard}
                className="p-1.5 rounded-lg hover:bg-white/10 text-meadow/80 transition-colors"
                title="Refresh dashboard"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${(loading || weatherLoading) ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {(loading || weatherLoading) && !activeWeather ? (
              <div className="space-y-2">
                <Skeleton className="h-8 w-24 bg-white/20" />
                <Skeleton className="h-4 w-48 bg-white/15" />
              </div>
            ) : activeWeather ? (
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="font-display text-3xl font-bold text-white">
                      {activeWeather.temperature_c}°C
                    </span>
                    <span className="ml-2 text-xs text-meadow/80 font-medium">
                      {activeWeather.condition} • Feels like {activeWeather.feels_like_c}°C
                    </span>
                  </div>
                </div>
                <p className="text-xs font-semibold text-emerald-200 leading-snug">
                  {activeWeather.advisory}
                </p>
                <div className="flex items-center gap-4 pt-1 text-[11px] text-meadow/80 font-mono">
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-canopy-light" />
                    {activeWeather.humidity_percent}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Wind className="w-3.5 h-3.5 text-canopy-light" />
                    {activeWeather.wind_kmh} km/h
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-meadow/75 py-2">
                Tap refresh to sync latest field weather advisory.
              </p>
            )}
          </div>
        </div>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}

      {profile && profile.bank_status !== 'approved' && profile.bank_status !== 'verified' && (
        <Card className="p-4 bg-harvest-50/80 border-amberwarm/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-harvest-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-forest">
              <strong className="font-bold">Bank &amp; KYC Verification Recommended:</strong>{' '}
              Complete your settlement bank account and KYC documents to ensure uninterrupted grain sale payouts.
            </div>
          </div>
          <Link href="/profile" className="shrink-0">
            <Button variant="harvest" size="sm">
              Complete Profile
            </Button>
          </Link>
        </Card>
      )}

      {/* Quick Actions 4-Tile Strip (matches home_screen.dart) */}
      <section className="space-y-3">
        <h3 className="text-sm font-extrabold text-forest">{t('quickActions')}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {quickActions.map((qa) => (
            <Link
              key={qa.href}
              href={qa.href}
              className={`group rounded-2xl border p-4 flex items-center gap-3.5 transition-all hover:shadow-md ${qa.bg}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qa.img}
                alt={qa.label}
                className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white shadow-xs group-hover:scale-105 transition-transform"
              />
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-forest truncate">{qa.label}</div>
                <div className="text-[11px] text-botanical-muted truncate">{qa.sub}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Farm Telemetry Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-botanical-muted">Active Crops</span>
            <div className="w-9 h-9 rounded-xl bg-meadow text-canopy-deep flex items-center justify-center">
              <Trees className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-forest">
            {showSkeleton ? <Skeleton className="h-8 w-14" /> : data?.active_crops_count ?? 0}
          </div>
          <p className="text-[11px] text-botanical-faint mt-1">Standing crop fields</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-botanical-muted">Cultivated Land</span>
            <div className="w-9 h-9 rounded-xl bg-amberwarm-soft/70 text-clay flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-forest">
            {showSkeleton ? <Skeleton className="h-8 w-24" /> : `${data?.total_acres ?? profile?.acres_of_land ?? 0} Ac`}
          </div>
          <p className="text-[11px] text-botanical-faint mt-1">Total registered farm land</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-botanical-muted">Pending Bookings</span>
            <div className="w-9 h-9 rounded-xl bg-meadow text-forest flex items-center justify-center">
              <Warehouse className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-forest">
            {showSkeleton ? <Skeleton className="h-8 w-14" /> : data?.pending_bookings ?? 0}
          </div>
          <p className="text-[11px] text-botanical-faint mt-1">Scheduled storage slots</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-botanical-muted">Recent Earnings</span>
            <div className="w-9 h-9 rounded-xl bg-meadow text-canopy-deep flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-canopy-deep">
            {showSkeleton ? <Skeleton className="h-8 w-28" /> : formatCurrency(data?.recent_earnings ?? 0)}
          </div>
          <p className="text-[11px] text-botanical-faint mt-1">Verified grain payouts</p>
        </Card>
      </div>

      {/* Main Content Split: Your Fields SVG Ring Cards + Live Mandi Rates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Left 8 Cols: Your Fields & Recent Activity */}
        <div className="lg:col-span-8 space-y-7">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-forest">{t('yourFields')}</h2>
                <p className="text-xs text-botanical-muted">Growth completion &amp; inspection readiness</p>
              </div>
              <Link href="/crops" className="text-xs font-bold text-canopy hover:text-forest flex items-center gap-1">
                {t('seeAll')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {showSkeleton ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from({ length: 2 }).map((_, i) => (
                  <Card key={i} className="p-5 space-y-3">
                    <Skeleton className="h-14 w-14 rounded-full mx-auto" />
                    <Skeleton className="h-5 w-1/2" />
                    <Skeleton className="h-4 w-1/3" />
                  </Card>
                ))}
              </div>
            ) : data?.crops && data.crops.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {data.crops.map((crop) => (
                  <Card key={crop.id} className="p-5 flex flex-col justify-between gap-4 hover:border-canopy/50">
                    <div className="flex items-center gap-4">
                      <CropProgressRing percent={crop.stage_progress_percent} stage={crop.stage} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={getCropAssetPath(crop.crop_type)}
                            alt={crop.crop_type}
                            className="w-6 h-6 rounded-md object-cover border border-botanical-line shrink-0"
                          />
                          <h4 className="font-bold text-forest text-base truncate">
                            {crop.crop_name || tCrop(crop.crop_type)}
                          </h4>
                        </div>
                        <p className="text-xs text-botanical-muted mt-1">
                          {tCrop(crop.crop_type)} • <span className="font-mono font-semibold">{crop.acres}</span> Acres • {crop.health_status}
                        </p>
                        <div className="mt-2">
                          <Badge
                            variant={crop.stage === 'Harvest' ? 'harvest' : 'success'}
                            size="sm"
                          >
                            {tStatus(crop.stage)}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-botanical-line flex items-center justify-between">
                      <Link href={`/crops/${crop.id}?tab=scanner`}>
                        <Button variant="secondary" size="sm" leftIcon={<ScanLine className="w-3.5 h-3.5" />}>
                          Leaf Scan
                        </Button>
                      </Link>
                      <Link
                        href={`/crops/${crop.id}?tab=visits`}
                        className="text-xs font-bold text-canopy hover:text-forest flex items-center gap-1"
                      >
                        Field Details <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="p-8 text-center space-y-3">
                <Trees className="w-11 h-11 text-canopy/40 mx-auto" />
                <h3 className="font-bold text-forest">No fields registered yet</h3>
                <p className="text-xs text-botanical-muted max-w-sm mx-auto">
                  Register your crop fields to track growth milestones, agronomy visits, and disease scans.
                </p>
                <Link href="/crops">
                  <Button variant="primary" size="sm" leftIcon={<PlusCircle className="w-4 h-4" />}>
                    {t('addCrop')}
                  </Button>
                </Link>
              </Card>
            )}
          </section>

          {/* Recent Orders & Bookings */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-forest">{t('recentOrdersBookings')}</h3>
                <p className="text-xs text-botanical-muted">Seed orders, storage reservations &amp; grain offers</p>
              </div>
              <div className="flex items-center gap-3">
                {data?.recent_orders && data.recent_orders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllOrdersModal(true)}
                    className="text-xs font-bold text-canopy hover:text-forest flex items-center gap-1"
                  >
                    {t('viewAll')} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {showSkeleton ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-2xl" />
                ))}
              </div>
            ) : data?.recent_orders && data.recent_orders.length > 0 ? (
              <Card className="p-0 overflow-hidden divide-y divide-botanical-line">
                {data.recent_orders.slice(0, 6).map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => setSelectedOrder(ord)}
                    className="w-full text-left p-4 flex items-center justify-between gap-4 hover:bg-canvas/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-canopy"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-canvas border border-botanical-line flex items-center justify-center shrink-0">
                        {ord.type === 'seed_purchase' ? (
                          <ShoppingBag className="w-4 h-4 text-canopy" aria-hidden="true" />
                        ) : ord.type === 'grain_sale' ? (
                          <Coins className="w-4 h-4 text-amberwarm" aria-hidden="true" />
                        ) : (
                          <Warehouse className="w-4 h-4 text-forest" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-forest truncate">{ord.title}</div>
                        <div className="text-xs text-botanical-muted font-mono">
                          {ord.reference} • {formatDate(ord.date, locale)}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-2">
                      <div>
                        {ord.amount > 0 && (
                          <div className="font-mono text-sm font-bold tabular-nums text-forest">
                            {formatCurrency(ord.amount, locale)}
                          </div>
                        )}
                        <Badge variant="neutral" size="sm">
                          {tStatus(ord.status)}
                        </Badge>
                      </div>
                      <ArrowRight className="w-4 h-4 text-botanical-faint" aria-hidden="true" />
                    </div>
                  </button>
                ))}
              </Card>
            ) : (
              <Card className="p-6 text-center text-xs text-botanical-muted">
                <Receipt className="w-8 h-8 text-botanical-faint mx-auto mb-2" />
                No recent orders or warehouse bookings yet.
              </Card>
            )}
          </section>
        </div>

        {/* Right 4 Cols: Today's Mandi Prices */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-botanical-line pb-3">
              <div>
                <h3 className="font-extrabold text-forest text-sm">{t('todaysMandiPrices')}</h3>
                <p className="text-[11px] text-botanical-muted">
                  Per kg &amp; per Quintal{lastUpdatedTime ? ` • Updated ${lastUpdatedTime}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchDashboard}
                  className="p-1.5 rounded-lg border border-botanical-line text-botanical-muted hover:text-forest hover:bg-canvas transition-colors"
                  title="Refresh Mandi Prices"
                  aria-label="Refresh Mandi Prices"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
                <Link href="/grain-sales" className="text-xs font-bold text-canopy hover:text-forest">
                  {t('seeAll')}
                </Link>
              </div>
            </div>

            {showSkeleton ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : data?.mandi_prices && data.mandi_prices.length > 0 ? (
              <div className="divide-y divide-botanical-line">
                {data.mandi_prices.slice(0, 6).map((rate) => {
                  const perQtl = Number(rate.price_per_qtl ?? Number(rate.price_per_kg) * 100);
                  return (
                    <Link
                      key={rate.id || `${rate.crop_type}-${rate.grade}`}
                      href={`/grain-sales?crop=${encodeURIComponent(rate.crop_type)}&grade=${encodeURIComponent(String(rate.grade || 'A'))}`}
                      className="py-3 px-1.5 -mx-1.5 rounded-xl flex items-center justify-between gap-3 hover:bg-canvas/70 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getCropAssetPath(rate.crop_type)}
                          alt={rate.crop_type}
                          className="w-10 h-10 rounded-xl object-cover border border-botanical-line shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="text-sm font-bold text-forest block truncate">
                            {rate.crop_type}
                          </span>
                          <span className="text-[11px] text-botanical-muted">
                            Grade {rate.grade}
                            {rate.variety ? ` • ${rate.variety}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-sm font-bold tabular-nums text-canopy-deep block">
                          {formatCurrency(rate.price_per_kg)}/kg
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-botanical-muted">
                          {formatCurrency(perQtl)}/Qtl
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-botanical-muted text-center py-6">
                No market rate updates published yet.
              </p>
            )}

            <div className="pt-2">
              <Link href="/grain-sales">
                <Button variant="harvest" size="sm" className="w-full">
                  Sell Grain Harvest
                </Button>
              </Link>
            </div>
          </Card>

          <Card className="p-5 bg-meadow/50 border-canopy/20 space-y-2">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/onb_farmer_help_1784644890148.png"
                alt="Farmer Support"
                className="w-12 h-12 rounded-xl object-cover shrink-0 bg-white border border-botanical-line"
              />
              <div>
                <div className="text-xs font-extrabold text-forest">Kisan Helpline</div>
                <div className="font-mono text-sm font-bold text-canopy-deep">+91 9502662924</div>
                <div className="text-[11px] text-botanical-muted">Toll-Free: 1800-425-7890 • Mon–Sat</div>
              </div>
            </div>
            <div className="text-[11px] text-botanical-muted pt-1">
              Partner hubs: {formatQuintals(100)} = 100 kg benchmark storage unit.
            </div>
          </Card>
        </div>
      </div>

      {/* Order Detail Modal (matches home_screen.dart _showOrderDetailModal) */}
      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder?.title || 'Order Details'}
        description={selectedOrder ? `Reference: ${selectedOrder.reference}` : undefined}
        maxWidth="md"
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-2xl bg-canvas border border-botanical-line">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white border border-botanical-line flex items-center justify-center">
                  {selectedOrder.type === 'seed_purchase' ? (
                    <ShoppingBag className="w-5 h-5 text-canopy" />
                  ) : selectedOrder.type === 'grain_sale' ? (
                    <Coins className="w-5 h-5 text-amberwarm" />
                  ) : (
                    <Warehouse className="w-5 h-5 text-forest" />
                  )}
                </div>
                <div>
                  <span className="text-xs font-bold uppercase text-botanical-muted">
                    {selectedOrder.type.replace('_', ' ')}
                  </span>
                  <div className="font-mono text-xs text-forest font-bold">{selectedOrder.reference}</div>
                </div>
              </div>
              <Badge variant={selectedOrder.status === 'paid' || selectedOrder.status === 'completed' || selectedOrder.status === 'confirmed' ? 'success' : 'warning'}>
                {tStatus(selectedOrder.status)}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block">Date</span>
                <span className="font-bold text-forest flex items-center gap-1 mt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-canopy" />
                  {formatDate(selectedOrder.date, locale)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-canvas border border-botanical-line">
                <span className="text-botanical-muted block">Amount</span>
                <span className="font-mono text-sm font-bold text-forest mt-0.5 block">
                  {selectedOrder.amount > 0 ? formatCurrency(selectedOrder.amount, locale) : '—'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <Button variant="outline" size="sm" onClick={() => setSelectedOrder(null)}>
                {t('close')}
              </Button>
              <Link
                href={
                  selectedOrder.type === 'seed_purchase'
                    ? '/seed-store?tab=purchases'
                    : selectedOrder.type === 'grain_sale'
                    ? '/grain-sales'
                    : '/warehouses?tab=bookings'
                }
              >
                <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                  Open Module
                </Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* All Orders & Bookings Modal (matches home_screen.dart _showAllOrdersModal) */}
      <Modal
        isOpen={showAllOrdersModal}
        onClose={() => setShowAllOrdersModal(false)}
        title={t('recentOrdersBookings')}
        description="Complete recent activity across seed orders, storage bookings, and grain offers"
        maxWidth="xl"
      >
        <div className="space-y-3">
          {data?.recent_orders?.map((ord) => (
            <button
              key={ord.id}
              type="button"
              onClick={() => {
                setShowAllOrdersModal(false);
                setSelectedOrder(ord);
              }}
              className="w-full text-left p-3.5 rounded-2xl border border-botanical-line hover:bg-canvas transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-forest truncate">{ord.title}</div>
                <div className="text-xs text-botanical-muted font-mono">
                  {ord.reference} • {formatDate(ord.date, locale)}
                </div>
              </div>
              <div className="text-right shrink-0 flex items-center gap-2">
                {ord.amount > 0 && (
                  <span className="font-mono text-sm font-bold text-forest">
                    {formatCurrency(ord.amount, locale)}
                  </span>
                )}
                <Badge variant="neutral" size="sm">
                  {tStatus(ord.status)}
                </Badge>
              </div>
            </button>
          ))}
          <div className="pt-2 flex justify-between items-center border-t border-botanical-line">
            <Link href="/transactions" className="text-xs font-bold text-canopy hover:underline">
              Open Full Financial Ledger →
            </Link>
            <Button variant="outline" size="sm" onClick={() => setShowAllOrdersModal(false)}>
              {t('close')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
