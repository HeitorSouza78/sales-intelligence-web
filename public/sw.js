const SHARED_AUDIO_CACHE = 'sales-intel-shared-audio-v1';
const SHARED_AUDIO_KEY = '/__shared-audio__/latest';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Intercepta EXCLUSIVAMENTE o POST do Web Share Target em /share-audio.
  // Não interfere em API, auth, WebSocket ou navegação normal.
  if (event.request.method === 'POST' && url.pathname === '/share-audio') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const audioFile = formData.get('audio');
          const sharedTitle = formData.get('title') || formData.get('text') || '';

          if (audioFile && typeof audioFile !== 'string') {
            const cache = await caches.open(SHARED_AUDIO_CACHE);
            const headers = new Headers({
              'Content-Type': audioFile.type || 'audio/ogg',
              'X-File-Name': encodeURIComponent(audioFile.name || 'audio-whatsapp.ogg'),
              'X-Shared-Title': encodeURIComponent(String(sharedTitle).slice(0, 180)),
            });
            await cache.put(SHARED_AUDIO_KEY, new Response(audioFile, { headers }));
          }
        } catch {
          // Mesmo em erro de leitura, redireciona para a tela de upload manual
        }
        return Response.redirect('/share-audio?shared=1', 303);
      })(),
    );
  }
});
