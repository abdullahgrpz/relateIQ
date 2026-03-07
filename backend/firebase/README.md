# Firebase Function Proxy (RelateIQ)

Bu klasör, OpenAI anahtarını mobil istemciden kaldırmak için hazırlanmış Cloud Function proxy iskeletidir.

## 1) Hazırlık

```bash
npm i -g firebase-tools
firebase login
```

## 2) Bu klasöre gir ve bağımlılıkları kur

```bash
cd backend/firebase/functions
npm install
```

## 3) OpenAI anahtarını Functions secret olarak ekle

```bash
firebase functions:secrets:set OPENAI_API_KEY
```

## 4) Deploy

```bash
firebase deploy --only functions
```

Deploy sonrası 3 endpoint oluşur:

- `analyzeConversation`
- `extractTextFromImage`
- `transcribeAudio`

## 5) Mobil uygulamaya backend URL tanımla

`.env` içine:

```bash
EXPO_PUBLIC_BACKEND_URL=https://<region>-<project>.cloudfunctions.net
```

Alternatif olarak endpoint bazlı da verilebilir:

```bash
EXPO_PUBLIC_ANALYZE_URL=https://<region>-<project>.cloudfunctions.net/analyzeConversation
EXPO_PUBLIC_OCR_URL=https://<region>-<project>.cloudfunctions.net/extractTextFromImage
EXPO_PUBLIC_AUDIO_URL=https://<region>-<project>.cloudfunctions.net/transcribeAudio
```

Not:
- Mobil uygulamada `services/ai.ts`, `services/ocr.ts`, `services/audio.ts` backend URL varsa otomatik olarak proxy endpoint'lerini kullanır.
- Mobil istemciye OpenAI anahtarı koymayın; fallback yerine backend URL zorunludur.
