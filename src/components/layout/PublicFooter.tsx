'use client';

import React from 'react';
import Link from 'next/link';
import { Sprout, Phone, Mail, MapPin, ShieldCheck, Award, HeartHandshake, ArrowUpRight } from 'lucide-react';
import { useLocale } from '@/context/LocaleContext';

export function PublicFooter() {
  const { t } = useLocale();
  return (
    <footer className="bg-forest text-meadow/80 border-t border-canopy/30">
      {/* Top Banner */}
      <div className="border-b border-canopy/20 bg-forest-soft/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-canopy/20 border border-canopy/30 flex items-center justify-center text-canopy-light shrink-0">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-white">100% Certified Seeds</h4>
                <p className="text-xs text-meadow/70 mt-0.5">High-germination genetic purity guaranteed</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amberwarm/15 border border-amberwarm/30 flex items-center justify-center text-amberwarm shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-white">Transparent Mandi Rates</h4>
                <p className="text-xs text-meadow/70 mt-0.5">Live market rates updated daily without middlemen</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-canopy-light/15 border border-canopy-light/30 flex items-center justify-center text-canopy-light shrink-0">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-white">Dedicated Farmer Advisory</h4>
                <p className="text-xs text-meadow/70 mt-0.5">Free field inspections and crop disease scanning</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Company Info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-canopy-deep to-canopy flex items-center justify-center text-amberwarm shadow-md border border-canopy-light/30">
                <Sprout className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display text-xl font-bold tracking-tight text-white">
                  {t('brandName')}
                </span>
                <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded bg-forest-soft text-canopy-light border border-canopy/40">
                  {t('brandSub')}
                </span>
              </div>
            </div>
            <p className="text-sm text-meadow/75 leading-relaxed max-w-sm">
              {t('heroSubheadline')}
            </p>
            <div className="pt-2 text-xs text-meadow/75 space-y-2">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-amberwarm shrink-0" />
                <span>Plot No. 23, Phase-2, IDA, Kurnool, Andhra Pradesh 518004, India</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-amberwarm shrink-0" />
                <span>Direct Support: +91 9502662924 • Toll-Free: 1800-425-7890</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-amberwarm shrink-0" />
                <span>support@srisivasaiseeds.com</span>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h5 className="text-sm font-bold uppercase tracking-wider text-white mb-4">{t('farmerPortalBtn')}</h5>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/login" className="hover:text-amberwarm transition-colors">
                  {t('signInHeading')}
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-amberwarm transition-colors">
                  {t('registerFarm')}
                </Link>
              </li>
              <li>
                <Link href="/market-rates" className="hover:text-amberwarm transition-colors">
                  {t('navPublicRates')}
                </Link>
              </li>
              <li>
                <Link href="/seeds" className="hover:text-amberwarm transition-colors">
                  {t('navPublicSeeds')}
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-amberwarm transition-colors">
                  {t('navPublicServices')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Information */}
          <div>
            <h5 className="text-sm font-bold uppercase tracking-wider text-white mb-4">{t('navPublicAbout')}</h5>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/about" className="hover:text-amberwarm transition-colors">
                  {t('navPublicAbout')}
                </Link>
              </li>
              <li>
                <Link href="/services" className="hover:text-amberwarm transition-colors">
                  {t('navPublicServices')}
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-amberwarm transition-colors">
                  {t('navPublicHelp')}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-amberwarm transition-colors">
                  {t('navPublicContact')}
                </Link>
              </li>
              <li>
                <a
                  href="https://www.srisivasaiseeds.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-amberwarm transition-colors flex items-center gap-1 text-meadow/75"
                >
                  Sri Siva Sai Seeds
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </li>
            </ul>
          </div>

          {/* Legal & Compliance */}
          <div>
            <h5 className="text-sm font-bold uppercase tracking-wider text-white mb-4">Trust &amp; Legal</h5>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/privacy" className="hover:text-amberwarm transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-amberwarm transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-amberwarm transition-colors">
                  Bank KYC Verification
                </Link>
              </li>
              <li>
                <div className="mt-4 p-3 rounded-xl bg-forest-soft border border-canopy/30 text-xs text-meadow/75">
                  <span className="font-semibold text-white block mb-1">Backend Connectivity</span>
                  <span className="text-canopy-light flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-canopy-light animate-pulse" />
                    Live Production API
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-canopy/20 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-meadow/60">
          <p>© {new Date().getFullYear()} AgriFlow / {t('brandName')}. {t('footerRights')}</p>
          <p className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-white transition-colors">{t('privacyPolicy')}</Link>
            <span>•</span>
            <Link href="/terms" className="hover:text-white transition-colors">{t('termsOfService')}</Link>
            <span>•</span>
            <Link href="/contact" className="hover:text-white transition-colors">{t('navPublicContact')}</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
