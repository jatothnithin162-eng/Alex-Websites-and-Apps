# Alex Personal Assistant — Android

Native Android project for the Alex Personal Assistant. This is a separate Android-only companion app; the Alex Websites and Apps GitHub Pages site remains the web workspace.

## Current foundation (0.1.0)

- Native Kotlin Android application.
- Initial assistant screen.
- System speech-recognition handoff for voice input.
- Android TextToSpeech for spoken text.
- On-device saved language selection: Telugu (India), English (India), and Hindi (India).
- Voice recognition requests the selected language from the Android speech service.
- Text-to-speech uses the selected language when the device has a compatible voice installed.
- No always-listening wake word, background monitoring, screen capture, accessibility automation, AI backend, or APK release yet.

## Build

Requirements: JDK 17 and Android SDK platform 35.

From this directory, run:

```bash
gradle assembleDebug
```

The APK is produced at `app/build/outputs/apk/debug/app-debug.apk`.

## Safety and permissions

The app requests microphone access only when the Android speech-recognition flow is invoked by the user. Future phone-control and screen-understanding features must be opt-in, explain their permissions, and keep payment, password, OTP and other sensitive actions under the user's direct control.

## Roadmap

1. Voice interface and language selection.
2. Reminders, notes and daily assistant skills.
3. Permission-based screen understanding and accessible phone workflows.
4. Secure AI backend integration.
5. Website and Android app design/build workspace.
