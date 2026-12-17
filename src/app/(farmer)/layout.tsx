'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth, useLocale } from '@/context';
import { FarmerSidebar, FarmerHeader } from '@/components/layout';
import { Breadcrumbs, BreadcrumbItem } from '@/components/ui';
import { LayoutDashboard, ShoppingBag, Trees, Coins, UserCheck } from 'lucide-react';

function buildBreadcrumbs(pathname: string | null, t: (key: string) => string): BreadcrumbItem[] {
  if (!pathname || pathname === '/dashboard') return [];
  const base: BreadcrumbItem[] = [{ label: t('navHome'), href: '/dashboard' }];
  if (pathname === '/crops') return [...base, { label: t('navCrops') }];
  if (pathname.startsWith('/crops/')) {
    return [...base, { label: t('navCrops'), href: '/crops' }, { label: 'Crop Details' }];
  }
  if (pathname === '/seed-store') return [...base, { label: t('navSeeds') }];
  if (pathname === '/warehouses') return [...base, { label: t('navWarehouses') }];
  if (pathname === '/grain-sales') return [...base, { label: t('navGrain') }];
  if (pathname === '/transactions') return [...base, { label: t('navTransactions') }];
  if (pathname === '/notifications') return [...base, { label: t('navNotifications') }];
  if (pathname === '/profile') return [...base, { label: t('navAccount') }];
  if (pathname === '/settings') return [...base, { label: t('navSettings') }];
  return base;
}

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
  const [drawerOffsetX, setDrawerOffsetX] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  const isFarmer = user?.role === 'farmer';

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.replace('/login');
      } else if (!isFarmer) {
        router.replace('/login?unauthorized=admin_role');
      }
    }
  }, [isLoading, isAuthenticated, isFarmer, router]);

  useEffect(() => {
    if (!mobileSidebarOpen) {
      setDrawerOffsetX(0);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSidebarOpen]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const deltaX = e.touches[0].clientX - touchStartXRef.current;
    // Follow finger 1:1 on leftward swipe-to-close
    if (deltaX < 0) {
      setDrawerOffsetX(deltaX);
    }
  };

  const handleTouchEnd = () => {
    if (drawerOffsetX < -72) {
      setMobileSidebarOpen(false);
    }
    setDrawerOffsetX(0);
    touchStartXRef.current = null;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-forest flex flex-col items-center justify-center p-6 text-white space-y-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/logo.png"
          alt="Sri Siva Sai Seeds"
          className="w-16 h-16 rounded-2xl object-cover bg-white p-1 border border-canopy/30"
        />
        <div className="text-center space-y-1.5">
          <h3 className="font-display text-xl font-bold">{t('brandName')}</h3>
          <p className="text-xs text-meadow/75">Verifying farmer credentials &amp; session…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !isFarmer) {
    return null;
  }

  const breadcrumbs = buildBreadcrumbs(pathname, t);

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

      {/* Mobile Drawer Overlay (supports tap, Escape, and left-swipe fling) */}
      {mobileSidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex overscroll-contain">
          <div
            className="fixed inset-0 bg-forest/60 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <div
            className="relative w-72 h-full z-10 animate-slideIn"
            style={{
              transform: drawerOffsetX < 0 ? `translateX(${drawerOffsetX}px)` : undefined,
              transition: drawerOffsetX === 0 ? 'transform 180ms ease-out' : 'none',
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <FarmerSidebar onCloseMobile={() => setMobileSidebarOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        <FarmerHeader onOpenMobile={() => setMobileSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}
          {children}
        </main>
      </div>

      {/* Mobile 5-Tab Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-botanical-line px-2 py-1.5 flex items-center justify-around shadow-[0_-2px_10px_rgba(21,48,42,0.06)] snap-x snap-mandatory overflow-x-auto no-scrollbar"
      >
        {mobileTabs.map((tab) => {
          const active = pathname === tab.href || pathname?.startsWith(`${tab.href}/`);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`snap-start flex flex-col items-center justify-center px-2.5 py-1.5 min-h-[44px] rounded-xl text-[10px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy ${
                active ? 'text-forest bg-meadow' : 'text-botanical-muted hover:text-forest'
              }`}
            >
              <Icon className={`w-5 h-5 mb-0.5 ${active ? 'text-canopy-deep' : ''}`} aria-hidden="true" />
              <span className="truncate max-w-[68px]">{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
