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
    // Context echoed back in every response so the dashboard can show what this
    // Worker actually sees. Everything except `team`/`service` comes from the
    // platform-dispatcher, which called us:
    const info = {
      team: TEAM,
      service: "orders-api",
      // The dispatcher strips the route prefix, so for a public request to
      // /api1/whoami this Worker sees /whoami. Team code is route-agnostic.
      path_seen_by_team_code: url.pathname,
      // ctx.props is set by the dispatcher on every call (env.DISPATCHER.get(name,
      // { props })). It is the platform's channel to the tenant: read-only here.
      public_path: ctx.props?.publicPath,
      route_prefix_assigned_by_platform: ctx.props?.routePrefix,
      // `env` only contains the bindings the platform attached at upload time
      // (the platform's tenants.json and deploy step). Nothing else exists here.
      bindings_granted_by_platform: Object.keys(env),
    };

    switch (true) {
      case url.pathname === "/" || url.pathname === "/whoami":
        return json({ ...info, message: "Hello from Team A's orders API" });

      case url.pathname === "/version":
        return json({ ...info, version: "2026-11-12", shipped_from: "team A's own repository, by a merge" });

      case url.pathname === "/kv":
        return writeOwnKv(env, info);

      case url.pathname === "/kv/other-team":
        return readOtherTeamKv(env, info);

      case url.pathname === "/egress":
        return egress(url.searchParams.get("url"), info);

      case url.pathname === "/subrequests":
        return subrequests(Number(url.searchParams.get("n") ?? 5), info);

      case url.pathname === "/burn":
        return burn(Number(url.searchParams.get("n") ?? 1e6), info);

      default:
        return json({ ...info, error: "not_found" }, 404);
    }
  },
};

async function writeOwnKv(env, info) {
  const visits = Number((await env.TEAM_KV.get("visits")) ?? 0) + 1;
  await env.TEAM_KV.put("visits", String(visits));
  return json({
    ...info,
    binding: "TEAM_KV",
    visits,
    note: "Written to the KV namespace the platform bound to this team.",
  });
}

function readOtherTeamKv(env, info) {
  if (!env.OTHER_TEAM_KV) {
    return json(
      {
        ...info,
        error: "binding_not_granted",
        attempted_binding: "OTHER_TEAM_KV",
        note: "Team A code asked for Team B's KV. The binding simply does not exist in this sandbox - there is nothing to hack around.",
      },
      403
    );
  }
  return json({ ...info, unexpected: "binding exists?!" }, 500);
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

async function subrequests(n, info) {
  const statuses = [];
  for (let i = 0; i < n; i++) {
    const res = await fetch(`https://www.cloudflare.com/cdn-cgi/trace?i=${i}`);
    statuses.push(res.status);
  }
  return json({ ...info, subrequests_made: n, statuses, note: "All subrequests completed within the platform budget." });
}

// Date.now() is frozen during synchronous execution in Workers, so burn a
// fixed number of iterations instead of a wall-clock duration.
function burn(iterations, info) {
  let x = 0;
  for (let i = 0; i < iterations; i++) x = (x + Math.sqrt(x + i)) % 1e9;
  return json({ ...info, iterations, note: "Finished within the CPU budget the platform gave us." });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
