# RelateIQ

RelateIQ is an Expo / React Native app for relationship conversation analysis.

It supports:
- WhatsApp TXT import and share-intent intake
- screenshot OCR
- audio transcription
- teaser-first free flow with premium locks
- AI-generated reports, reply suggestions, guided plans, and memory views
- 14 manual UI locales

## Stack

- Expo 54
- React Native 0.81
- Expo Router
- Firebase
- RevenueCat
- Zustand

## Project Structure

- `app/`: screens and routes
- `components/`: UI and upload components
- `services/`: AI, OCR, billing, i18n, cloud sync
- `store/`: Zustand app state
- `utils/`: parsing, safety, memory, retention helpers
- `backend/firebase/functions/`: backend AI endpoints and Firebase Functions
- `docs/`: setup and release notes

## Getting Started

1. Install dependencies

```bash
npm install
```

2. Copy the environment template

```bash
cp .env.example .env
```

3. Fill the required values in `.env`

Key groups:
- backend endpoints
- Firebase web config
- RevenueCat public keys and ids
- privacy / terms URLs

4. Start Expo

```bash
npm run start
```

Useful commands:

```bash
npm run web
npm run android
npm run lint
npx tsc --noEmit
npm run ocr:dev
```

## Environment

The tracked template is:
- `.env.example`

Do not commit:
- `.env`
- local build outputs
- generated APK / AAB files

## Release Notes

Android release flow is documented in:
- `docs/release-checklist.md`

RevenueCat setup is documented in:
- `docs/revenuecat-setup.md`

## Important Product Notes

- Free users see teaser/basic output first.
- Premium access is enforced server-side for expensive AI calls.
- Audio upload is premium-only.
- WhatsApp share-intent import is supported in native Android builds.
- Expo Go is not sufficient for native billing validation.

## GitHub Prep

Before pushing:

```bash
npm run lint
npx tsc --noEmit
```

If you are shipping Android:

```bash
npm run prebuild:android
cd android && ./gradlew assembleRelease
```
