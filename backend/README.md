# Alex AI backend (free-tier setup)

This Cloudflare Worker keeps the Gemini API key on the server. Never place the key in `index.html`, browser storage, or any committed file.

## Free services and limits

- Cloudflare Workers Free currently includes up to 100,000 requests per day, subject to its CPU and other limits.
- GitHub Actions standard runners are free for public repositories.
- Gemini API usage is separate and remains subject to Google's model-specific free-tier quotas and availability. A free hosting plan does not mean unlimited AI generation.

## One-time account setup

1. Create/sign in to a Cloudflare account and open Workers & Pages.
2. Create an API token with permission to edit Workers scripts. Copy the token and the account ID from the Cloudflare dashboard.
3. In this GitHub repository, open **Settings → Secrets and variables → Actions** and add these repository secrets:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
   - `GEMINI_API_KEY`
4. In GitHub, open **Actions → Deploy Alex AI backend → Run workflow**. The workflow stores `GEMINI_API_KEY` as a Cloudflare Worker secret and deploys `backend/worker.js` using `wrangler.toml`.
5. Wait for the workflow to finish successfully. Open its run summary/logs and copy the deployed `workers.dev` URL (the Worker name is `alex-ai-backend`).
6. In the Alex website, open **Plugins → Secure AI backend connection**, paste the Worker URL, choose **Save backend URL**, then **Test connection**. A successful test should report that the Alex AI backend is online.

If the workflow fails before deployment, verify that all three GitHub Actions secrets are present and that the Cloudflare API token has permission to edit Workers scripts.


## Endpoint

POST JSON to the Worker URL:

```json
{
  "prompt": "Build a responsive portfolio website...",
  "projectType": "Website",
  "output": "HTML, CSS and JavaScript"
}
```

Successful response:

```json
{
  "code": "<!doctype html>...",
  "model": "gemini-2.5-flash",
  "projectType": "Website"
}
```

The Worker only permits requests from the Alex GitHub Pages origin. Do not expose the Gemini key in browser code or send it in chat.

## Important first-version limits

This first backend returns a single HTML file for the AI Mode preview/export flow. It is a starting point for small prompt-built web projects, not yet a complete multi-file React/native Android/iOS/game build pipeline. Authentication, databases, file storage, deployment publishing, quotas per user, abuse protection, and full automated testing need separate implementation before production use.


## Persistent background build jobs (new)

The Worker now includes a Durable Object named `AlexJobStore` for persistent job state. It checkpoints the Planner, Builder and Reviewer stages and exposes these API operations:

- `POST /jobs` with `{"mode":"job_start","prompt":"...","projectType":"Website","output":"HTML, CSS and JavaScript","skillLevel":"Beginner"}` returns a `jobId` and a private `accessKey`.
- `GET /jobs/{jobId}` with `Authorization: Bearer {accessKey}` reads saved progress and, when complete, the generated `code`.
- `POST /jobs/{jobId}/pause` with the bearer key and `{"minutes":20}` or `{"minutes":30}` schedules a cloud-side pause at the selected deadline.
- `POST /jobs/{jobId}/resume` resumes from the last completed stage.
- `POST /jobs/{jobId}/stop` pauses the job immediately.

The access key is a bearer credential. Keep it private and do not put it in a URL or share it. The website integration must store it locally and send it only in the Authorization header.

Durable Objects persist job state and alarms in Cloudflare. Each AI stage runs as a separate alarm invocation, so the browser does not need to remain open while the cloud job progresses. A pause takes effect at a stage boundary; it cannot cancel a Gemini request already in flight. Cloudflare/Gemini quotas and platform limits still apply. This is not a guarantee of unlimited continuous work.
