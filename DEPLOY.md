# Deploying to Render

`render.yaml` describes two services: `prime-gym-api` (Express) and `prime-gym-client` (static React build).
`.github/workflows/ci-cd.yml` builds both on every pull request and push to `main`, and deploys `main` when both builds pass.

## One-time setup

1. Have a hosted MongoDB ready (e.g. Atlas) and allow connections from Render.
2. Commit and push these files.
3. In Render: **New > Blueprint**, pick this repository, and fill in the prompted values.

   | Variable | Service | Value |
   | --- | --- | --- |
   | `VITE_API_URL` | client | `https://<api-name>.onrender.com` |
   | `CLIENT_URL` | api | `https://<client-name>.onrender.com` |
   | `MONGO_URI` | api | MongoDB connection string |
   | `SMTP_*` | api | Mail provider settings |

   No trailing slashes. Render may add a suffix to a taken name, so check the real URLs after creation.
   If you correct `VITE_API_URL`, redeploy the client: the value is baked in at build time.

4. For each service, copy **Settings > Deploy Hook**.
5. In GitHub: **Settings > Secrets and variables > Actions**, add
   `RENDER_API_DEPLOY_HOOK` and `RENDER_CLIENT_DEPLOY_HOOK`.
6. In GitHub: **Actions > CI/CD > Run workflow**.

If you already run these services on Render, don't create the Blueprint (it would add duplicates).
Instead set the variables above on the existing services, turn **Auto-Deploy** off, and do steps 4 to 6.

## Login checks

- Request goes to `localhost:3002`: `VITE_API_URL` was missing when the client was built.
- CORS error, or "Origin not allowed": `CLIENT_URL` doesn't exactly match the site's address.
- Login succeeds but the next requests return 401: the browser is blocking cross-site cookies
  (Safari does by default). Serving both from one domain, e.g. `app.example.com` and
  `api.example.com`, avoids this.

## Notes

- A green workflow means the deploy was triggered; watch Render for the deploy result.
- The free web service sleeps when idle, so the first request is slow and scheduled jobs don't run while asleep.
  Pinging `/health` keeps it awake.
