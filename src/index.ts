interface Env {
  UMAMI_HOST: string;
  BASE_PATH?: string;
}

const ALLOW = (p: string) =>
  p === "/script.js" || p === "/api/send";

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const prefix = env.BASE_PATH ?? "";

    let pathname = url.pathname;
    if (prefix && pathname.startsWith(prefix)) {
      pathname = pathname.slice(prefix.length) || "/";
    }

    if (!ALLOW(pathname)) {
      return new Response("Not found", { status: 404 });
    }

    const upstream = `https://${env.UMAMI_HOST}${pathname}${url.search}`;
    const headers = new Headers(req.headers);
    headers.set("host", env.UMAMI_HOST);
    headers.set("x-forwarded-for", req.headers.get("cf-connecting-ip") ?? "");

    const resp = await fetch(upstream, {
      method: req.method,
      headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : req.body,
      redirect: "manual",
      cf: pathname === "/script.js"
        ? { cacheTtl: 3600, cacheEverything: true }
        : undefined,
    });

    if (pathname === "/script.js") {
      const r = new Response(resp.body, resp);
      r.headers.set("cache-control", "public, max-age=3600");
      return r;
    }
    return resp;
  },
};
