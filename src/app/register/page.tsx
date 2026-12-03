'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { authService } from '@/services';
import { Card, Input, Button, Alert } from '@/components/ui';
import {
  Sprout,
  Phone,
  Lock,
  User,
  UserPlus,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';
import { parseApiError, normalizeIndianPhone } from '@/lib/utils';
import { useLocale, type LocaleCode } from '@/context/LocaleContext';
import { validateFullNameMessage, validateIndianMobileMessage } from '@/lib/validations';

export default function FarmerRegisterPage() {
  const { t, locale, setLocale } = useLocale();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Step 1: Validate inputs & Send OTP
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const nameErr = validateFullNameMessage(name, 'Farmer full name');
    if (nameErr) {
      setError(nameErr);
      return;
    }

    const phoneErr = validateIndianMobileMessage(phone);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    const cleanPhone = normalizeIndianPhone(phone);

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8 || !/(?=.*[A-Za-z])(?=.*\d)/.test(password)) {
      setError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const otpRes = await authService.sendOtp({ phone: cleanPhone, purpose: 'registration' });
      const issued = (otpRes as unknown as { data?: { code?: string } })?.data?.code || null;
      setSandboxOtp(issued);
      if (issued) setOtpCode(issued);
      setSuccessMsg(`Verification code sent to +91 ${cleanPhone}.`);
      setStep(2);
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP & Register Pending Farmer Account
  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPhone = normalizeIndianPhone(phone);
    if (!otpCode.trim() || otpCode.trim().length < 4) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      await authService.verifyOtp({
        phone: cleanPhone,
        code: otpCode.trim(),
        purpose: 'registration',
      });

      const res = await authService.register({
        name: name.trim(),
        phone: cleanPhone,
        email: email.trim() || undefined,
        password,
        otp: otpCode.trim(),
        role: 'farmer',
      });

      setSuccessMsg(
        res.message ||
          'Registration submitted! An administrator or regional manager will approve your farmer account before your first sign in.'
      );
      setStep(3);
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-forest text-white flex flex-col justify-between p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-canopy/20 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-amberwarm/10 blur-3xl pointer-events-none" />

      {/* Top Navbar Brand */}
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between relative z-10">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-canopy flex items-center justify-center text-amberwarm shadow-md group-hover:scale-105 transition-transform">
            <Sprout className="w-5 h-5" />
          </div>
          <div>
            <span className="font-display text-xl font-bold text-white tracking-tight">
              {t('brandName')}
            </span>
            <span className="ml-2 text-[10px] uppercase font-bold tracking-wider bg-forest-soft text-canopy-light px-1.5 py-0.5 rounded border border-canopy/40">
              AgriFlow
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

          <Link href="/login">
            <Button variant="ghost" size="sm" className="text-meadow hover:text-white hover:bg-forest-soft">
              Already registered? Sign In
            </Button>
          </Link>
        </div>
      </div>

      {/* Main Registration Card */}
      <div className="max-w-lg w-full mx-auto my-8 animate-scaleUp relative z-10">
        <Card className="p-8 bg-white border border-botanical-line shadow-2xl rounded-3xl">
          <div className="text-center space-y-2 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-meadow text-forest flex items-center justify-center mx-auto mb-3">
              <UserPlus className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-forest tracking-tight">{t('registerHeading')}</h1>
            <p className="text-xs text-botanical-muted">
              {t('registerSub')}
            </p>

            {/* Step indicator */}
            <div className="flex items-center justify-center gap-2 pt-2">
              <div className={`w-8 h-1.5 rounded-full ${step >= 1 ? 'bg-canopy' : 'bg-meadow'}`} />
              <div className={`w-8 h-1.5 rounded-full ${step >= 2 ? 'bg-canopy' : 'bg-meadow'}`} />
              <div className={`w-8 h-1.5 rounded-full ${step >= 3 ? 'bg-canopy-deep' : 'bg-meadow'}`} />
            </div>
          </div>

          {error && (
            <div className="mb-5">
              <Alert variant="error" onDismiss={() => setError(null)}>
                {error}
              </Alert>
            </div>
          )}

          {successMsg && step !== 3 && (
            <div className="mb-5">
              <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>
                {successMsg}
              </Alert>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleSendOtp} noValidate className="space-y-4">
              <Input
                label="Farmer Full Name"
                placeholder="e.g. Ramesh Reddy"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                leftIcon={<User className="w-4 h-4" />}
              />

              <Input
                label="Mobile Phone Number"
                placeholder="e.g. 9876543210"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                leftIcon={<Phone className="w-4 h-4" />}
                helperText="10-digit mobile number for SMS OTP verification"
              />

              <Input
                label="Email Address (Optional)"
                placeholder="farmer@example.com"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Create Password"
                  placeholder="Min 8 chars"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  leftIcon={<Lock className="w-4 h-4" />}
                />
                <Input
                  label="Confirm Password"
                  placeholder="Re-enter password"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  leftIcon={<Lock className="w-4 h-4" />}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full font-bold shadow-lg shadow-forest/20"
                isLoading={loading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Send Verification OTP
              </Button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleCompleteRegistration} className="space-y-4 animate-fadeIn">
              <div className="p-4 rounded-2xl bg-canvas border border-botanical-line text-xs text-botanical-ink space-y-1">
                <div className="font-semibold text-forest">Registration Details:</div>
                <div>Name: <strong>{name}</strong></div>
                <div>Phone: <strong>+91 {normalizeIndianPhone(phone)}</strong></div>
                {sandboxOtp && (
                  <div className="text-canopy-deep font-semibold pt-1">
                    Dev / Sandbox OTP: <code className="px-1.5 py-0.5 rounded bg-meadow">{sandboxOtp}</code>
                  </div>
                )}
              </div>

              <Input
                label="Verification Code (OTP)"
                placeholder="Enter 6-digit OTP"
                type="text"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                leftIcon={<KeyRound className="w-4 h-4" />}
                autoFocus
              />

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => setStep(1)}
                  leftIcon={<ArrowLeft className="w-4 h-4" />}
                >
                  Back
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="flex-1 font-bold shadow-lg shadow-forest/20"
                  isLoading={loading}
                  rightIcon={<CheckCircle2 className="w-4 h-4" />}
                >
                  Verify &amp; Create Account
                </Button>
              </div>
            </form>
          )}

          {step === 3 && (
            <div className="text-center space-y-4 py-4 animate-fadeIn">
              <div className="w-16 h-16 rounded-full bg-meadow text-canopy-deep flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h3 className="font-display text-xl font-bold text-forest">Application Submitted!</h3>
              <p className="text-xs text-botanical-muted leading-relaxed max-w-sm mx-auto">
                {successMsg ||
                  'Your farmer account is pending regional manager or admin approval. Once approved, sign in with your mobile number and password.'}
              </p>
              <Link href="/login" className="block pt-2">
                <Button variant="primary" size="lg" className="w-full font-bold">
                  Proceed to Sign In
                </Button>
              </Link>
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-botanical-line flex items-center gap-2 text-[11px] text-botanical-muted">
            <ShieldCheck className="w-4 h-4 text-canopy shrink-0" />
            <span>Exclusively for Farmers. All data is protected under Sri Siva Sai Seeds KYC.</span>
          </div>
        </Card>

        <p className="text-center text-xs text-meadow/80 mt-5">
          Already registered?{' '}
          <Link href="/login" className="font-bold text-amberwarm hover:underline underline-offset-4">
            Sign in here
          </Link>
        </p>
      </div>

      <div className="text-center text-xs text-meadow/75 relative z-10">
        Sri Siva Sai Seeds Farmer Support: <strong className="text-white">+91 9502662924</strong> • Toll-Free: <strong className="text-white">1800-425-7890</strong>
      </div>
    </div>
  );
}
