# RevenueCat Setup

RelateIQ Android release'i RevenueCat + Google Play Billing uzerinden premium entitlement yonetir.

## Gerekli env alanlari

`.env` icine asagidaki alanlari ekleyin:

```env
EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY=
EXPO_PUBLIC_REVENUECAT_IOS_API_KEY=
EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID=
EXPO_PUBLIC_REVENUECAT_OFFERING_ID=
EXPO_PUBLIC_REVENUECAT_PLACEMENT_ID=
EXPO_PUBLIC_PRIVACY_POLICY_URL=
EXPO_PUBLIC_TERMS_URL=
```

## Onerilen RevenueCat dashboard varsayimlari

- Android package name: `com.relateiq.app`
- Entitlement id: `plus`
- Offering id: `default`
- Paketler:
  - `annual`
  - `weekly`

## Uygulama davranisi

- Paywall paketleri RevenueCat offering verisinden ceker.
- Premium erisim tek kaynaktan okunur: entitlement id.
- `Restore` yalnizca RevenueCat restore cagrisi yapar.
- Entitlement aktif oldugunda uygulama premium kota ve premium UI durumunu store acilisinda hydrate eder.

## Test notlari

- Gercek satin alma testleri icin Google Play internal testing veya uygun bir dev build gerekir.
- Expo Go, native billing akisini dogrulamak icin yeterli degildir.

## Release adimi

Android release oncesi:

1. `npm run lint`
2. `npx tsc --noEmit`
3. `npm run prebuild:android`
4. Native diff'i kontrol et
5. Android build / store upload
