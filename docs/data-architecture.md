# RelateIQ Data Architecture

## Core Principle

RelateIQ should be `local-first` for sensitive content and `cloud-assisted` for account and product infrastructure.

The default rule:

- Raw private content stays on device.
- Cloud stores only metadata, auth, entitlements, and opt-in sync state.
- Any future backup of sensitive content must be opt-in and end-to-end encrypted.

## Data Classification

### Tier A: Highly Sensitive

Store on device only by default.

- Raw conversation text
- OCR output from screenshots
- Screenshots
- Audio files and transcripts
- Full analysis reports
- Relationship profiles and notes

Cloud policy:

- Do not persist in Firebase by default.
- Only send transiently to analysis/OCR/transcription backends.
- If cloud backup is ever added, encrypt before upload so Firebase stores ciphertext only.

### Tier B: Sensitive but Syncable

Store locally first. Cloud sync only if user explicitly opts in.

- Profile names
- CRM tasks
- Business contact metadata
- Current report pointer
- Usage history summaries

Cloud policy:

- Safe for future optional sync.
- Should be separated from relationship-mode raw content.

### Tier C: Low Sensitivity Operational Metadata

Can live in Firebase.

- Firebase auth user id
- Anonymous installation link
- Subscription / entitlement state
- Referral counters
- Feature flags
- Daily quota counters
- Device registrations
- App version, last active timestamp
- Aggregate counts like `analysisCount`, `profileCount`

## Recommended Storage Layout

### On Device

- `AsyncStorage` for durable local state
- `SecureStore` for:
  - installation id
  - future encryption keys
  - future sync secrets

### Firebase

Use Firebase for:

- Auth
- Firestore
- Optional Cloud Functions coordination

Suggested documents:

- `users/{uid}`
  - public-ish app metadata only
  - no raw chat content
- `users/{uid}/devices/{installationId}`
  - device registration
  - app version
  - last active
- `users/{uid}/usage/daily`
  - quota and billing support

## What Must Not Go To Firebase

Unless there is explicit opt-in encrypted backup:

- message bodies
- OCR extracted chat text
- uploaded screenshots
- uploaded audio
- full relationship analyses
- private notes

## Privacy Modes

### Default Mode

- Sensitive content stored locally
- Analysis request sent to backend transiently
- Metadata may sync to Firebase

### Private Mode

- Sensitive content stored locally only for active session or user-chosen retention
- No history persistence if user expects ephemeral mode
- Metadata sync should be reduced

## Firebase Setup Required

### Auth

Enable:

- Anonymous Auth

Optional later:

- Google
- Apple
- Email link

### Firestore

Create Firestore in native mode.

Recommended initial collections:

- `users`
- `users/{uid}/devices`

### Rules

Initial rule set:

- authenticated user can only access own `users/{uid}` subtree

## Rollout Plan

### Phase 1

- Local-first storage
- Firebase anonymous auth
- Firestore metadata sync

### Phase 2

- Link anonymous account to real identity
- Entitlements and referral in cloud
- Device list and multi-device awareness

### Phase 3

- Optional encrypted backup
- Optional CRM sync
- Never default to raw relationship-content cloud storage
