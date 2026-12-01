# Team A - Orders API

The dev team's repository in the Workers for Platforms POC. It holds one Worker and one small pipeline. Everything about Cloudflare lives in the platform repository, [workers-platform-poc](https://github.com/aymeric-dispa/workers-platform-poc).

| File | What it is |
|---|---|
| `src/index.js` | The Worker. No route, no binding ids, no limits, no tags. |
| `.github/workflows/deploy.yml` | After a merge to `main`, asks the platform's pipeline to deploy that commit. |

## What this repository can and cannot do

- It can ask the platform to deploy **team-a** at one of **this repository's** commits. The platform decides which repository is team-a's, in its policy file.
- It holds no Cloudflare token. The only secret here, `PLATFORM_DEPLOY_TOKEN`, is a GitHub token that can start workflows in the platform repository.
- It cannot change its route, bindings, limits, egress rules or tags. Those are in the platform's `tenants.json`.

## Shipping a change

Merge to `main`. The `Request deploy` run here finishes in seconds; the upload itself happens in the platform repository's `Deploy tenant` run.
