const CACHE = 'predify-shell-1.3.33-20261214003200000';
const FILES = ['./', './index.html', './style.css', './app.js', './startup.js', './update-attempt.js', './delivery-timing.js', './engine.js', './catalog-search.js', './catalog-import.js', './catalog-actions.js', './inject.js', './remote.js', './diagnostics.js', './send-diagnostics.js', './request-metrics.js', './playlist-cache.js', './keep-awake.js', './playlist-cover.js', './viewport.js', './zoom.js', './updates.js', './version.js', './spotify.js', './suggestions.js', './manifest.webmanifest', './icons/icon.svg', './icons/favicon-32x32.png', './icons/favicon-16x16.png', './icons/aleatoriedades-demian.webp', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];
const BUILD = CACHE.slice('predify-shell-'.length);
const VERSION = BUILD.split('-')[0];
const scoped = path => new URL(path, self.registration.scope);
const index = scoped('./index.html');
const root = scoped('./');
const assetPaths = new Map(FILES.filter(path => path !== './' && path !== './index.html').map(path => [scoped(path).pathname, path]));
const assetURL = path => {
  const url = scoped(path);
  if (/\.(?:js|css|png|svg|webp)$/.test(url.pathname)) url.searchParams.set('v',VERSION);
  return url;
};
const precache = [index,...[...assetPaths.values()].map(assetURL)];
self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache = await caches.open(CACHE);
  await cache.addAll(precache.map(url => new Request(url, {cache:'reload'})));
  const html = await cache.match(index);
  if (!html || !(await html.text()).includes('app.js?v='+VERSION)) {
    await caches.delete(CACHE);
    throw new Error('Incomplete release shell');
  }
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('predify-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
function ordinaryNavigation(url) {
  if (url.pathname !== root.pathname && url.pathname !== index.pathname) return false;
  for (const key of url.searchParams.keys()) if (!['v','t','app-update'].includes(key)) return false;
  return (!url.searchParams.has('v') || url.searchParams.get('v') === VERSION) &&
    (!url.searchParams.has('app-update') || url.searchParams.get('app-update') === BUILD);
}
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== 'GET') return;
  if (url.pathname === scoped('./version.json').pathname) return;
  if (event.request.mode === 'navigate') {
    event.respondWith((async()=>{
      const cache = await caches.open(CACHE);
      const cached = await cache.match(index);
      if (cached && ordinaryNavigation(url)) return cached;
      try { return await fetch(event.request,{cache:'no-cache'}); }
      catch(error) { if (cached) return cached; throw error; }
    })());
    return;
  }
  const path = assetPaths.get(url.pathname);
  if (!path) return;
  if (url.searchParams.has('v') && url.searchParams.get('v') !== VERSION) return;
  for(const key of url.searchParams.keys()) if(key !== 'v') return;
  event.respondWith((async()=>{
    const cache = await caches.open(CACHE);
    const canonical = assetURL(path);
    const cached = await cache.match(canonical);
    if (cached) return cached;
    const response = await fetch(event.request,{cache:'no-cache'});
    if (response.ok) await cache.put(canonical,response.clone());
    return response;
  })());
});
