# Alex Websites and Apps — Screen Sharing and Language Library

This document belongs only to **Alex Websites and Apps**. It is not part of Alex Social Media.

## Discussion recap and product requirements

The Screen Sharing workspace is intended to be a persistent AI build partner. The user can share a browser tab, application window, or screen; ask Alex what is visible; discuss a website, app, or game; save the discussion; return later and repeat the saved plan; and generate a project from that plan.

The user also wants Alex to speak and understand more than a fixed list of major languages. Local languages and dialects (including locally spoken Banjara/Lambadi varieties) must be addable, reviewable, saved, and reusable in later sessions.

## Verified current implementation (2026-12-25)

- The page calls `getDisplayMedia()` and shows the captured stream in a local video preview.
- The page has an **Ask Alex about this screen** action. It captures one still JPEG frame from the shared stream and posts it to the Cloudflare Worker as `screenImage`.
- The Worker accepts that image as Gemini inline image data and instructs Alex to inspect it. Therefore this is not merely a local-only preview: a still frame is sent to the AI when the user explicitly presses the ask button.
- It is **not continuous screen streaming**. Alex does not automatically see every screen change. The user must press the ask button again to send a newer frame.
- Screen Sharing chat history and selected language/voice preferences currently use this browser's localStorage. They are not synced across devices or accounts.
- The current page's language selector contains English, Telugu, Hindi, Bengali, Tamil, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Urdu, Odia, Assamese, Nepali, Sanskrit, Santali, Lambadi/Banjara, and browser default. This is more than four options in the current repository source; a deployed older cached page may still show an older selector.
- The Worker maps those language codes to language names for text replies. Speech input and speech output still depend on browser-provided SpeechRecognition and SpeechSynthesis voices. Selecting a language does not create a new trained speech model or guarantee a matching voice/dialect.
- The page currently asks the browser to choose a speech voice by language and approximate name matching for male/female. Actual voice availability varies by device/browser.

## Screen Sharing implementation plan

### Phase 1 — reliable explicit AI screen inspection
1. Keep the current privacy-first user action: sharing permission is requested by the browser; no capture begins without the user's click and browser permission.
2. Make the UI clearly distinguish **Preview only**, **Ready to ask Alex**, **Sending frame**, **Alex analyzing**, and **Stopped**.
3. Keep the one-frame **Ask Alex** flow as the baseline, with visible confirmation that the frame is being sent to the configured secure Worker.
4. Add capture error handling for unsupported browsers, insecure contexts, denied permissions, ended tracks, empty video frames, oversized frames, network failures, and AI quota/errors.
5. Offer an explicit optional **Auto-check screen** mode only after consent. It should send occasional changed frames, not a permanent raw video stream, with a visible pause/stop control and conservative rate/size limits.
6. Never imply that a local preview is being seen by Alex unless the frame upload succeeded and the Worker returned an AI response.

### Phase 2 — saved language and dialect library
Create a dedicated library with records such as:
- Display name and language/dialect family
- Locale/code when one exists; otherwise a user-defined stable ID
- Script and optional romanization/transliteration conventions
- Region/community label supplied by the contributor
- Sample phrases and their verified meanings
- Pronunciation/audio samples, with contributor consent and usage rights
- Preferred voice/output mode and speech-recognition notes
- Version, contributor, review status, and timestamps

Library actions:
- Add a language/dialect profile
- Add/edit phrase pairs and vocabulary
- Record or upload pronunciation samples with explicit consent
- Preview recognized text and spoken output
- Mark entries as draft, verified, or needs review
- Save, export, import, and reuse a profile in future Screen Sharing sessions
- Allow corrections and retain version history instead of silently overwriting community contributions

### Phase 3 — actual speech and dialect support
Do not label a saved phrase list as a trained language model. Separate these capabilities:
1. **Language instructions/context:** can guide the text AI using saved phrase lists and examples.
2. **Speech recognition (ASR):** needs a speech model/service that can recognize the dialect; browser recognition alone cannot guarantee this.
3. **Speech generation (TTS):** needs a voice that supports the language/dialect; browser voices are device-dependent.
4. **Custom voice cloning:** a separate capability requiring explicit speaker consent, identity safeguards, and a provider/model that supports it.

For an MVP, use the library as retrieval/context for supported phrases and terminology, while clearly marking ASR/TTS coverage per dialect. Do not claim arbitrary dialects are trained or fully supported until end-to-end recognition and speech output have been tested with native speakers.

## Data and privacy architecture

- Keep Gemini/provider secrets only in Cloudflare Worker secrets; never in GitHub Pages JavaScript or localStorage.
- Store user-owned language profiles and recordings in authenticated private storage (for example, Firebase/Cloud storage with per-user rules), not in the public GitHub repository.
- Require sign-in for cloud-synced profiles; keep local-only drafts available when offline if feasible.
- Ask permission before recording/uploading any person's voice. Explain who can access the sample, how it is used, retention, export, and deletion.
- Do not train a shared/global model on user recordings by default. Require a separate explicit opt-in and documented rights for any shared contribution.
- Minimize screen capture: transmit only the still frame or explicitly opted-in sampled frames needed for the request; do not persist screen images by default.

## Acceptance tests

- On supported HTTPS browsers, the user can start capture, see the preview, send a frame, receive an AI response grounded in that frame, and stop capture.
- The UI never says Alex can see the screen before a frame is successfully sent.
- The current page's selector and deployed page are compared after a hard refresh; cached older assets are identified.
- The user can add a local dialect profile, add and correct phrase entries, save it, reload, and reuse it.
- A dialect is marked speech-supported only after both recognition and output are tested on representative samples with fluent speakers.
- Screen Sharing plans remain separate from Alex Social Media data and feature scope.

## Immediate next engineering tasks

1. Verify the deployed Pages build is serving the current `index.html` and rule out a stale service-worker/browser cache (the repository includes `sw.js`).
2. Test the Worker GET health response and POST image-analysis path from the deployed Pages origin.
3. Improve Screen Sharing status/error messaging and explicit still-frame upload confirmation.
4. Build the language/dialect library UI and authenticated storage model.
5. Add ASR/TTS provider adapters only after selecting a supported model/provider and validating cost, licensing, privacy, and dialect quality.
