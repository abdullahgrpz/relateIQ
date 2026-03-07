# Firebase Setup Checklist

RelateIQ should use Firebase only for `auth + operational metadata`.

Do not store raw chat text, OCR output, screenshots, audio, or full analysis reports in Firebase by default.

## 1. Create Firebase Project

- Create a Firebase project in the console.
- Add a `Web App` under the project.
- Copy the web config values into the Expo env file.

Required env vars:

```bash
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
```

Optional:

```bash
EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID=
```

## 2. Enable Authentication

Enable:

- `Authentication > Sign-in method > Anonymous`

Optional later:

- Google
- Apple
- Email link

For MVP, anonymous auth is enough because metadata belongs to a device-bound session until the user links an account.

## 3. Create Firestore

- Open `Firestore Database`
- Create database in `Native mode`
- Pick the production region that matches your backend region as closely as possible

Current app expectation:

- top-level `users/{uid}`
- subcollection `users/{uid}/devices/{installationId}`

## 4. Deploy Firestore Rules

From the repo root:

```bash
firebase login
firebase use <project-id>
firebase deploy --only firestore:rules
```

If you also want to upload indexes:

```bash
firebase deploy --only firestore
```

## 5. Keep Backend Secrets Server-Side

Still required:

- `OPENAI_API_KEY` must stay in Functions/Cloud Run secret storage
- Mobile app must not hold provider keys

## 6. What Syncs Today

Current client sync writes only metadata such as:

- anonymous `uid`
- installation id
- app version / device heartbeat
- premium flag
- quota counters
- profile / analysis counts
- referral counters
- last active timestamps

It does **not** sync:

- raw conversation text
- report body
- screenshot contents
- transcript text
- profile notes

## 7. Good Next Steps After Firebase Is Live

- Add RevenueCat or Play Billing entitlement mirror into `users/{uid}`
- Add account linking to upgrade anonymous users
- Add App Check before public scale
- Add optional encrypted backup later, not plain-text sync
