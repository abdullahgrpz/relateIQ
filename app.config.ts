import type { ExpoConfig } from 'expo/config';

const publicEnv = {
  EXPO_PUBLIC_BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL ?? '',
  EXPO_PUBLIC_ANALYZE_URL: process.env.EXPO_PUBLIC_ANALYZE_URL ?? '',
  EXPO_PUBLIC_OCR_URL: process.env.EXPO_PUBLIC_OCR_URL ?? '',
  EXPO_PUBLIC_AUDIO_URL: process.env.EXPO_PUBLIC_AUDIO_URL ?? '',
  EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
  EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID ?? '',
  EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY ?? '',
  EXPO_PUBLIC_REVENUECAT_IOS_API_KEY: process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY ?? '',
  EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID: process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID ?? '',
  EXPO_PUBLIC_REVENUECAT_OFFERING_ID: process.env.EXPO_PUBLIC_REVENUECAT_OFFERING_ID ?? '',
  EXPO_PUBLIC_REVENUECAT_PLACEMENT_ID: process.env.EXPO_PUBLIC_REVENUECAT_PLACEMENT_ID ?? '',
  EXPO_PUBLIC_PRIVACY_POLICY_URL: process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL ?? '',
  EXPO_PUBLIC_TERMS_URL: process.env.EXPO_PUBLIC_TERMS_URL ?? '',
};

const config: ExpoConfig = {
  name: 'relate-iq',
  slug: 'relate-iq',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'relateiq',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.relateiq.app',
  },
  android: {
    adaptiveIcon: {
      backgroundColor: '#0D0620',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    package: 'com.relateiq.app',
  },
  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#0D0620',
        dark: {
          backgroundColor: '#0D0620',
        },
      },
    ],
    'expo-secure-store',
    [
      'expo-share-intent',
      {
        disableIOS: true,
        androidIntentFilters: ['text/*', '*/*'],
        androidMultiIntentFilters: ['*/*'],
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    publicEnv,
  },
};

export default config;
