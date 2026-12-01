/**
 * Team A - "Orders API"
 *
 * This repository belongs to the dev team. Notice what is NOT in it:
 *   - no route / hostname (the platform maps us to /api1)
 *   - no KV namespace id (the platform binds TEAM_KV for us)
 *   - no limits, no egress rules, no tags, no Wrangler configuration
 *   - no Cloudflare token: the platform's pipeline does the upload
 * The team only ships code.
 */
const TEAM = "team-a";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // What this Worker sees. Everything except team/service comes from the
    // dispatcher (ctx.props) or from the platform's upload (env).
    const info = {
      team: TEAM,
      service: "orders-api",
      // The dispatcher strips the route prefix: /api1/whoami arrives as /whoami.
      path_seen_by_team_code: url.pathname,
      public_path: ctx.props?.publicPath,
      route_prefix_assigned_by_platform: ctx.props?.routePrefix,
      bindings_granted_by_platform: Object.keys(env),
    };

    switch (url.pathname) {
      case "/":
      case "/whoami":
        return json({ ...info, message: "Hello from Team A's orders API" });
      case "/kv":
        return writeOwnKv(env, info);
      case "/kv/other-team":
        return readOtherTeamKv(env, info);
      case "/egress":
        return egress(url.searchParams.get("url"), info);
      default:
        return json({ ...info, error: "not_found" }, 404);
    }
  },
};

async function writeOwnKv(env, info) {
  const visits = Number((await env.TEAM_KV.get("visits")) ?? 0) + 1;
  await env.TEAM_KV.put("visits", String(visits));
  return json({ ...info, binding: "TEAM_KV", visits, note: "Written to the KV namespace the platform bound to this team." });
}

async function readOtherTeamKv(env, info) {
  try {
    const visits = await env.OTHER_TEAM_KV.get("visits");
    return json({ ...info, unexpected: "read another team's KV", visits }, 500);
  } catch (err) {
    return json(
      {
        ...info,
        error: "binding_not_granted",
        attempted_binding: "OTHER_TEAM_KV",
        detail: err.message,
        note: "Team A code tried to read Team B's KV. This Worker was never given that binding.",
      },
      403
    );
  }
}

async function egress(target, info) {
  if (!target) return json({ ...info, error: "missing ?url=" }, 400);
  const res = await fetch(target, { headers: { "User-Agent": "team-a-orders-api" } });
  const body = await res.text();
  return json(
    {
      ...info,
      target,
      upstream_status: res.status,
      outbound_header: res.headers.get("X-Platform-Outbound"),
      body_preview: body.slice(0, 300),
    },
    res.ok ? 200 : res.status
  );
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
