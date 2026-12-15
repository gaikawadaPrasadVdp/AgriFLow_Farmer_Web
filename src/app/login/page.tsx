'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, useLocale, LocaleCode } from '@/context';
import { Card, Input, Button, Alert, Modal } from '@/components/ui';
import {
  Phone,
  Lock,
  LogIn,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  MapPin,
  HelpCircle,
  PhoneCall,
  ExternalLink,
  LogOut,
} from 'lucide-react';
import { normalizeIndianPhone, parseApiError } from '@/lib/utils';
import { validateIndianMobileMessage } from '@/lib/validations';

const REMEMBER_PHONE_KEY = 'agriflow_remember_phone';
const ADMIN_PORTAL_URL = (
  process.env.NEXT_PUBLIC_ADMIN_WEB_URL || 'https://agri-f-low-admin-web.vercel.app'
).replace(/\/+$/, '') + '/';

function formatRoleLabel(role: string): string {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'manager') return 'Manager';
  if (role === 'admin') return 'Admin';
  return role.replace(/_/g, ' ');
}

function FarmerLoginForm() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, login, logout } = useAuth();
  const { locale, setLocale, t } = useLocale();
  const searchParams = useSearchParams();

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [rememberPhone, setRememberPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [unauthorizedRedirect, setUnauthorizedRedirect] = useState(false);
  const [showGetAccess, setShowGetAccess] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedPhone = localStorage.getItem(REMEMBER_PHONE_KEY);
      if (savedPhone) {
        setPhone(savedPhone);
        setRememberPhone(true);
      }
    }
  }, []);

  useEffect(() => {
    if (searchParams?.get('session_expired') === 'true') {
      setSessionExpired(true);
    }
    if (searchParams?.get('unauthorized') === 'admin_role') {
      setUnauthorizedRedirect(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!authLoading && isAuthenticated && user?.role === 'farmer') {
      router.replace('/dashboard');
    }
  }, [authLoading, isAuthenticated, user, router]);

  const validatePhone = (raw: string): string | undefined => {
    if (raw.includes('@')) {
      return 'Enter your registered 10-digit mobile number rather than email.';
    }
    return validateIndianMobileMessage(raw) ?? undefined;
  };

  const validatePassword = (raw: string): string | undefined => {
    if (!raw.trim()) return 'Password is required';
    if (raw.length < 6) return 'Password must be at least 6 characters';
    return undefined;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUnauthorizedRedirect(false);

    const pErr = validatePhone(phone);
    const pwErr = validatePassword(password);
    setPhoneError(pErr);
    setPasswordError(pwErr);
    if (pErr || pwErr) return;

    const cleanPhone = normalizeIndianPhone(phone);
    setLoading(true);
    try {
      if (typeof window !== 'undefined') {
        if (rememberPhone) {
          localStorage.setItem(REMEMBER_PHONE_KEY, cleanPhone);
        } else {
          localStorage.removeItem(REMEMBER_PHONE_KEY);
        }
      }
      await login({ phone: cleanPhone, password });
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    setSwitchingAccount(true);
    setError(null);
    setUnauthorizedRedirect(false);
    try {
      await logout();
    } finally {
      setSwitchingAccount(false);
    }
  };

  const isStaffSession = Boolean(
    !authLoading && isAuthenticated && user && user.role !== 'farmer'
  );

  return (
    <div className="min-h-screen bg-forest text-white flex flex-col justify-between p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* Subtle Botanical Glow */}
      <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-canopy/20 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-amberwarm/10 blur-3xl pointer-events-none" />

      {/* Top Navbar Brand */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between relative z-10">
        <Link href="/" className="flex items-center gap-3 group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo.png"
            alt="Sri Siva Sai Seeds"
            className="w-11 h-11 rounded-xl object-cover bg-white p-0.5 shadow-md"
          />
          <div>
            <span className="font-display text-xl font-bold text-white tracking-tight block leading-tight">
              {t('brandName')}
            </span>
            <span className="text-[11px] font-semibold text-canopy-light">
              {t('brandSub')}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-xl bg-forest-soft border border-canopy/30 p-0.5">
            {(['en', 'te', 'hi'] as LocaleCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                  locale === code ? 'bg-amberwarm text-forest' : 'text-meadow/75 hover:text-white'
                }`}
              >
                {code === 'en' ? 'EN' : code === 'te' ? 'తెలుగు' : 'हिन्दी'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Card */}
      <div className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
        {/* Left Visual Story (from SriSivaSaiSeeds-FarmerApp assets) */}
        <div className="hidden lg:block lg:col-span-6 space-y-6 pr-4">
          <div className="rounded-3xl overflow-hidden border border-canopy/30 shadow-2xl relative aspect-[4/3]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/village-hero.png"
              alt="Sri Siva Sai Seeds Farming Community"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/20 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 space-y-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-amberwarm text-forest text-xs font-bold">
                Trusted Seeds • Direct Mandi Trading
              </span>
              <h2 className="font-display text-2xl font-bold text-white leading-snug">
                Track every crop, order certified hybrids, and settle grain sales directly.
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-forest-soft/90 border border-canopy/25 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/onb_track_crop_1784644792435.png"
                alt="Crop Tracking"
                className="w-11 h-11 rounded-xl object-cover shrink-0 bg-white"
              />
              <div>
                <div className="font-bold text-white">Crop Lifecycle</div>
                <div className="text-meadow/75 text-[11px]">Sowing to harvest &amp; visits</div>
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-forest-soft/90 border border-canopy/25 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/onb_mandi_prices_1784644862143.png"
                alt="Mandi Rates"
                className="w-11 h-11 rounded-xl object-cover shrink-0 bg-white"
              />
              <div>
                <div className="font-bold text-white">Live Mandi Rates</div>
                <div className="text-meadow/75 text-[11px]">Daily APMC benchmarks</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sign In Card */}
        <div className="lg:col-span-6 max-w-md w-full mx-auto animate-scaleUp">
          <Card className="p-8 bg-white border-botanical-line shadow-2xl rounded-3xl">
            {isStaffSession && user ? (
              <div className="space-y-5">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center mx-auto mb-3">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-meadow text-forest text-xs font-bold uppercase tracking-wider">
                    {formatRoleLabel(user.role)} Session Active
                  </span>
                  <h1 className="font-display text-2xl font-bold text-forest tracking-tight">
                    Staff Account Authenticated
                  </h1>
                  <p className="text-xs text-botanical-muted">
                    Signed in as <strong className="text-forest">{user.name || user.phone}</strong> ({user.phone}
                    {user.email ? ` • ${user.email}` : ''})
                  </p>
                </div>

                <Alert variant={unauthorizedRedirect ? 'error' : 'warning'}>
                  <strong>Farmer Portal Access Restricted (RBAC):</strong> Farmer pages
                  (&#47;dashboard, &#47;crops, &#47;seed-store, &#47;grain-sales) are reserved strictly
                  for <code className="font-mono font-bold">farmer</code> accounts. Please use the
                  AgriFlow Admin &amp; Manager Portal for {formatRoleLabel(user.role)} operations.
                </Alert>

                <div className="space-y-3 pt-1">
                  <a
                    href={ADMIN_PORTAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      className="w-full font-bold shadow-lg shadow-forest/15"
                      rightIcon={<ExternalLink className="w-4 h-4" />}
                    >
                      Open Admin Web Portal
                    </Button>
                  </a>

                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    className="w-full"
                    isLoading={switchingAccount}
                    onClick={handleSwitchAccount}
                    leftIcon={<LogOut className="w-4 h-4" />}
                  >
                    Sign Out &amp; Switch to Farmer Account
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="text-center space-y-2 mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-meadow text-forest flex items-center justify-center mx-auto mb-3">
                    <LogIn className="w-6 h-6" />
                  </div>
                  <h1 className="font-display text-2xl font-bold text-forest tracking-tight">
                    {t('signInHeading')}
                  </h1>
                  <p className="text-xs text-botanical-muted">
                    {t('signInSub')}
                  </p>
                </div>

                {sessionExpired && !error && (
                  <div className="mb-5">
                    <Alert variant="warning" onDismiss={() => setSessionExpired(false)}>
                      {t('sessionExpiredMsg')}
                    </Alert>
                  </div>
                )}

                {error && (
                  <div className="mb-5">
                    <Alert variant="error" onDismiss={() => setError(null)}>
                      {error}
                    </Alert>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <Input
                    label={t('mobileLabel')}
                    placeholder="e.g. 98765 43210 or +91 9876543210…"
                    type="tel"
                    inputMode="tel"
                    required
                    value={phone}
                    error={phoneError}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (phoneError) setPhoneError(validatePhone(e.target.value));
                    }}
                    onBlur={() => setPhoneError(validatePhone(phone))}
                    leftIcon={<Phone className="w-4 h-4" />}
                    autoComplete="username tel"
                  />

                  <div className="space-y-1">
                    <Input
                      label={t('passwordLabel')}
                      placeholder="Enter your password…"
                      type="password"
                      required
                      value={password}
                      error={passwordError}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (passwordError) setPasswordError(validatePassword(e.target.value));
                      }}
                      onBlur={() => setPasswordError(validatePassword(password))}
                      leftIcon={<Lock className="w-4 h-4" />}
                      autoComplete="current-password"
                    />
                    <div className="flex items-center justify-between pt-1.5">
                      <label className="inline-flex items-center gap-2 text-xs text-botanical-muted cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberPhone}
                          onChange={(e) => setRememberPhone(e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-botanical-line text-canopy focus:ring-canopy"
                        />
                        <span>Remember mobile</span>
                      </label>
                      <Link
                        href="/forgot-password"
                        className="text-xs font-bold text-canopy hover:text-canopy-deep transition-colors"
                      >
                        {t('forgotPasswordLink')}
                      </Link>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    className="w-full font-bold shadow-lg shadow-forest/15"
                    isLoading={loading}
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                  >
                    {t('loginBtn')}
                  </Button>
                </form>

                <div className="mt-5 pt-4 border-t border-botanical-line space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setShowGetAccess(true)}
                      className="inline-flex items-center gap-1.5 font-semibold text-canopy hover:text-canopy-deep transition-colors"
                    >
                      <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      No credentials? Get access
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-botanical-muted">
                    <ShieldCheck className="w-4 h-4 text-canopy shrink-0" />
                    <span>
                      Dedicated portal for Farmers. Accounts are created by your regional Admin office.
                    </span>
                  </div>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>

      <Modal
        isOpen={showGetAccess}
        onClose={() => setShowGetAccess(false)}
        title={t('getAccessTitle')}
        description={t('getAccessDesc')}
        maxWidth="md"
      >
        <div className="space-y-4">
          <a
            href="tel:+919502662924"
            className="flex items-start gap-3 p-4 rounded-2xl bg-canvas border border-botanical-line hover:border-canopy transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-meadow text-canopy-deep flex items-center justify-center shrink-0">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-bold text-forest">Call Sri Siva Sai Seeds</div>
              <div className="font-mono text-sm font-bold text-canopy-deep mt-0.5">+91 9502662924</div>
              <div className="text-xs text-botanical-muted mt-0.5">Toll-Free Kisan Support: 1800-425-7890</div>
            </div>
          </a>

          <a
            href="https://maps.google.com/?q=Sri+Siva+Sai+Seeds+Plot+23+Phase+2+IDA+Kurnool+Andhra+Pradesh+518004"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-3 p-4 rounded-2xl bg-canvas border border-botanical-line hover:border-canopy transition-colors"
          >
            <div className="w-10 h-10 rounded-xl bg-harvest-50 text-harvest-700 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-bold text-forest flex items-center gap-1.5">
                Visit Nearest Office
                <ExternalLink className="w-3.5 h-3.5 text-botanical-muted" />
              </div>
              <div className="text-xs text-botanical-muted mt-0.5">
                Plot No. 23, Phase-2, IDA, Kurnool, Andhra Pradesh 518004
              </div>
            </div>
          </a>

          <div className="pt-2 flex justify-end gap-2.5">
            <Button variant="outline" size="md" onClick={() => setShowGetAccess(false)}>
              {t('close')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Footer support snippet */}
      <div className="text-center text-xs text-meadow/70 relative z-10">
        Sri Siva Sai Seeds, Kurnool, Andhra Pradesh • Support: <strong className="text-white">+91 9502662924</strong> • Toll-Free: <strong className="text-white">1800-425-7890</strong>
      </div>
    </div>
  );
}

export default function FarmerLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-forest" />}>
      <FarmerLoginForm />
    </Suspense>
  );
}
