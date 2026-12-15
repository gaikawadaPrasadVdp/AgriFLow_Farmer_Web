import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider, LocaleProvider, NotificationProvider, QueryProvider, ToastProvider } from '@/context';

export const metadata: Metadata = {
  title: 'Sri Siva Sai Seeds | AgriFlow Farmer Portal',
  description:
    'Trusted seeds and direct mandi trading for farmers: Live Mandi Rates, Certified Seed Ordering, Crop Tracking, Warehouse Slot Booking & Direct Bank Payouts.',
  icons: {
    icon: '/images/logo.png',
    shortcut: '/images/logo.png',
    apple: '/images/logo.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700;800&family=JetBrains+Mono:wght@500;600;700&family=Manrope:wght@500;600;700;800&display=swap"
        />
      </head>
      <body className="min-h-screen bg-canvas text-botanical-ink antialiased flex flex-col font-sans">
        <QueryProvider>
          <LocaleProvider>
            <ToastProvider>
              <AuthProvider>
                <NotificationProvider>
                  {children}
                </NotificationProvider>
              </AuthProvider>
            </ToastProvider>
          </LocaleProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
