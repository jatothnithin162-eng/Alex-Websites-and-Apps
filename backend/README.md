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
4. In GitHub, open **Actions → Deploy Alex AI backend → Run workflow**. The workflow stores the Gemini key as a Cloudflare Worker secret and deploys the Worker.
5. After deployment, copy the Worker URL. It will look like `https://alex-ai-backend.<your-subdomain>.workers.dev`. Add that URL to AI Mode's backend URL setting once the frontend is configured for it.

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
