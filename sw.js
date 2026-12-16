// The Pages workflow replaces this value with the deployment commit SHA.
const RELEASE = 'local-development';
const scope = new URL(self.registration.scope);
const cachePrefix = 'lid-trainer:' + scope.pathname + ':';
const cacheName = cachePrefix + RELEASE;
const shell = new URL('index.html', scope).href;
const appFiles = new Set([
  shell,
  ...[
    'assets/css/app.css',
    'assets/js/app.js',
    'assets/js/storage.js',
    'assets/js/catalog-data.js',
    'assets/js/pwa.js',
    'assets/js/rapid-quiz.js',
    'data/topics.js',
    'data/history-dates.js',
    'data/quiz-data.json',
    'manifest.webmanifest',
    'assets/images/icon-192.png',
    'assets/images/icon-512.png',
    'assets/images/icon-maskable-512.png',
  ].map((path) => new URL(path, scope).href),
]);

self.addEventListener('install', (event) => {
  // Wait for open tabs to close so a quiz keeps using a single release.
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          [...appFiles].map(
            (url) => new Request(url, { cache: 'reload', redirect: 'error' }),
          ),
        ),
      ),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (name) => name.startsWith(cachePrefix) && name !== cacheName,
            )
            .map((name) => caches.delete(name)),
        ),
      ),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const isAppNavigation =
    event.request.mode === 'navigate' &&
    url.origin === scope.origin &&
    (url.pathname === scope.pathname ||
      url.pathname === new URL(shell).pathname);
  const cacheKey = isAppNavigation ? shell : url.href;
  if (!appFiles.has(cacheKey)) return;

  event.respondWith(
    caches
      .open(cacheName)
      .then(
        async (cache) => (await cache.match(cacheKey)) || fetch(event.request),
      ),
  );
});
