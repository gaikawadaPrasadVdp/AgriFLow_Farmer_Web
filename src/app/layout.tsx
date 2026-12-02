import type { Metadata } from 'next';
import { Fraunces, Manrope, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AuthProvider, LocaleProvider, NotificationProvider, QueryProvider, ThemeProvider, ToastProvider } from '@/context';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-fraunces',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-manrope',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Sri Siva Sai Seeds | AgriFlow Farmer Portal',
  description:
    'Trusted seeds and direct mandi trading for farmers: Live Mandi Rates, Certified Seed Ordering, Crop Tracking, Warehouse Slot Booking & Direct Bank Payouts.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fraunces.variable} ${manrope.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-canvas text-botanical-ink antialiased flex flex-col font-sans transition-colors duration-200">
        <QueryProvider>
          <ThemeProvider>
            <LocaleProvider>
              <ToastProvider>
                <AuthProvider>
                  <NotificationProvider>
                    {children}
                  </NotificationProvider>
                </AuthProvider>
              </ToastProvider>
            </LocaleProvider>
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
