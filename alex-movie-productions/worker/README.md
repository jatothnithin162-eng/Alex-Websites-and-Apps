# Alex Movie Productions AI Worker

This is a separate Cloudflare Worker for the GitHub Pages film-planning app. It keeps the Gemini key on the server.

## Deploy (Cloudflare dashboard; no local computer required)
1. Create a **new** Worker named \`alex-movie-productions-ai\`. Do not replace the existing \`alex-websites-and-apps\` Worker.
2. Paste the contents of \`src/index.js\` into the Worker editor and deploy.
3. In Worker Settings → Variables and Secrets, add a secret named \`GEMINI_API_KEY\`. Paste the Gemini API key there only. Never add it to GitHub, HTML, or a browser field.
4. Test \`https://YOUR-WORKER.workers.dev/health\`. It should return \`ok: true\` and \`keyConfigured: true\`.
6. In Alex Movie Productions → AI Prep Studio, enter the Worker URL and use **Connect & test**.

## Routes
- \`GET /health\` — reports service and whether the secret exists (never reveals it).
- \`POST /api/film-assist\` — JSON body: \`{"screenplay":"..."}\`; returns scene breakdown JSON.

## Notes
- The Worker allows browser requests only from the Alex GitHub Pages origin and requires the separate `APP_ACCESS_TOKEN` for generation requests. CORS is not treated as authentication.
- Each screenplay request is limited to 24,000 characters.
- The model is configured as \`gemini-3.8-flash\`; verify that this model is enabled for your Gemini API key. Provider quota, billing eligibility, and model availability are controlled by Google and are not guaranteed to be free.
- This project does not expose the key to the browser. The GitHub Pages app stores only the public Worker URL.
