'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth, useLocale, useTheme, useToast } from '@/context';
import { authService, notificationService } from '@/services';
import { Card, Button, Input, Alert, Badge, Select } from '@/components/ui';
import { parseApiError } from '@/lib/utils';
import { enableBrowserPushNotifications, getWebPushState } from '@/lib/fcm';
import { Lock, ShieldCheck, KeyRound, CheckCircle2, Sun, Moon, BellRing, Globe, FileText, PhoneCall, ExternalLink } from 'lucide-react';

export default function FarmerSettingsPage() {
  const { user, profile } = useAuth();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useLocale();
  const { showToast } = useToast();

  const [pushLoading, setPushLoading] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [hasPushToken, setHasPushToken] = useState(false);

  useEffect(() => {
    const st = getWebPushState();
    setPushPermission(st.permission);
    setHasPushToken(Boolean(st.registeredToken));
  }, []);

  const handleEnablePush = async () => {
    setPushLoading(true);
    try {
      const res = await enableBrowserPushNotifications();
      const st = getWebPushState();
      setPushPermission(st.permission);
      setHasPushToken(Boolean(st.registeredToken));
      showToast({
        title: res.ok ? 'Push Notifications' : 'Permission Required',
        message: res.message,
        variant: res.ok ? 'success' : 'warning',
      });
    } catch (err: unknown) {
      showToast({ title: 'Push Setup Error', message: parseApiError(err), variant: 'error' });
    } finally {
      setPushLoading(false);
    }
  };

  const handleSendTestPush = async () => {
    setTestingPush(true);
    try {
      const res = await notificationService.sendTestPush();
      showToast({
        title: 'Test Alert Triggered',
        message: res.message || 'Check your notifications center or browser alerts.',
        variant: 'info',
      });
    } catch (err: unknown) {
      showToast({ title: 'Test Failed', message: parseApiError(err), variant: 'error' });
    } finally {
      setTestingPush(false);
    }
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const hasLen = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasDigit = /\d/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!currentPassword) {
      setError('Please enter your current password.');
      return;
    }
    if (!hasLen || !hasLetter || !hasDigit) {
      setError('New password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('New password must be different from your current password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      const msg = 'Your password has been changed successfully.';
      setSuccessMsg(msg);
      showToast({ title: 'Password Updated', message: msg, variant: 'success' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest tracking-tight flex items-center gap-2.5">
          <Lock className="w-7 h-7 text-canopy" />
          Security &amp; Account Settings
        </h1>
        <p className="text-xs sm:text-sm text-botanical-muted">
          Manage your account credentials, login password, and verify your account status.
        </p>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {successMsg && <Alert variant="success" onDismiss={() => setSuccessMsg(null)}>{successMsg}</Alert>}

      {/* Account Info Card */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-botanical-line pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-canopy" />
            <h3 className="font-display font-bold text-forest text-sm">Account Identification</h3>
          </div>
          <Badge variant="success" size="sm">
            Farmer Account
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
            <span className="text-botanical-muted block font-medium">{t('farmerIdLabel')}:</span>
            <span className="font-mono font-bold text-forest mt-0.5 block truncate">
              {profile?.farmer_code || profile?.farmer_id || user?.id || '—'}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
            <span className="text-botanical-muted block font-medium">Registered Mobile:</span>
            <span className="font-mono font-bold text-forest mt-0.5 block">
              +91 {profile?.phone || user?.phone || '—'}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-canvas border border-botanical-line">
            <span className="text-botanical-muted block font-medium">Portal Access Role:</span>
            <span className="font-bold text-canopy-deep mt-0.5 block">
              Farmer / Agricultural Producer
            </span>
          </div>
        </div>
      </Card>

      {/* Appearance, Language & Push Notification Preferences */}
      <Card className="p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-botanical-line pb-3">
          <div className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-canopy" aria-hidden="true" />
            <div>
              <h3 className="font-display font-bold text-forest text-sm">
                {t('darkModeLabel')} &amp; {t('pushAlertsLabel')}
              </h3>
              <p className="text-xs text-botanical-muted">
                Customize display theme, regional portal language, and real-time browser push alerts.
              </p>
            </div>
          </div>
          <Badge variant={pushPermission === 'granted' ? 'success' : 'neutral'} size="sm">
            Push: {pushPermission}
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-canvas border border-botanical-line flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-forest block">{t('darkModeLabel')}</span>
              <span className="text-[11px] text-botanical-muted">
                Current: {theme === 'dark' ? 'Botanical Dark' : 'Botanical Light'}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              leftIcon={theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            >
              {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
            </Button>
          </div>

          <div className="p-4 rounded-xl bg-canvas border border-botanical-line flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-canopy shrink-0" aria-hidden="true" />
              <span className="text-xs font-bold text-forest">{t('preferredLanguageTitle')}</span>
            </div>
            <div className="w-36">
              <Select
                aria-label="Select portal language"
                value={locale}
                onChange={(e) => setLocale(e.target.value as 'en' | 'te' | 'hi')}
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </Select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleEnablePush}
            isLoading={pushLoading}
            leftIcon={<BellRing className="w-4 h-4" />}
          >
            {hasPushToken ? 'Refresh Push Subscription' : 'Enable Browser Push Alerts'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSendTestPush}
            isLoading={testingPush}
          >
            Send Test Notification
          </Button>
        </div>
      </Card>

      {/* Change Password Card */}
      <Card className="p-6 space-y-6">
        <div className="flex items-center gap-2 border-b border-botanical-line pb-3">
          <KeyRound className="w-5 h-5 text-amberwarm" />
          <div>
            <h3 className="font-display font-bold text-forest text-sm">Change Account Password</h3>
            <p className="text-xs text-botanical-muted">Ensure your new password contains at least 8 characters.</p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} noValidate className="space-y-4 max-w-lg">
          <Input
            label="Current Password"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
          />

          <Input
            label="New Password"
            type="password"
            placeholder="Min 8 characters…"
            autoComplete="new-password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
          />

          <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-canvas p-3 rounded-xl border border-botanical-line">
            <span className={hasLen ? 'text-canopy-deep font-bold' : 'text-botanical-muted'}>
              {hasLen ? '✓' : '○'} 8+ characters
            </span>
            <span className={hasLetter ? 'text-canopy-deep font-bold' : 'text-botanical-muted'}>
              {hasLetter ? '✓' : '○'} One letter
            </span>
            <span className={hasDigit ? 'text-canopy-deep font-bold' : 'text-botanical-muted'}>
              {hasDigit ? '✓' : '○'} One number
            </span>
            <span className={passwordsMatch ? 'text-canopy-deep font-bold' : 'text-botanical-muted'}>
              {passwordsMatch ? '✓' : '○'} Passwords match
            </span>
          </div>

          <Input
            label="Confirm New Password"
            type="password"
            placeholder="Re-enter new password…"
            autoComplete="new-password"
            required
            value={confirmPassword}
            error={confirmPassword && !passwordsMatch ? 'Passwords do not match.' : undefined}
            onChange={(e) => setConfirmPassword(e.target.value)}
            leftIcon={<Lock className="w-4 h-4" />}
          />

          <div className="p-3 rounded-xl bg-harvest-50 border border-amberwarm/40 text-xs text-forest">
            <strong>Security Notice:</strong> Updating your password will revoke all other active sessions on other devices.
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={loading}
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              Update Password
            </Button>
          </div>
        </form>
      </Card>

      {/* Help, Support & Legal Links (matches account_screen.dart menu items) */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-botanical-line pb-3">
          <FileText className="w-5 h-5 text-canopy" />
          <h3 className="font-display font-bold text-forest text-sm">{t('legalSupportTitle')}</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <a
            href="tel:+919502662924"
            className="p-3.5 rounded-xl bg-canvas border border-botanical-line hover:border-canopy transition-colors flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5">
              <PhoneCall className="w-4 h-4 text-canopy" />
              <div>
                <div className="font-bold text-forest">Help &amp; Support Desk</div>
                <div className="font-mono text-botanical-muted">+91 9502662924 • 1800-425-7890</div>
              </div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-botanical-muted" />
          </a>

          <Link
            href="/help"
            className="p-3.5 rounded-xl bg-canvas border border-botanical-line hover:border-canopy transition-colors flex items-center justify-between"
          >
            <div>
              <div className="font-bold text-forest">Help Center &amp; FAQs</div>
              <div className="text-botanical-muted">Seed ordering, storage &amp; payout guides</div>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-botanical-muted" />
          </Link>

          <Link
            href="/terms"
            className="p-3.5 rounded-xl bg-canvas border border-botanical-line hover:border-canopy transition-colors flex items-center justify-between"
          >
            <span className="font-bold text-forest">{t('termsOfService')}</span>
            <ExternalLink className="w-3.5 h-3.5 text-botanical-muted" />
          </Link>

          <Link
            href="/privacy"
            className="p-3.5 rounded-xl bg-canvas border border-botanical-line hover:border-canopy transition-colors flex items-center justify-between"
          >
            <span className="font-bold text-forest">{t('privacyPolicy')}</span>
            <ExternalLink className="w-3.5 h-3.5 text-botanical-muted" />
          </Link>
        </div>
      </Card>
    </div>
  );
}
