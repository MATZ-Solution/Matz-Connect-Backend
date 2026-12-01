/* global self */
// Makes MATZ Daily Log installable as an app (DEC-033). It deliberately stores nothing: every page
// and every reply comes from the network, so no one's data is kept on the device and a new release
// shows at once. The empty fetch handler is what some browsers require before offering to install.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
