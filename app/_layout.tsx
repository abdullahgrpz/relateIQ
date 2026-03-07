import Constants from 'expo-constants';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppLockScreen } from '@/components/ui/AppLockScreen';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { initializeBilling, refreshBillingStatus } from '@/services/billing';
import { flushCloudSync, initializeCloudSync, scheduleCloudSync } from '@/services/cloudSync';
import { extractConversationTextFromShareIntent } from '@/services/whatsappImport';
import { useRelateStore } from '@/store/useRelateStore';
import { getWorkingConversationWindow } from '@/utils/conversation';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const segments = useSegments();
  const { hasSeenOnboarding, loadFromStorage, saveToStorage } = useRelateStore();
  const [isReady, setIsReady] = useState(false);
  const isHandlingShareRef = useRef(false);
  const { hasShareIntent, shareIntent, resetShareIntent, error: shareIntentError } =
    useShareIntentContext();
  const shareIntentSignature = useMemo(() => {
    if (!hasShareIntent) return '';
    const fileSignature =
      shareIntent.files
        ?.map(
          (file: { fileName?: string | null; path?: string | null; mimeType?: string | null }) =>
            `${file.fileName ?? ''}:${file.path ?? ''}:${file.mimeType ?? ''}`
        )
        .join('|') ?? '';
    return `${shareIntent.type ?? ''}|${shareIntent.text ?? ''}|${fileSignature}`;
  }, [hasShareIntent, shareIntent.files, shareIntent.text, shareIntent.type]);

  useEffect(() => {
    let isMounted = true;

    loadFromStorage().then(() => {
      if (!isMounted) return;
      setIsReady(true);
      void initializeCloudSync();
      void initializeBilling();
    });

    return () => {
      isMounted = false;
    };
  }, [loadFromStorage]);

  useEffect(() => {
    if (!isReady) return;
    // Redirect to onboarding if first launch
    if (!hasSeenOnboarding && !shareIntentSignature && segments[0] !== 'onboarding') {
      router.replace('/onboarding' as any);
    }
  }, [hasSeenOnboarding, isReady, router, segments, shareIntentSignature]);

  useEffect(() => {
    if (!isReady || !shareIntentSignature || isHandlingShareRef.current) {
      return;
    }

    let cancelled = false;

    const handleSharedConversation = async () => {
      isHandlingShareRef.current = true;
      const importedAt = new Date().toISOString();
      const sharedFileName =
        shareIntent.files?.[0]?.fileName?.trim() || 'WhatsApp Chat.txt';

      try {
        const store = useRelateStore.getState();
        store.setAnalysisMode('relationship');
        store.setPlatform('whatsapp');
        store.setConversationText('');
        store.setSharedImportNotice({
          source: 'whatsapp_share',
          fileName: sharedFileName,
          importedAt,
          status: 'processing',
        });
        await store.saveToStorage();

        router.replace({
          pathname: '/upload-relationship',
          params: { sharedImportAt: importedAt },
        } as any);

        const importedText = (await extractConversationTextFromShareIntent(shareIntent)) ?? '';
        if (cancelled) {
          resetShareIntent();
          return;
        }
        const workingText = getWorkingConversationWindow(importedText).text.trim();
        store.setSharedImportNotice({
          source: 'whatsapp_share',
          fileName: sharedFileName,
          importedAt,
          status: workingText ? 'ready' : 'unreadable',
        });
        if (workingText) {
          store.setConversationText(workingText);
        }
        await store.saveToStorage();
      } catch (error) {
        console.warn('[RelateIQ] Shared conversation import failed:', error);
        const store = useRelateStore.getState();
        store.setAnalysisMode('relationship');
        store.setPlatform('whatsapp');
        store.setSharedImportNotice({
          source: 'whatsapp_share',
          fileName: sharedFileName,
          importedAt,
          status: 'unreadable',
        });
        await store.saveToStorage();
      } finally {
        resetShareIntent();
        isHandlingShareRef.current = false;
      }
    };

    void handleSharedConversation();

    return () => {
      cancelled = true;
    };
  }, [isReady, resetShareIntent, router, shareIntent, shareIntentSignature]);

  useEffect(() => {
    if (!shareIntentError) return;
    console.warn('[RelateIQ] Share intent error:', shareIntentError);
  }, [shareIntentError]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        scheduleCloudSync('app_active');
        void refreshBillingStatus();
        return;
      }

      if (nextState === 'background' || nextState === 'inactive') {
        void saveToStorage();
        void flushCloudSync('app_background');
      }
    });

    return () => subscription.remove();
  }, [saveToStorage]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', gestureEnabled: true }}>
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="upload" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="upload-relationship" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="upload-business" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="crm" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="report" options={{ gestureEnabled: true }} />
        <Stack.Screen name="insights" options={{ gestureEnabled: true }} />
        <Stack.Screen name="plan" options={{ gestureEnabled: true }} />
        <Stack.Screen name="patterns" options={{ gestureEnabled: true }} />
        <Stack.Screen name="referral" options={{ gestureEnabled: true }} />
        <Stack.Screen name="privacy" options={{ gestureEnabled: true }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom', gestureEnabled: true }} />
        <Stack.Screen name="roleplay" options={{ animation: 'slide_from_right', gestureEnabled: true }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', gestureEnabled: true }} />
      </Stack>
      <StatusBar style="light" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ShareIntentProvider
      options={{
        disabled: Constants.appOwnership === 'expo',
        resetOnBackground: false,
        debug: __DEV__,
      }}
    >
      <SafeAreaProvider>
        <AppLockScreen>
          <RootLayoutNav />
        </AppLockScreen>
      </SafeAreaProvider>
    </ShareIntentProvider>
  );
}
