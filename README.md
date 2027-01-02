# Alex Websites and Apps

**Alex Websites and Apps** is a free-first workspace for planning, designing, building, testing and exporting websites, apps, games and software projects. It brings AI-assisted creation and hands-on development into one place.

- **Live workspace:** https://jatothnithin162-eng.github.io/Alex-Websites-and-Apps/
- **Human Mode overview:** https://jatothnithin162-eng.github.io/Alex-Websites-and-Apps/human-mode.html
- **Human Mode workspace:** https://jatothnithin162-eng.github.io/Alex-Websites-and-Apps/#human-mode

## What you can do

### Human Mode
- Break large ideas into workstreams, modules, milestones, dependencies and delivery gates.
- Plan websites, apps, games, APIs, data systems, security, QA and release workflows.
- Create and edit multi-file projects, use find/replace, preview HTML, validate source and export project ZIPs.
- Generate website and browser-game starter files, SVG logos, design-token CSS and animation CSS.
- Create architecture and technical handoff documents.

### AI Mode
- Describe a website, app or game and request generated project code.
- Use the live preview, request code changes, save projects and export project data.
- AI features depend on configured backend services, provider availability, usage limits and API quotas.

### My Projects and cloud storage
- Keep a project library and sync signed-in projects through the authenticated backend.
- Project data is separated by Firebase account. Export backups for independent copies.

### Screen Sharing
- On supported Android builds, request the operating system's screen-capture permission and share the active screen during a session.
- Browser screenshot upload is available as a separate analysis path.
- Speech recognition and text-to-speech depend on browser/device language and voice support. Banjara/Lambadi speech recognition and speech output are not yet verified.

### Blueprinter and Plugins
- Analyze public website URLs to create product architecture and implementation plans.
- Configure the backend connection and review available integration options.

## Free-first and honest production limits

The project prioritizes free and open-source tools where practical. Some production features require external services, API keys, hosting, databases, compute, app-store accounts, platform approvals or paid usage. A project plan or browser starter does not mean every native, enterprise, 3D, CGI/VFX or cloud production toolchain is bundled automatically.

Never put private API keys in frontend files or public commits. The Gemini key belongs in the Cloudflare Worker secret configuration.

## Search indexing

The public site includes page titles and descriptions, canonical URLs, social preview metadata, SoftwareApplication structured data, `robots.txt` and `sitemap.xml`. Search engines decide when and whether to index pages and how they rank; indexing and ranking are not guaranteed. Submit the sitemap in Google Search Console and Bing Webmaster Tools after verifying site ownership.

## Android build

The Android debug APK is produced and checked by the GitHub Actions workflow `.github/workflows/android-apk.yml`. The build pipeline verifies that the native screen-capture bridge classes and Android media-projection permissions are present. A successful build is not a substitute for installing and testing on a physical Android device. Debug APKs are for testing, not store release.

## Development and deployment

The site is deployed to GitHub Pages from the `main` branch using GitHub Actions. Cloud APIs and private integrations run through the Cloudflare Worker backend. Authentication uses Firebase. Do not commit secrets or user credentials.

## Supported devices and platform delivery

- **Desktop and PC:** Use the responsive web workspace in a modern browser on Windows, macOS or Linux. No desktop installer is required for the web version.
- **Android:** The Android wrapper has a CI debug-APK build. A signed release and physical-device validation are separate release steps.
- **iPhone and iPad:** The repository now includes a Capacitor iOS build workflow. It produces an **unsigned iOS app artifact for build validation**. It is not directly installable on an iPhone and is not an App Store release until Apple signing, provisioning, required device testing and App Store submission are completed.
- **One account:** The web workspace and supported app builds use the same Firebase sign-in and authenticated cloud project service, subject to platform integration and testing.

The iOS workflow currently packages the web workspace. Android-specific native screen sharing is not automatically available on iOS; an iOS-native screen sharing implementation and testing are still required. Desktop screen sharing and other native-only capabilities must be assessed separately rather than assumed to work identically on every platform.
