'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authService } from '@/services';
import { Card, Input, Button, Alert } from '@/components/ui';
import { Phone, Lock, KeyRound, ArrowRight, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { normalizeIndianPhone, parseApiError } from '@/lib/utils';
import { validateIndianMobileMessage, isValidIndianMobile } from '@/lib/validations';
import { useLocale, type LocaleCode } from '@/context/LocaleContext';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { t, locale, setLocale } = useLocale();

  const [step, setStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sandboxOtp, setSandboxOtp] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phoneError, setPhoneError] = useState<string | undefined>();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const hasLen = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasDigit = /\d/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const mobileErr = validateIndianMobileMessage(phone);
    if (mobileErr) {
      setPhoneError(mobileErr);
      return;
    }
    const cleanPhone = normalizeIndianPhone(phone);

    setLoading(true);
    try {
      const otpRes = await authService.forgotPasswordSendOtp({ phone: cleanPhone });
      const issued = (otpRes as unknown as { data?: { code?: string } })?.data?.code || null;
      setSandboxOtp(issued);
      if (issued) setCode(issued);
      setSuccessMsg(`Reset code sent to +91 ${cleanPhone}. Please enter it below with your new password.`);
      setStep(2);
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPhone = normalizeIndianPhone(phone);
    if (!code || code.trim().length < 4) {
      setError('Please enter the OTP verification code.');
      return;
    }
    if (!hasLen || !hasLetter || !hasDigit) {
      setError('New password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await authService.forgotPasswordReset({
        phone: cleanPhone,
        code: code.trim(),
        new_password: newPassword,
      });
      setSuccessMsg('Password has been reset successfully! Redirecting to sign in…');
      setTimeout(() => {
        router.push('/login');
      }, 1500);
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-forest text-white flex flex-col justify-between p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* Top Navbar Brand */}
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between relative z-10">
        <Link href="/" className="flex items-center gap-3 group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo.png"
            alt="Sri Siva Sai Seeds"
            className="w-10 h-10 rounded-xl object-cover bg-white p-0.5 shrink-0"
          />
          <div>
            <span className="font-display text-xl font-bold text-white tracking-tight">
              {t('brandName')}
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
              {t('backToSignIn')}
            </Button>
          </Link>
        </div>
      </div>

      {/* Main Card */}
      <div className="max-w-md w-full mx-auto my-8 animate-scaleUp relative z-10">
        <Card className="p-8 bg-white border-botanical-line shadow-2xl rounded-3xl">
          <div className="text-center space-y-2 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-meadow text-forest flex items-center justify-center mx-auto mb-3">
              <KeyRound className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-forest tracking-tight">Reset Password</h1>
            <p className="text-xs text-botanical-muted">
              {step === 1
                ? 'Step 1 of 2: Enter your registered mobile number to receive a secure OTP code.'
                : 'Step 2 of 2: Enter the OTP code sent to your mobile and choose a new password.'}
            </p>

            {/* Goal Gradient Step Indicator */}
            <div className="pt-2 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-botanical-muted px-1">
                <span className={step >= 1 ? 'text-forest' : ''}>1. Verify Mobile</span>
                <span className={step === 2 ? 'text-forest' : ''}>2. New Password</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="h-1.5 rounded-full bg-canopy transition-colors" />
                <div className={`h-1.5 rounded-full transition-colors ${step === 2 ? 'bg-canopy' : 'bg-meadow'}`} />
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-5">
              <Alert variant="error" onDismiss={() => setError(null)}>
                {error}
              </Alert>
            </div>
          )}

          {successMsg && (
            <div className="mb-5">
              <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>
                {successMsg}
              </Alert>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleSendOtp} noValidate className="space-y-4">
              <Input
                label="Registered Mobile Number"
                placeholder="e.g. 98765 43210 or +91 9876543210…"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={phone}
                error={phoneError}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (phoneError && isValidIndianMobile(e.target.value)) {
                    setPhoneError(undefined);
                  }
                }}
                onBlur={() => {
                  if (phone) {
                    setPhoneError(validateIndianMobileMessage(phone) ?? undefined);
                  }
                }}
                leftIcon={<Phone className="w-4 h-4" />}
              />

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full font-bold"
                isLoading={loading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Send Reset Code
              </Button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} noValidate className="space-y-4 animate-fadeIn">
              {sandboxOtp && (
                <div className="p-3 rounded-xl bg-harvest-50 border border-amberwarm/40 text-xs text-forest flex items-center justify-between">
                  <span>Dev/Sandbox OTP:</span>
                  <strong className="font-mono text-sm tracking-widest">{sandboxOtp}</strong>
                </div>
              )}

              <Input
                label="OTP Verification Code"
                placeholder="Enter 4–6 digit code…"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                leftIcon={<KeyRound className="w-4 h-4" />}
              />

              <Input
                label="New Password"
                placeholder="Min 8 characters…"
                type="password"
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                leftIcon={<Lock className="w-4 h-4" />}
              />

              <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-canvas p-3 rounded-xl border border-botanical-line">
                <span className={`inline-flex items-center gap-1.5 ${hasLen ? 'text-canopy-deep font-bold' : 'text-botanical-muted'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${hasLen ? 'bg-canopy' : 'bg-botanical-line'}`} /> 8+ characters
                </span>
                <span className={`inline-flex items-center gap-1.5 ${hasLetter ? 'text-canopy-deep font-bold' : 'text-botanical-muted'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${hasLetter ? 'bg-canopy' : 'bg-botanical-line'}`} /> One letter
                </span>
                <span className={`inline-flex items-center gap-1.5 ${hasDigit ? 'text-canopy-deep font-bold' : 'text-botanical-muted'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${hasDigit ? 'bg-canopy' : 'bg-botanical-line'}`} /> One number
                </span>
                <span className={`inline-flex items-center gap-1.5 ${passwordsMatch ? 'text-canopy-deep font-bold' : 'text-botanical-muted'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${passwordsMatch ? 'bg-canopy' : 'bg-botanical-line'}`} /> Passwords match
                </span>
              </div>

              <Input
                label="Confirm New Password"
                placeholder="Re-enter new password…"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                error={confirmPassword && !passwordsMatch ? 'Passwords do not match.' : undefined}
                onChange={(e) => setConfirmPassword(e.target.value)}
                leftIcon={<Lock className="w-4 h-4" />}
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
                  className="flex-1 font-bold"
                  isLoading={loading}
                  rightIcon={<CheckCircle2 className="w-4 h-4" />}
                >
                  Update Password
                </Button>
              </div>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-botanical-line flex items-center justify-between text-xs text-botanical-muted">
            <Link href="/login" className="hover:text-forest font-semibold">
              Cancel &amp; Sign In
            </Link>
            <Link href="/help" className="hover:text-forest font-semibold">
              Need Help?
            </Link>
          </div>
        </Card>
      </div>

      <div className="text-center text-xs text-meadow/75 relative z-10">
        Sri Siva Sai Seeds Farmer Support: <strong className="text-white">1800-425-7890</strong> (Toll-Free)
      </div>
    </div>
  );
}
