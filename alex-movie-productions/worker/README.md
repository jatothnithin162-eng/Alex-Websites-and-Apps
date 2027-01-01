# Alex Movie Productions AI Worker

A separate Cloudflare Worker for the GitHub Pages film-planning app. The Gemini API key stays in Cloudflare Worker Secrets and is never sent to the browser.

## One-time setup

1. In GitHub, open the repository **Settings → Secrets and variables → Actions**.
2. Confirm the existing `CLOUDFLARE_API_TOKEN` and `GEMINI_API_KEY` repository secrets are present. Do not paste either value into source code.
3. Add a new repository Actions secret named `APP_ACCESS_TOKEN`. Generate a long, random token (at least 32 random bytes) and save it as a secret. Do not reuse your Gemini API key.
4. If your Cloudflare account cannot be detected automatically, add `CLOUDFLARE_ACCOUNT_ID` as a repository Actions secret.
5. Open **Actions → Deploy Alex Movie Productions AI Worker → Run workflow**. The workflow stores `GEMINI_API_KEY` and `APP_ACCESS_TOKEN` as Worker secrets and deploys the separate Worker named `alex-movie-productions-ai`.
6. After the workflow succeeds, test `https://alex-movie-productions-ai.<your-subdomain>.workers.dev/health`. It should report `ok: true` and `keyConfigured: true`.
7. Open Alex Movie Productions → AI Prep Studio. Enter the Worker URL and the same `APP_ACCESS_TOKEN`, then choose **Connect & test**.

Subsequent changes under `alex-movie-productions/worker/` deploy automatically when pushed to `main`.

## Routes

- `GET /health` — reports service status and whether the Gemini secret exists (never reveals it).
- `POST /api/film-assist` — accepts `{"screenplay":"..."}` with `X-App-Token` and returns a structured scene breakdown.

## Security and usage notes

- Browser requests are restricted by CORS to the Alex GitHub Pages origin. CORS is not authentication; generation requests also require `APP_ACCESS_TOKEN`.
- Each screenplay request is limited to 24,000 characters.
- The model is `gemini-3.8-flash`. Google controls model access, quota and pricing. Deployment itself does not run model inference; each real analysis request may incur API charges depending on the API account and quota.
- Keep the Worker URL and access token private. Never add the Gemini key to GitHub source, HTML, or a browser field.
