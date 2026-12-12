self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle standard Web Push payloads if connected to a push service
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Dolj Știri',
    body: 'Ai o știre nouă din Craiova și județul Dolj.',
    url: '/',
    icon: '/media/logo.svg',
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/media/logo.svg',
      badge: '/media/logo.svg',
      data: { url: payload.url || '/' },
      tag: payload.url || 'dolj-stiri-alert',
    })
  );
});

// Handle direct notification triggers dispatched from Firestore real-time updates
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'SHOW_DOLJ_NOTIFICATION') return;

  event.waitUntil(
    self.registration.showNotification(data.title || 'Dolj Știri', {
      body: data.body || '',
      icon: data.imageUrl || '/media/logo.svg',
      badge: '/media/logo.svg',
      data: { url: data.url || '/' },
      tag: data.tag || 'dolj-stiri-live',
    })
  );
});

// Focus or open the article URL when the reader clicks the push notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
