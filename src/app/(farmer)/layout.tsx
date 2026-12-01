'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth, useLocale } from '@/context';
import { FarmerSidebar, FarmerHeader } from '@/components/layout';
import { Sprout, LayoutDashboard, ShoppingBag, Trees, Coins, UserCheck } from 'lucide-react';

export default function FarmerPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, user } = useAuth();
  const { t } = useLocale();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const isFarmer = !user?.role || user.role === 'farmer';

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || !isFarmer)) {
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, isFarmer, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-forest flex flex-col items-center justify-center p-6 text-white space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-canopy/25 border border-canopy-light/40 flex items-center justify-center text-canopy-light animate-pulse">
          <Sprout className="w-8 h-8" />
        </div>
        <div className="text-center space-y-1.5">
          <h3 className="font-display text-xl font-bold">{t('brandName')}</h3>
          <p className="text-xs text-meadow/75">Verifying farmer credentials &amp; session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !isFarmer) {
    return null;
  }

  const mobileTabs = [
    { href: '/dashboard', label: t('navHome'), icon: LayoutDashboard },
    { href: '/seed-store', label: t('navSeeds'), icon: ShoppingBag },
    { href: '/crops', label: t('navCrops'), icon: Trees },
    { href: '/grain-sales', label: t('navGrain'), icon: Coins },
    { href: '/profile', label: t('navAccount'), icon: UserCheck },
  ];

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Desktop Persistent Sidebar */}
      <div className="hidden lg:block h-screen sticky top-0 shrink-0">
        <FarmerSidebar />
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileSidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-forest/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative w-72 h-full z-10 animate-slideIn">
            <FarmerSidebar onCloseMobile={() => setMobileSidebarOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        <FarmerHeader onOpenMobile={() => setMobileSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile 5-Tab Bottom Navigation (matches Flutter MainLayoutScreen) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-botanical-line px-2 py-1.5 flex items-center justify-around shadow-[0_-2px_10px_rgba(21,48,42,0.06)]"
      >
        {mobileTabs.map((tab) => {
          const active = pathname === tab.href || pathname?.startsWith(`${tab.href}/`);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center px-2.5 py-1 rounded-xl text-[10px] font-bold transition-colors ${
                active ? 'text-forest bg-meadow' : 'text-botanical-muted hover:text-forest'
              }`}
            >
              <Icon className={`w-5 h-5 mb-0.5 ${active ? 'text-canopy-deep' : ''}`} />
              <span className="truncate max-w-[68px]">{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
