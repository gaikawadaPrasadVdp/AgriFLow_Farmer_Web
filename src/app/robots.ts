import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/market-rates',
          '/seeds',
          '/about',
          '/services',
          '/contact',
          '/help',
          '/privacy',
          '/terms',
          '/login',
          '/register',
          '/forgot-password',
        ],
        disallow: [
          '/dashboard',
          '/crops',
          '/crops/*',
          '/seed-store',
          '/warehouses',
          '/grain-sales',
          '/transactions',
          '/notifications',
          '/profile',
          '/settings',
          '/api/*',
        ],
      },
    ],
    sitemap: 'https://www.srisivasaiseeds.com/sitemap.xml',
  };
}
