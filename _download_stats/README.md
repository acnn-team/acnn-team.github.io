# Download request statistics

The public Worker records download requests in a private Cloudflare D1 database,
then returns a non-cacheable redirect to the original GitHub Pages archive.
No archive is copied to Cloudflare. The Worker exposes no statistics or IP-list API.

Each GET records UTC time, source IP, country (if available), version and filename.
HEAD requests and health checks are not recorded. Requests without an edge-provided
IP are redirected without recording. Database errors do not block downloads.
These are request counts, not completed downloads or unique people. Direct archive
URLs bypass this entry point. IP addresses and exports must never be committed.

## Local checks

Requires Node.js 22.12 or newer.

```sh
cd _download_stats
npm ci
npm run sync
npm test
npx wrangler deploy --dry-run --outdir .wrangler/dry-run
```

`downloads.json` is generated from `../_data/releases.yml`. Regenerate it when
adding releases. This directory starts with `_` so Jekyll does not publish it.

## Deploy to your Cloudflare account

```sh
npx wrangler login --device --scopes account:read user:read workers_scripts:write d1:write
npx wrangler d1 create acnn-download-stats
```

Put the returned database ID in `wrangler.jsonc`, then:

```sh
npx wrangler d1 execute acnn-download-stats --remote --file=schema.sql
npm run deploy
```

Test `/health`, a HEAD request to a known `/download/FILENAME`, and one GET.
Verify that only the GET added a row. Set `_data/download_tracking.yml:base_url`
to the verified HTTPS Worker origin (without a trailing slash), then build and
publish the website. An empty `base_url` uses the original download URLs.

The deployed entry point is
`https://acnn-download-stats.acnn-download-stats.workers.dev`.
The private database is `acnn-download-stats` in the owner's Cloudflare account.

Use the free Workers/D1 plans; paid plans and a custom domain are unnecessary.
Wrangler credentials stay in its user configuration, outside this repository.

## View statistics privately

Use the D1 SQL console in Cloudflare, or:

```sh
npx wrangler d1 execute acnn-download-stats --remote --command="SELECT version, COUNT(*) AS requests, COUNT(DISTINCT ip) AS source_ips FROM download_requests GROUP BY version;"
npx wrangler d1 execute acnn-download-stats --remote --command="SELECT * FROM download_requests ORDER BY id DESC LIMIT 50;"
```

The timestamps are UTC. Cloudflare's country value describes the source IP;
institutional NATs, VPNs and proxies affect IP-based statistics.
