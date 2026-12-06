import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from './worker.mjs';
import downloads from './downloads.json' with { type: 'json' };

function database(t) {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'));
  t.after(() => db.close());
  return {
    db,
    env: { DOWNLOADS: { prepare: sql => ({
      bind: (...values) => ({ run: async () => db.prepare(sql).run(...values) }),
    }) } },
  };
}
function request(path, options = {}) {
  return new Request(`https://stats.example${path}`, options);
}

test('each allowed archive redirects and records its version and source IP', async t => {
  const { db, env } = database(t);
  for (const [filename, release] of Object.entries(downloads)) {
    const req = request(`/download/${filename}`, {
      headers: { 'CF-Connecting-IP': '2001:db8::1', 'X-Forwarded-For': '198.51.100.4' },
    });
    req.cf = { country: 'CN' };
    const response = await worker.fetch(req, env);
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('Location'), release.url);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const row = db.prepare('SELECT * FROM download_requests ORDER BY id DESC LIMIT 1').get();
    assert.equal(row.ip, '2001:db8::1');
    assert.equal(row.country, 'CN');
    assert.equal(row.version, release.version);
    assert.equal(row.filename, filename);
    assert.ok(Number.isFinite(Date.parse(row.requested_at)));
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM download_requests').get().n, Object.keys(downloads).length);
});

test('HEAD and health checks do not count as downloads', async t => {
  const { db, env } = database(t);
  const filename = Object.keys(downloads)[0];
  assert.equal((await worker.fetch(request(`/download/${filename}`, {
    method: 'HEAD', headers: { 'CF-Connecting-IP': '192.0.2.1' },
  }), env)).status, 302);
  assert.equal((await worker.fetch(request('/health'), env)).status, 200);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM download_requests').get().n, 0);
});

test('unknown paths and unsupported methods cannot write or redirect elsewhere', async t => {
  const { db, env } = database(t);
  for (const path of ['/download/no.tar.gz', '/download/__proto__', '/download/https%3A%2F%2Fevil.example', '/stats']) {
    assert.equal((await worker.fetch(request(path), env)).status, 404);
  }
  const response = await worker.fetch(request(`/download/${Object.keys(downloads)[0]}`, { method: 'POST' }), env);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('Allow'), 'GET, HEAD');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM download_requests').get().n, 0);
});

test('missing edge IP is not replaced with a spoofable forwarded header', async t => {
  const { db, env } = database(t);
  const response = await worker.fetch(request(`/download/${Object.keys(downloads)[0]}`, {
    headers: { 'X-Forwarded-For': '192.0.2.1' },
  }), env);
  assert.equal(response.status, 302);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM download_requests').get().n, 0);
});

test('database failure still permits downloading', async t => {
  t.mock.method(console, 'error', () => {});
  const response = await worker.fetch(request(`/download/${Object.keys(downloads)[0]}`, {
    headers: { 'CF-Connecting-IP': '192.0.2.1' },
  }), { DOWNLOADS: { prepare() { throw new Error('unavailable'); } } });
  assert.equal(response.status, 302);
  assert.equal(console.error.mock.calls[0].arguments[0], 'Download statistics write failed');
});
