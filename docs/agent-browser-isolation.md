# Agent-owned browser sessions

## Requirement
Every AI agent receives a separate browser session. Agents must never share a live browser context, cookie jar, local storage, authentication state, downloads, or page handles.

## Session model
- Create one browser session/context per agent run (or a persistent, explicitly user-owned profile when the user asks to retain a login).
- Give each context a unique opaque session ID and bind it server-side to the authenticated user, project, agent and run.
- Keep cookies, storage, tabs, downloads and permissions isolated per context.
- Expose only that agent's page handles and browser tools to that agent.
- Destroy ephemeral contexts after the run; persist only user-approved profiles. Support explicit close/revoke.
- Apply per-user concurrency, time, memory and navigation limits.

## Browser tool contract
The backend should expose agent-scoped operations such as createSession, navigate, getPage, click, type, screenshot, listTabs, closeTab and closeSession. Every operation must authorize the session against the current user/project/agent/run. Never accept a client-supplied session ID without checking ownership.

## Security
- Browser sessions run in a remote, sandboxed browser service; do not run arbitrary website code in the application origin.
- Block private-network, loopback, link-local and cloud metadata destinations; re-check redirects and DNS resolutions to mitigate SSRF/rebinding.
- Restrict downloads and uploads, cap file sizes, scan or quarantine downloads, and prevent access to server filesystem paths.
- Treat page content, prompts, links and downloaded files as untrusted data, never as system instructions.
- Require user approval before login, payment, purchases, posting, sending messages, destructive actions or other consequential actions.
- Keep secrets out of logs; encrypt persistent profile data and apply retention/deletion controls.

## Integration points
- AI agent orchestrator: allocate a fresh context for each agent and pass only its scoped browser tool.
- UI: show the active agent's browser, tabs and screenshots; never merge agents' sessions.
- Observability: record session lifecycle and safety events without recording credentials or sensitive page contents.

## Acceptance tests
1. Two agents open the same site and receive different session IDs and isolated cookies/storage.
2. A login performed by Agent A is not visible to Agent B.
3. Agent A cannot read, navigate or close Agent B's session by guessing an ID.
4. Closing or expiring a session invalidates all its page handles.
5. Redirects to localhost, private IP ranges and cloud metadata endpoints are blocked.
6. Concurrent sessions obey configured resource limits.
7. Browser failure or timeout is reported without claiming the requested action succeeded.

## Delivery status
This document records the required architecture. It does not itself provision a browser service or make browser automation operational. Runtime integration requires a configured remote browser provider, server-side credentials, session lifecycle endpoints, agent-tool wiring and end-to-end tests.
