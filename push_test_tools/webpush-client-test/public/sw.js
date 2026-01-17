const CACHE_NAME = 'webpush-test-v1';

self.addEventListener('install', (event) => {
  console.log('[SW] 安裝中');
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(['/']);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[SW] 已啟動');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('push', (event) => {
  console.log('[SW] 收到推播訊息');

  let notificationData = {
    title: '測試推播',
    body: '這是一則測試訊息',
    icon: '/vite.svg',
  };

  if (event.data) {
    try {
      const data = event.data.json();
      notificationData = {
        title: data.title || '推播通知',
        body: data.body || data.message || '您收到一則新訊息',
        icon: data.icon || '/vite.svg',
        badge: '/vite.svg',
        data: data,
      };
      console.log('[SW] 推播資料:', notificationData);
    } catch (e) {
      notificationData.body = event.data.text();
      console.log('[SW] 推播文字:', notificationData.body);
    }
  }

  const options = {
    body: notificationData.body,
    icon: notificationData.icon,
    badge: notificationData.badge,
    vibrate: [200, 100, 200],
    data: notificationData.data,
    actions: [
      {
        action: 'open',
        title: '開啟',
      },
      {
        action: 'close',
        title: '關閉',
      },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(notificationData.title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  console.log('[SW] 通知被點擊:', event.action);

  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === '/' && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});
