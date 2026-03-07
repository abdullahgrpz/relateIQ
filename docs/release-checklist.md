# Android Release Checklist

Bu repo `android/` klasorunu checked-in tutuyor ve `app.json` hala Expo Prebuild ile senkronlanan alanlar içeriyor. Bu yüzden `expo-doctor`, native klasorler varken `orientation`, `icon`, `scheme`, `userInterfaceStyle`, `ios`, `android`, `plugins` ve `androidStatusBar` alanlarının build pipeline'da senkronlanması gerektigini dogru sekilde uyariyor.

## Varsayilan release akisi

1. `npm run lint`
2. `npx tsc --noEmit`
3. `npx expo prebuild --platform android`
4. Native degisiklikleri gozden gecir
5. Android build veya store upload adimina gec

## Neden bu karar alindi

- `app.json` bu repo icin source-of-truth olmaya devam ediyor.
- `android/` klasoru release oncesi tamamen silinmiyor.
- Bu nedenle Android release pipeline'i `expo prebuild --platform android` adimini atlamamali.

## Not

`expo-doctor` uyarisi bu karar uygulanmadan tamamen kaybolmaz. Bu, runtime bug'dan cok repo ve build sureci uyumluluk kontroludur.
