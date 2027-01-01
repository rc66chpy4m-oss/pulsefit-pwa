// scripts/precache-plugin.mjs fills these two lines at build time.
const BUILD_ID = 'dev';
const PRECACHE = ['./index.html', './manifest.json', './icons/icon.svg'];

const PREFIX = 'pulsefit-pwa-';
const CACHE_NAME = PREFIX + BUILD_ID;
const NAVIGATION_TIMEOUT_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE.map((url) =>
            // Hashed files never change; everything else must bypass the HTTP cache
            cache
              .add(new Request(url, { cache: url.includes('/assets/') ? 'default' : 'reload' }))
              .catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        // Keep the previous version too: a page that is still open may need its files
        const previous = keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE_NAME);
        return Promise.all(previous.slice(0, -1).map((key) => caches.delete(key)));
      })
      .then(() => self.clients.claim())
  );
});

function store(request, response) {
  if (response && response.status === 200) {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
  }
  return response;
}

function appShell() {
  return caches.match('./index.html', { ignoreSearch: true });
}

// Network first, but a weak gym signal must not block the app
async function handleNavigation(request) {
  const network = fetch(request, { cache: 'no-store' }).then((response) =>
    store('./index.html', response)
  );
  const timeout = new Promise((resolve) => setTimeout(resolve, NAVIGATION_TIMEOUT_MS));
  try {
    const first = await Promise.race([network, timeout]);
    if (first) return first;
    return (await appShell()) || (await network);
  } catch {
    return (await appShell()) || Response.error();
  } finally {
    network.catch(() => undefined);
  }
}

async function handleAsset(request, immutable) {
  const cached = await caches.match(request);
  if (cached && immutable) return cached;
  const network = fetch(request).then((response) => store(request, response));
  if (cached) {
    network.catch(() => undefined);
    return cached;
  }
  return network;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Google sign-in and Drive requests go straight to the network
  if (url.origin !== self.location.origin) return;

  const accept = request.headers.get('accept') || '';
  if (request.mode === 'navigate' || accept.includes('text/html')) {
    event.respondWith(handleNavigation(request));
    return;
  }
  event.respondWith(handleAsset(request, url.pathname.includes('/assets/')));
});
