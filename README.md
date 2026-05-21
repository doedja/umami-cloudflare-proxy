# umami-cloudflare-proxy

A Cloudflare Worker that proxies [Umami](https://umami.is) analytics. Run one Worker, serve unlimited sites, cache the tracker at the edge, bypass ad-blockers.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/doedja/umami-cloudflare-proxy)

## Why

- **Anti-adblock.** Serve the tracker same-origin from your own site, or from a neutral subdomain. uBlock and Brave Shields match analytics domains by name; your own paths are invisible.
- **Edge cache.** `/script.js` is cached at every Cloudflare colo for 1 hour. Global users get it in a few ms.
- **One Worker, many sites.** Add a new tracked site by binding a Route or Custom Domain in the dashboard. No code edit, no redeploy.

## Two modes

| Mode | URL example | Anti-adblock | Setup |
|---|---|---|---|
| **Path** (recommended) | `yoursite.com/_a/script.js` | Strongest. Same-origin, indistinguishable from your own static assets. | Worker Route per site |
| **Subdomain** | `stats.yoursite.com/script.js` | Good. Neutral subdomains avoid the obvious analytics vocabulary. | Custom Domain per site |

Both modes can coexist on one Worker.

## How it works

```
Path mode:
   site1.com/_a/*  ─┐
   site2.com/_a/*  ─┼──>  CF Worker  ──>  umami.yourdomain.com
   site3.com/_a/*  ─┘   (this repo)        (your Umami origin)

Subdomain mode:
   stats.site1.com ─┐
   stats.site2.com ─┼──>  CF Worker  ──>  umami.yourdomain.com
   stats.site3.com ─┘
```

The Worker is host-agnostic. Every Custom Domain and Route binding hits the same code. `BASE_PATH` strips a leading prefix when present, so path-mode and subdomain-mode bindings work side by side.

## Quick start

1. Click **Deploy to Cloudflare** above. CF forks the repo and creates the Worker.
2. Edit `wrangler.toml`:
   - Set `UMAMI_HOST` to your Umami hostname (e.g. `umami.yourdomain.com`).
   - Set `BASE_PATH` to your path prefix (e.g. `"/_a"`) for path mode, or leave empty `""` for subdomain-only.
3. Redeploy:
   ```bash
   bun install
   bun x wrangler deploy
   ```
4. Bind the Worker to each site (steps below).
5. In your Umami dashboard, add each website and copy the `data-website-id`.

### Path mode setup (per site)

1. **CF dashboard → your Worker → Settings → Domains & Routes → Add Route**, set pattern to `site1.com/_a/*` (replace `/_a` with your `BASE_PATH`).
2. **Embed** on the site:
   ```html
   <script defer
           src="https://site1.com/_a/script.js"
           data-website-id="xxxx-xxxx-xxxx"
           data-host-url="https://site1.com/_a"></script>
   ```

The `data-host-url` is required in path mode so the tracker POSTs events to the right path.

### Subdomain mode setup (per site)

1. **CF dashboard → your Worker → Settings → Domains & Routes → Add Custom Domain**, e.g. `stats.site1.com`. CF auto-creates DNS and the cert.
2. **Embed** on the site:
   ```html
   <script defer
           src="https://stats.site1.com/script.js"
           data-website-id="xxxx-xxxx-xxxx"></script>
   ```

No `data-host-url` needed; the tracker derives the collect URL from its own `src` (same-origin).

## Adding more sites

Repeat the per-site step (Add Route or Add Custom Domain) for each additional site. No redeploy needed.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `UMAMI_HOST` | `your-umami.example.com` | Hostname of your Umami origin. No protocol, no path. |
| `BASE_PATH` | `""` | Path prefix to strip before forwarding to Umami. Set to e.g. `"/_a"` for path mode. Empty for subdomain-only. |

Edit in `wrangler.toml` and redeploy, or set via the Cloudflare dashboard.

## Security

The Worker only forwards `/script.js` and `/api/send` (after stripping `BASE_PATH`). Anything else returns 404. So tracker bindings can NOT be used to reach Umami's admin UI or other endpoints. Admin access stays only on your main `UMAMI_HOST`.

If you've customized Umami's `TRACKER_SCRIPT_NAME` or `COLLECT_API_ENDPOINT` env vars, update the `ALLOW` function in `src/index.ts` to match.

## FAQ

**Which mode should I pick?**
- **Path** if you want maximum anti-block. The script loads from your own domain at a path that looks like a static asset. Network-level blockers see same-origin requests; nothing for them to match.
- **Subdomain** if you want maximum setup simplicity. One Custom Domain per site, identical script tag everywhere, no `data-host-url`.

**Can I mix both modes on one Worker?**
Yes. With `BASE_PATH` set, path-mode Routes strip the prefix and subdomain-mode Custom Domains pass through unchanged (since `/script.js` does not start with `/_a`). Both work side by side.

**Does this make Umami faster?**
For `/script.js`, yes, especially for users far from your origin (edge cache is global). For `/api/send` it's marginal: CF's backbone is fast but adds a hop. Net effect: clear win for global audiences, neutral for users near the origin.

**What happens when I upgrade Umami and the tracker script changes?**
Cached for up to 1 hour per region. Either wait, or purge from the CF dashboard (Caching → Purge Everything). Most Umami upgrades don't touch the tracker so this is rare.

**Cost?**
Free tier: 100,000 Worker requests/day. A typical pageview is 2 requests (script + collect), so the free tier covers ~1.5M pageviews/month. Beyond that, the Workers Paid plan is $5/month for 10M requests.

**Is the tracker really the same for every site?**
Yes. Umami's `script.js` is identical for every website; the `data-website-id` is passed via the script tag attribute, not baked into the script. One cached copy serves all your sites correctly.

**Why disable `workers_dev`?**
Privacy by default. With `workers_dev = false`, your Worker is reachable only via the bindings you create. The `*.workers.dev` URL would otherwise expose the same endpoints publicly.

## License

MIT. See [LICENSE](LICENSE).
