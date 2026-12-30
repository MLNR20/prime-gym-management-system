# Deploying

The API (`prime-gym-api`, described in `render.yaml`) runs on Render. The React app runs on Vercel.

`.github/workflows/ci-cd.yml` builds and tests both on every pull request and push to `main`.
When both pass on `main`, it deploys the API. Vercel deploys the app from its own Git connection,
which doesn't wait for these checks.

## One-time setup

1. Have a hosted MongoDB ready (e.g. Atlas) and allow connections from Render.
2. In Render: **New > Blueprint**, pick this repository, and fill in the prompted values.
   `CLIENT_URL` is the exact Vercel address, `MONGO_URI` the connection string, `SMTP_*` your mail
   provider (see below). No trailing slashes.
3. In Vercel: set `VITE_API_URL` to the Render address (`https://<api-name>.onrender.com`), check the
   root directory is `client/prime-gym`, then redeploy. The value is baked in at build time.
4. In Render, copy the API's **Settings > Deploy Hook**.
5. In GitHub: **Settings > Secrets and variables > Actions**, add `RENDER_API_DEPLOY_HOOK`.
6. In GitHub: **Actions > CI/CD > Run workflow**.

If the API already runs on Render, don't create the Blueprint (it would add a duplicate).
Instead set its variables, turn **Auto-Deploy** off, and do steps 3 to 6.

After this, a push to `main` deploys with nothing to change.

## Email on the free plan

Render's free web services can't connect out on SMTP ports 25, 465 or 587, so verification and
password reset emails won't send with the usual settings. This includes the test inbox used when
`SMTP_USER` is empty. Either:

- use a mail provider that accepts port 2525 and set `SMTP_PORT=2525`, `SMTP_SECURE=false`,
- move the API to a paid instance, or
- create accounts by running the app locally against the same `MONGO_URI`.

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
