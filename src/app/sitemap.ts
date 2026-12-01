import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://www.srisivasaiseeds.com';
  const now = new Date();

  const publicRoutes = [
    '',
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
  ];

  return publicRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === '/market-rates' ? 'hourly' : route === '/seeds' ? 'daily' : 'weekly',
    priority: route === '' ? 1.0 : route === '/market-rates' || route === '/seeds' ? 0.9 : 0.7,
  }));
}
