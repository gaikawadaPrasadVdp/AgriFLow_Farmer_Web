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
import { parseApiError } from '@/lib/utils';
import { useLocale } from '@/context/LocaleContext';

function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export default function FarmerRegisterPage() {
  const { t } = useLocale();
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

    const cleanPhone = normalizeIndianPhone(phone);
    if (name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-950 to-brand-950 flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      {/* Top Navbar Brand */}
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-harvest-500 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
            <Sprout className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xl font-black text-white tracking-tight">
              Agri<span className="text-brand-400">Flow</span>
            </span>
            <span className="ml-2 text-[10px] uppercase font-bold tracking-wider bg-brand-900 text-brand-300 px-1.5 py-0.5 rounded border border-brand-700/50">
              Farmer
            </span>
          </div>
        </Link>

        <Link href="/login">
          <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white hover:bg-slate-800">
            Already registered? Sign In
          </Button>
        </Link>
      </div>

      {/* Main Registration Card */}
      <div className="max-w-lg w-full mx-auto my-8 animate-scaleUp">
        <Card className="p-8 bg-white/95 backdrop-blur-xl border border-slate-200/80 shadow-2xl rounded-3xl">
          <div className="text-center space-y-2 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-3">
              <UserPlus className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Register New Farmer</h1>
            <p className="text-xs text-slate-500">
              Join thousands of farmers benefiting from Sri Siva Sai Seeds high-germination hybrids and live mandi rates.
            </p>

            {/* Step indicator */}
            <div className="flex items-center justify-center gap-2 pt-2">
              <div className={`w-8 h-1.5 rounded-full ${step >= 1 ? 'bg-brand-600' : 'bg-slate-200'}`} />
              <div className={`w-8 h-1.5 rounded-full ${step >= 2 ? 'bg-brand-600' : 'bg-slate-200'}`} />
              <div className={`w-8 h-1.5 rounded-full ${step >= 3 ? 'bg-emerald-600' : 'bg-slate-200'}`} />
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
                className="w-full font-bold shadow-lg shadow-brand-600/20"
                isLoading={loading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Send Verification OTP
              </Button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleCompleteRegistration} className="space-y-4 animate-fadeIn">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">Registration Details:</div>
                <div>Name: <strong>{name}</strong></div>
                <div>Phone: <strong>+91 {normalizeIndianPhone(phone)}</strong></div>
                {sandboxOtp && (
                  <div className="text-brand-700 font-semibold pt-1">
                    Dev / Sandbox OTP: <code className="px-1.5 py-0.5 rounded bg-brand-100">{sandboxOtp}</code>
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
                  className="flex-1 font-bold shadow-lg shadow-brand-600/20"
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
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h3 className="text-xl font-black text-slate-900">Application Submitted!</h3>
              <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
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

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Exclusively for Farmers. All data is protected under Sri Siva Sai Seeds KYC.</span>
          </div>
        </Card>

        <p className="text-center text-xs text-slate-400 mt-5">
          Already registered?{' '}
          <Link href="/login" className="font-bold text-brand-400 hover:text-brand-300 underline underline-offset-4">
            Sign in here
          </Link>
        </p>
      </div>

      <div className="text-center text-xs text-slate-500">
        Sri Siva Sai Seeds Farmer Support: <strong>1800-425-7890</strong> (Toll-Free)
      </div>
    </div>
  );
}
