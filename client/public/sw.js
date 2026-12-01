const CACHE_NAME = 'instashare-v2';
const SHARE_CACHE = 'instashare-share-temp';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Intercept Android / OS Web Share Target POST payloads
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith((async () => {
      try {
        const formData = await event.request.formData();
        const title = (formData.get('title') || '').toString().trim();
        const text = (formData.get('text') || '').toString().trim();
        const sharedUrl = (formData.get('url') || '').toString().trim();
        const rawFiles = formData.getAll('files');

        // Keep genuine File/Blob entries (including 0-byte documents)
        const files = rawFiles.filter(
          (f) => f && typeof f === 'object' && typeof f.arrayBuffer === 'function'
        );

        const cache = await caches.open(SHARE_CACHE);
        const existingKeys = await cache.keys();
        await Promise.all(existingKeys.map((k) => cache.delete(k)));

        const fileMeta = [];
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const cacheKey = `/__shared_file_${i}`;
          await cache.put(
            cacheKey,
            new Response(file, {
              headers: {
                'Content-Type': file.type || 'application/octet-stream'
              }
            })
          );
          fileMeta.push({
            key: cacheKey,
            name: file.name || `Shared_File_${i + 1}`,
            type: file.type || 'application/octet-stream'
          });
        }

        await cache.put(
          '/__shared_meta.json',
          new Response(
            JSON.stringify({
              title,
              text,
              url: sharedUrl,
              files: fileMeta,
              timestamp: Date.now()
            }),
            {
              headers: { 'Content-Type': 'application/json' }
            }
          )
        );

        return Response.redirect('/?shared=1', 303);
      } catch (err) {
        console.error('Share target handling error:', err);
        return Response.redirect('/?share_error=1', 303);
      }
    })());
    return;
  }

  // Let non-GET requests (API uploads, deletes) go straight to network
  if (event.request.method !== 'GET') {
    return;
  }

  // Let network requests pass through normally with cache fallback
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
