# umami-cloudflare-proxy

A Cloudflare Worker that proxies [Umami](https://umami.is) analytics. Run one Worker, serve unlimited sites from their own subdomains, cache the tracker at the edge, bypass ad-blockers.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/doedja/umami-cloudflare-proxy)

## Why

- **Anti-adblock.** Tracker loads from `stats.yoursite.com`, same-zone with your site. uBlock and Brave Shields match analytics domains by name; your own subdomain is invisible to those lists.
- **Edge cache.** `/script.js` is cached at every Cloudflare colo for 1 hour. First user in each region pays the trip to your origin; everyone after that gets it in a few ms.
- **One Worker, many sites.** Add a new tracked site by binding another Custom Domain in the Cloudflare dashboard. No code edit, no redeploy.

## How it works

```
   stats.site1.com  ─┐
   stats.site2.com  ─┤
   stats.site3.com  ─┼──>  CF Worker  ──>  umami.yourdomain.com
   stats.site4.com  ─┤    (this repo)        (your Umami origin)
   stats.siteN.com  ─┘
```

Every `stats.*` subdomain hits the same Worker. The Worker forwards `/script.js` and `/api/send` to your single Umami instance. All other paths return 404, so the admin UI stays scoped to your main host.

## Quick start

1. Click **Deploy to Cloudflare** above. CF forks this repo into your GitHub and creates the Worker.
2. Edit `wrangler.toml`, set `UMAMI_HOST` to your Umami hostname (e.g. `umami.yourdomain.com`).
3. Redeploy:
   ```bash
   bun install
   bun x wrangler deploy
   ```
4. In the Cloudflare dashboard: your Worker → **Settings → Domains & Routes → Add Custom Domain** → e.g. `stats.site1.com`. CF auto-creates DNS and the cert.
5. In your Umami dashboard, add the website and copy the `data-website-id`.
6. Embed on the site:
   ```html
   <script defer src="https://stats.site1.com/script.js"
           data-website-id="xxxx-xxxx-xxxx"></script>
   ```

Pageviews now land in Umami.

## Adding more sites

For each new site:

1. **Add Custom Domain** on the same Worker (e.g. `stats.site2.com`).
2. **Add the website** in Umami, copy the new `data-website-id`.
3. **Embed the script tag** on the site.

No redeploy. The Worker is host-agnostic; it serves every Custom Domain identically.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `UMAMI_HOST` | `your-umami.example.com` | Hostname of your Umami origin. No protocol, no path. |

Edit in `wrangler.toml` and redeploy, or set via the Cloudflare dashboard (Settings → Variables).

## Security

The Worker only forwards two paths: `/script.js` and `/api/send`. Anything else returns 404. This means tracker subdomains cannot be used to reach Umami's admin UI, dashboard, or any other endpoint. Admin access stays only on your main `UMAMI_HOST`.

If you've customized Umami's `TRACKER_SCRIPT_NAME` or `COLLECT_API_ENDPOINT` env vars, update the `ALLOW` function in `src/index.ts` to match.

## FAQ

**Does this make Umami faster?**
For `/script.js`, yes, especially for users far from your origin (edge cache is global). For `/api/send` it's marginal: CF's backbone is fast but adds a hop. Net effect: clear win for global audiences, neutral for users close to the origin.

**What happens when I upgrade Umami and the tracker script changes?**
Cached for up to 1 hour per region. Either wait, or purge from the CF dashboard (Caching → Purge Everything). Most Umami upgrades don't touch the tracker so this is rare.

**Cost?**
Free tier: 100,000 Worker requests/day. A typical pageview is 2 requests (script + collect), so the free tier covers ~1.5M pageviews/month. Beyond that, the Workers Paid plan is $5/month for 10M requests.

**Is the tracker really the same for every site?**
Yes. Umami's `script.js` is identical for every website; the `data-website-id` is passed via the script tag attribute, not baked into the script. One cached copy serves all your sites correctly.

**Why disable `workers_dev`?**
Privacy by default. With `workers_dev = false`, your Worker is reachable only via the Custom Domains you bind. The `*.workers.dev` URL would otherwise expose the same endpoints publicly.

## License

MIT. See [LICENSE](LICENSE).
