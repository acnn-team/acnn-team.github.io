import downloads from './downloads.json' with { type: 'json' };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = { 'Cache-Control': 'no-store' };
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method not allowed', {
        status: 405, headers: { ...headers, Allow: 'GET, HEAD' },
      });
    }
    if (url.pathname === '/health') {
      return new Response(request.method === 'HEAD' ? null : 'OK', { headers });
    }
    const filename = url.pathname.startsWith('/download/')
      ? url.pathname.slice('/download/'.length) : '';
    const release = Object.hasOwn(downloads, filename) ? downloads[filename] : null;
    if (!release) return new Response('Not found', { status: 404, headers });

    // Cloudflare supplies this header at its edge; do not trust X-Forwarded-For.
    const ip = request.headers.get('CF-Connecting-IP');
    if (request.method === 'GET' && ip) {
      try {
        await env.DOWNLOADS.prepare(
          'INSERT INTO download_requests (requested_at, ip, country, version, filename) VALUES (?, ?, ?, ?, ?)',
        ).bind(new Date().toISOString(), ip, request.cf?.country ?? null,
          release.version, filename).run();
      } catch {
        // Statistics must not prevent the archive from being downloaded.
        console.error('Download statistics write failed');
      }
    }
    return new Response(null, {
      status: 302, headers: { ...headers, Location: release.url },
    });
  },
};
