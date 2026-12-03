'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth, useLocale, useTheme, LocaleCode } from '@/context';
import { Button } from '@/components/ui';
import {
  Sprout,
  Menu,
  X,
  TrendingUp,
  Package,
  Compass,
  Phone,
  HelpCircle,
  LayoutDashboard,
  LogIn,
  UserPlus,
  ArrowRight,
  Moon,
  Sun,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function PublicNavbar() {
  const pathname = usePathname();
  const { isAuthenticated, user } = useAuth();
  const { locale, setLocale } = useLocale();
  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { name: 'Home', href: '/' },
    { name: 'Market Rates', href: '/market-rates', icon: <TrendingUp className="w-4 h-4 text-canopy" /> },
    { name: 'Seed Catalog', href: '/seeds', icon: <Package className="w-4 h-4 text-amberwarm" /> },
    { name: 'Services', href: '/services' },
    { name: 'About Us', href: '/about' },
    { name: 'Contact', href: '/contact' },
    { name: 'Help & FAQ', href: '/help' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-botanical-line transition-all shadow-xs overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-20">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 group shrink-0 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-forest via-canopy-deep to-canopy flex items-center justify-center text-white shadow-md shadow-forest/20 group-hover:scale-105 transition-transform duration-200 shrink-0">
              <Sprout className="w-5 h-5 text-amberwarm" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-lg font-bold tracking-tight text-forest whitespace-nowrap">
                  Sri Siva Sai Seeds
                </span>
                <span className="hidden sm:inline-block text-[10px] uppercase font-bold tracking-wider bg-meadow text-canopy-deep px-1.5 py-0.5 rounded">
                  AgriFlow
                </span>
              </div>
              <p className="text-[11px] text-botanical-muted font-medium tracking-wide truncate">
                Farmer Network &amp; Seed Portal
              </p>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav aria-label="Main Navigation" className="hidden xl:flex items-center gap-0.5">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'px-2.5 py-2 rounded-xl text-[13px] font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy',
                    isActive
                      ? 'bg-meadow text-forest font-bold'
                      : 'text-botanical-muted hover:text-forest hover:bg-canvas'
                  )}
                >
                  {link.icon}
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Auth CTAs + Language Switcher */}
          <div className="hidden xl:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-xl border border-botanical-line text-forest hover:bg-canvas transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
            >
              {isDark ? <Sun className="w-4 h-4 text-amberwarm" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
            </button>
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-xl bg-canvas border border-botanical-line p-0.5"
            >
              {(['en', 'te', 'hi'] as LocaleCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  aria-pressed={locale === code}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy ${
                    locale === code ? 'bg-forest text-white' : 'text-botanical-muted hover:text-forest'
                  }`}
                >
                  {code === 'en' ? 'EN' : code === 'te' ? 'తె' : 'हि'}
                </button>
              ))}
            </div>
            {isAuthenticated ? (
              <Link href="/dashboard">
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<LayoutDashboard className="w-4 h-4" />}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Portal ({user?.name?.split(' ')[0] || 'Dashboard'})
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" leftIcon={<LogIn className="w-4 h-4" />}>
                    Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="primary" size="sm" leftIcon={<UserPlus className="w-4 h-4" />}>
                    Register
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile & Tablet/Laptop Menu Button */}
          <div className="flex xl:hidden items-center gap-2">
            {isAuthenticated && (
              <Link href="/dashboard">
                <Button variant="primary" size="sm">
                  Portal
                </Button>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-xl text-botanical-muted hover:text-forest hover:bg-canvas focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-white border-b border-botanical-line px-4 pt-3 pb-6 space-y-3 animate-fadeIn">
          <div className="space-y-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-meadow text-forest font-semibold'
                      : 'text-botanical-muted hover:text-forest hover:bg-canvas'
                  )}
                >
                  {link.icon || <Compass className="w-4 h-4 text-botanical-faint" />}
                  {link.name}
                </Link>
              );
            })}
          </div>

          <div className="pt-3 border-t border-botanical-line flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Mobile Language"
              className="inline-flex items-center rounded-xl bg-canvas border border-botanical-line p-0.5"
            >
              {(['en', 'te', 'hi'] as LocaleCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                    locale === code ? 'bg-forest text-white' : 'text-botanical-muted hover:text-forest'
                  }`}
                >
                  {code === 'en' ? 'EN' : code === 'te' ? 'తెలుగు' : 'हिन्दी'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-xl border border-botanical-line text-forest hover:bg-canvas transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4 text-amberwarm" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div className="pt-3 border-t border-botanical-line flex flex-col gap-2.5">
            {isAuthenticated ? (
              <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="primary" size="lg" className="w-full" leftIcon={<LayoutDashboard className="w-5 h-5" />}>
                  Go to Farmer Portal
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" size="lg" className="w-full" leftIcon={<LogIn className="w-5 h-5" />}>
                    Farmer Sign In
                  </Button>
                </Link>
                <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" size="lg" className="w-full" leftIcon={<UserPlus className="w-5 h-5" />}>
                    Register New Farmer
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
