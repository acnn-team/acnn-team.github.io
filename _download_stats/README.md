# Download request statistics

The public Worker records download requests in a private Cloudflare D1 database,
then returns a non-cacheable redirect to the original GitHub Pages archive.
No archive is copied to Cloudflare. The Worker exposes no statistics or IP-list API.

Each GET records UTC time, source IP, country (two-letter code), region,
region code, city, latitude, longitude (when available), version and filename.
Location comes directly from Cloudflare's incoming `request.cf` metadata; it does
not call an external geocoding service or request browser/GPS location. Missing
values stay NULL. Coordinates describe approximate IP location, not a person's
physical address, and VPNs/proxies can locate the network exit instead.
HEAD requests and health checks are not recorded. Requests without an edge-provided
IP are redirected without recording. Database errors do not block downloads.
These are request counts, not completed downloads or unique people. Direct archive
URLs bypass this entry point. IP addresses and exports must never be committed.

## Website and Cloudflare publication policy

Publish only when the user explicitly requests it. Local testing or a Git commit
is not authorization to publish.

When publication is requested, update the GitHub Pages website and the existing
Cloudflare download Worker together as one release task. Regenerate
`downloads.json` from `_data/releases.yml`, preserving previously published
versions, and deploy the Worker as well as the website; a website push alone
does not update the Worker's bundled download list.

For a version-only release, extend the download list so users can download the
new version. Keep the existing Worker counting/tracking behavior, D1 database
binding and schema unchanged. All historical rows and counts must remain as they
are; do not restart statistics from zero or recalculate previous results.

Subsequent real downloads append records through the existing tracking logic,
with the downloaded version recorded as usual. Do not create download records
manually as part of deployment. Do not initialize, migrate, clear, truncate,
recreate, reset or replace the production database for a version-only release.

Verify Worker health, version redirects and the published website. Use read-only
database checks to confirm that historical records remain intact.

## Local checks

Requires Node.js 22.12 or newer.

```sh
cd _download_stats
npm ci
npm run sync
npm test
npx wrangler deploy --dry-run --outdir .wrangler/dry-run
```

For a fresh local database, run `npx wrangler d1 execute acnn-download-stats --local --file=schema.sql`,
then `npm run dev`. For a local database created before the location fields,
apply `migrations/0002_add_location.sql` once with `--local --file=...` instead.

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

For the existing production database, apply the location migration below only
if its columns are not already present. Skip it when it has already been
applied; do not re-run it on every release or re-run the CREATE TABLE schema:

```sh
npx wrangler d1 execute acnn-download-stats --remote --file=migrations/0002_add_location.sql
```

This adds nullable columns without changing old records. Old requests do not
have historical city/coordinate data; do not infer their past locations from
today's geolocation of the same IP.

Production data must be preserved: do not clear, truncate, recreate, or reset
the production database during tests or releases. Run synthetic tests locally.
Validate production using read-only queries or identifiable requests that remain
in the download history; do not automatically delete records afterward.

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
institutional NATs, VPNs and proxies affect IP-based statistics. IPs may also
change over time, so distinct IP counts are not distinct user counts.

For a country map, aggregate `SELECT country, COUNT(*) AS requests FROM download_requests GROUP BY country`.
For city points, use:

```sql
SELECT country, region, region_code, city, latitude, longitude, COUNT(*) AS requests
FROM download_requests
WHERE latitude IS NOT NULL AND longitude IS NOT NULL
GROUP BY country, region, region_code, city, latitude, longitude;
```

The [Cloudflare Request documentation](https://developers.cloudflare.com/workers/runtime-apis/request/)
describes these optional IP location fields.
