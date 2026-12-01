'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authService } from '@/services';
import { Card, Input, Button, Alert } from '@/components/ui';
import { Sprout, Phone, Lock, KeyRound, ArrowRight, ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react';
import { parseApiError } from '@/lib/utils';

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [step, setStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPhone = phone.trim().replace(/\D/g, '');
    if (cleanPhone.length < 8) {
      setError('Please enter a valid registered mobile number.');
      return;
    }

    setLoading(true);
    try {
      await authService.forgotPasswordSendOtp({ phone: cleanPhone });
      setSuccessMsg(`Reset code sent to +91 ${cleanPhone}. Please enter it below with your new password.`);
      setStep(2);
    } catch (err: any) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPhone = phone.trim().replace(/\D/g, '');
    if (!code || code.trim().length < 4) {
      setError('Please enter the OTP verification code.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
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
      setSuccessMsg('Password has been reset successfully! Redirecting to login...');
      setTimeout(() => {
        router.push('/login');
      }, 1500);
    } catch (err: any) {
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
          </div>
        </Link>

        <Link href="/login">
          <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white hover:bg-slate-800">
            Back to Sign In
          </Button>
        </Link>
      </div>

      {/* Main Card */}
      <div className="max-w-md w-full mx-auto my-8 animate-scaleUp">
        <Card className="p-8 bg-white/95 backdrop-blur-xl border border-slate-200/80 shadow-2xl rounded-3xl">
          <div className="text-center space-y-2 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-harvest-50 text-harvest-700 flex items-center justify-center mx-auto mb-3">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Reset Password</h1>
            <p className="text-xs text-slate-500">
              {step === 1
                ? 'Enter your registered phone number to receive a secure OTP code.'
                : 'Enter the OTP code sent to your mobile phone and choose a new password.'}
            </p>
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
            <form onSubmit={handleSendOtp} className="space-y-4">
              <Input
                label="Registered Mobile Number"
                placeholder="e.g. 9876543210"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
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
            <form onSubmit={handleResetPassword} className="space-y-4 animate-fadeIn">
              <Input
                label="OTP Verification Code"
                placeholder="Enter 4-6 digit code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                leftIcon={<KeyRound className="w-4 h-4" />}
              />

              <Input
                label="New Password"
                placeholder="Min 8 characters"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                leftIcon={<Lock className="w-4 h-4" />}
              />

              <Input
                label="Confirm New Password"
                placeholder="Re-enter new password"
                type="password"
                required
                value={confirmPassword}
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

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <Link href="/login" className="hover:text-slate-900">
              Cancel & Sign In
            </Link>
            <Link href="/help" className="hover:text-slate-900">
              Need Help?
            </Link>
          </div>
        </Card>
      </div>

      <div className="text-center text-xs text-slate-500">
        Sri Siva Sai Seeds Farmer Support: <strong>1800-425-7890</strong> (Toll-Free)
      </div>
    </div>
  );
}
