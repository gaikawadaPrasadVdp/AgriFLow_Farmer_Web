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
    { name: 'Market Rates', href: '/market-rates', icon: <TrendingUp className="w-4 h-4 text-emerald-600" /> },
    { name: 'Seed Catalog', href: '/seeds', icon: <Package className="w-4 h-4 text-harvest-600" /> },
    { name: 'Services', href: '/services' },
    { name: 'About Us', href: '/about' },
    { name: 'Contact', href: '/contact' },
    { name: 'Help & FAQ', href: '/help' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 transition-all shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-brand-700 via-brand-600 to-harvest-500 flex items-center justify-center text-white shadow-md shadow-brand-600/20 group-hover:scale-105 transition-transform duration-200">
              <Sprout className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black tracking-tight text-slate-900">
                  Agri<span className="text-brand-600">Flow</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-widest bg-brand-100 text-brand-800 px-1.5 py-0.5 rounded">
                  Farmer
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium tracking-wide">
                Sri Siva Sai Seeds Network
              </p>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav aria-label="Main Navigation" className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'px-2.5 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy',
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
          <div className="hidden lg:flex items-center gap-2 shrink-0">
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
                  size="md"
                  leftIcon={<LayoutDashboard className="w-4 h-4" />}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Farmer Portal ({user?.name?.split(' ')[0] || 'Dashboard'})
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="md" leftIcon={<LogIn className="w-4 h-4" />}>
                    Farmer Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button variant="primary" size="md" leftIcon={<UserPlus className="w-4 h-4" />}>
                    Register Now
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex lg:hidden items-center gap-2">
            {isAuthenticated && (
              <Link href="/dashboard">
                <Button variant="primary" size="sm">
                  Portal
                </Button>
              </Link>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 pt-3 pb-6 space-y-3 animate-fadeIn">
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
                      ? 'bg-brand-50 text-brand-700 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  )}
                >
                  {link.icon || <Compass className="w-4 h-4 text-slate-400" />}
                  {link.name}
                </Link>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-col gap-2.5">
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
