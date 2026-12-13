# Alex Websites and Apps

Silver Eagle workspace for building websites, apps and games.

## Workspace modules
- AI Mode: project prompts, provider connection, code editor, live preview, basic HTML checks, project export.
- Human Mode: website, app and game development workspaces with advanced CGI/VFX/game-production planning.
- Screen Sharing: browser-based screen capture and speech recognition where supported.
- Blueprinter: structured product architecture and delivery planning.
- Plugins: AI provider settings and integration inventory.
- My Projects: local browser project library.

## GitHub Pages deployment
This repository includes a GitHub Actions Pages workflow at `.github/workflows/deploy.yml`. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. Pushes to `main` deploy the site.

## Production services
GitHub Pages hosts static files only. Production authentication (Email, Google, Microsoft, Apple), secure cloud storage, team collaboration, production AI proxy, private secrets and server-side integrations must be connected to a backend. Do not put private API keys in committed files or public client code.

## Local project data
Projects are stored in the current browser's local storage. Export important work to keep a separate copy.
