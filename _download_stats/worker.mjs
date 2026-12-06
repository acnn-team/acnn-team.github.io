import downloads from './downloads.json' with { type: 'json' };

function coordinate(value, limit) {
  if (value == null || (typeof value === 'string' && !value.trim())) return null;
  if (!['string', 'number'].includes(typeof value)) return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
}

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
        // Edge-provided IP geolocation, not GPS or the Cloudflare data-center location.
        const location = request.cf ?? {};
        await env.DOWNLOADS.prepare(
          `INSERT INTO download_requests
            (requested_at, ip, country, version, filename, region, region_code, city, latitude, longitude)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(new Date().toISOString(), ip, location.country ?? null,
          release.version, filename, location.region ?? null, location.regionCode ?? null,
          location.city ?? null, coordinate(location.latitude, 90),
          coordinate(location.longitude, 180)).run();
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
