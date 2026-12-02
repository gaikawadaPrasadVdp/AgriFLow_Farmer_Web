// AgriFlow Farmer Portal — Service Worker for background Web Push / FCM notifications
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Sri Siva Sai Seeds | AgriFlow',
    body: 'You have a new farm portal notification.',
    url: '/notifications',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.notification?.title || parsed.title || payload.title,
        body: parsed.notification?.body || parsed.body || parsed.message || payload.body,
        url: parsed.data?.url || payload.url,
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/images/logo.png',
      data: { url: payload.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/notifications';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
