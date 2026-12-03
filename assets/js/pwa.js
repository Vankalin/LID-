export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  const worker = new URL('../../sw.js', import.meta.url);
  navigator.serviceWorker
    .register(worker, { updateViaCache: 'none' })
    .catch((error) => console.warn('Offline setup failed', error));
}
