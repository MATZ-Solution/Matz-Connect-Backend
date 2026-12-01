/* global self */
// Makes MATZ Daily Log installable as an app (DEC-033), and shows the Admin's phone alerts
// (DEC-081). It deliberately stores nothing: every page and every reply comes from the network, so
// no one's data is kept on the device and a new release shows at once. The empty fetch handler is
// what some browsers require before offering to install.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

// What is shown if a message arrives that cannot be read: a browser must show something for every
// message it receives.
const PLAIN_ALERT = {
  title: 'MATZ Daily Log',
  body: 'You have new logs to review.',
  url: '/',
  tag: 'unseen-logs',
};

/** Only a page of this app, never another address a message might name. */
function pageOfTheApp(url) {
  return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : '/';
}

function windowsOfTheApp() {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
}

// A message from the server about logs the Admin has not seen. While the app is on screen the bell
// and pop-ups already say so, so nothing more is shown; otherwise it appears as a notification.
self.addEventListener('push', (event) => {
  let alert = PLAIN_ALERT;
  try {
    alert = { ...PLAIN_ALERT, ...event.data.json() };
  } catch {
    // Unreadable: show the plain one.
  }
  event.waitUntil(
    windowsOfTheApp().then((windows) => {
      if (windows.some((window) => window.visibilityState === 'visible')) return undefined;
      return self.registration.showNotification(alert.title, {
        body: alert.body,
        icon: '/icon-512.png',
        // A newer alert replaces the older one, and still makes the phone notice.
        tag: alert.tag,
        renotify: true,
        data: { url: pageOfTheApp(alert.url) },
      });
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = pageOfTheApp(event.notification.data?.url);
  event.waitUntil(
    windowsOfTheApp().then((windows) => {
      const open = windows[0];
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
