import { ensureAnonymousFirebaseUser } from '@/services/firebase';
import { buildBackendServiceError, isPremiumGateError } from '@/services/backendErrors';
import { getClientFeatureAccessState, hasPremiumAccess } from '@/services/monetization';
import { useRelateStore } from '@/store/useRelateStore';
import { getPublicEnv } from '@/utils/env';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { generateImageTeaser } from './teaser';

const OCR_URL = getPublicEnv('EXPO_PUBLIC_OCR_URL');
const BACKEND_BASE_URL = getPublicEnv('EXPO_PUBLIC_BACKEND_URL');
const BACKEND_URL = OCR_URL ?? (BACKEND_BASE_URL ? `${BACKEND_BASE_URL}/extractTextFromImage` : null);

export interface OcrHints {
  platform?: 'whatsapp' | 'telegram' | 'sms' | 'email';
  userName?: string;
  otherPartyName?: string;
}

export interface OcrSpeakerBlock {
  speaker: 'you' | 'them' | 'unknown';
  label: string;
  text: string;
}

export interface OcrResult {
  text: string;
  speakerBlocks: OcrSpeakerBlock[];
  detectedLanguage: string;
  ocrConfidence: number;
  promptVersion?: string;
}

const imageBase64Cache = new Map<string, string>();

const normalizeUri = (uri: string): string => {
  if (!uri) return uri;
  if (uri.includes('://')) return uri;
  if (uri.startsWith('/')) return `file://${uri}`;
  return uri;
};

const buildCacheUri = (fileName = 'ocr-image.jpg'): string | null => {
  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!baseDir) return null;

  const safeName = fileName
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'ocr-image.jpg';

  return `${baseDir}ocr-import-${Date.now()}-${safeName}`;
};

const ensureReadableUri = async (uri: string): Promise<string> => {
  const normalizedUri = normalizeUri(uri);
  if (!normalizedUri.startsWith('content://')) {
    return normalizedUri;
  }

  const cachedUri = buildCacheUri();
  if (!cachedUri) {
    return normalizedUri;
  }

  await FileSystem.copyAsync({
    from: normalizedUri,
    to: cachedUri,
  });

  return cachedUri;
};

const buildImageTeaserResult = (imageCount: number, state: ReturnType<typeof useRelateStore.getState>, hints?: OcrHints): OcrResult => {
  const teaser = generateImageTeaser(imageCount, {
    mode: state.analysisMode,
    platform: hints?.platform || 'whatsapp',
    localePreference: state.appLocale,
  });

  return {
    text: teaser.summary,
    speakerBlocks: [],
    detectedLanguage: teaser.detectedLanguage,
    ocrConfidence: teaser.ocrConfidence,
    promptVersion: teaser.promptVersion,
  };
};

const imageUriToBase64 = async (imageUri: string): Promise<string> => {
  try {
    const cachedBase64 = imageBase64Cache.get(imageUri);
    if (cachedBase64) {
      return cachedBase64;
    }

    const readableUri = await ensureReadableUri(imageUri);
    const base64 = await FileSystem.readAsStringAsync(readableUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    if (!base64.trim()) {
      throw new Error('empty_base64');
    }

    imageBase64Cache.set(imageUri, base64);
    return base64;
  } catch {
    throw new Error('Görsel okunamadı');
  }
};

const normalizeSpeakerBlocks = (value: unknown): OcrSpeakerBlock[] => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, index) => {
      const speaker: OcrSpeakerBlock['speaker'] =
        item.speaker === 'you' || item.speaker === 'them' || item.speaker === 'unknown' ? item.speaker : 'unknown';
      return {
        speaker,
        label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : `Satır ${index + 1}`,
        text: typeof item.text === 'string' ? item.text.trim() : '',
      };
    })
    .filter((item) => item.text.length > 0);
};

const normalizeOcrResult = (payload: any): OcrResult => {
  const text = typeof payload?.text === 'string' ? payload.text.trim() : '';
  const speakerBlocks = normalizeSpeakerBlocks(payload?.speakerBlocks);
  const fallbackText = speakerBlocks.map((block) => `${block.label}: ${block.text}`).join('\n');
  const resolvedText = text || fallbackText;

  if (!resolvedText) {
    throw new Error('OCR servisi boş sonuç döndürdü.');
  }

  return {
    text: resolvedText,
    speakerBlocks,
    detectedLanguage: typeof payload?.detectedLanguage === 'string' && payload.detectedLanguage.trim() ? payload.detectedLanguage.trim() : 'en',
    ocrConfidence: Number.isFinite(Number(payload?.ocrConfidence)) ? Math.max(0, Math.min(100, Math.round(Number(payload.ocrConfidence)))) : 70,
    promptVersion: typeof payload?.promptVersion === 'string' ? payload.promptVersion : undefined,
  };
};

export const pickScreenshot = async (): Promise<string | null> => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Galeri izni gerekli');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.8,
    base64: true,
  });

  if (result.canceled || !result.assets?.[0]) return null;
  if (result.assets[0].base64) {
    imageBase64Cache.set(result.assets[0].uri, result.assets[0].base64);
  }
  return result.assets[0].uri;
};

export const pickScreenshots = async (maxCount = 5): Promise<string[] | null> => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Galeri izni gerekli');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.8,
    allowsMultipleSelection: true,
    selectionLimit: maxCount,
    base64: false,
  });

  if (result.canceled || !result.assets?.length) return null;
  return result.assets.slice(0, maxCount).map((asset) => asset.uri).filter(Boolean);
};

export const extractConversationFromImage = async (imageUri: string, hints?: OcrHints): Promise<OcrResult> => {
  const state = useRelateStore.getState();
  const accessState = getClientFeatureAccessState('advanced_ocr', {
    isPremium: hasPremiumAccess({
      quotaIsPremium: state.quota.isPremium,
      entitlementStatus: state.premiumEntitlementStatus,
      testPremiumOverride: state.isTestPremiumOverrideEnabled,
    }),
    hasTrialQuota: state.checkQuota(),
  });

  if (accessState !== 'allowed') {
    return buildImageTeaserResult(1, state, hints);
  }

  const base64 = await imageUriToBase64(imageUri);

  if (!BACKEND_URL) {
    throw new Error('OCR servisi yapılandırılmamış. Güvenli backend URL gerekli.');
  }

  let token = '';
  const user = await ensureAnonymousFirebaseUser();
  if (user) {
    try {
      token = await user.getIdToken();
    } catch {
      // ignore
    }
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(BACKEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify({
        imageBase64: base64,
        platform: hints?.platform,
        participantHints: {
          userName: hints?.userName,
          otherPartyName: hints?.otherPartyName,
        },
      }),
    });
  } catch {
    if (BACKEND_URL.startsWith('http://192.168.') || BACKEND_URL.startsWith('http://10.') || BACKEND_URL.startsWith('http://172.')) {
      throw new Error('Yerel OCR sunucusuna bağlanılamadı. Telefon ve bu bilgisayar aynı Wi-Fi ağında olmalı.');
    }
    throw new Error('OCR servisine bağlanılamadı.');
  }

  if (!backendResponse.ok) {
    const raw = await backendResponse.text().catch(() => '');
    const error = buildBackendServiceError(backendResponse.status, raw, 'OCR');
    if (isPremiumGateError(error) && error.code === 'insufficient_quota') {
      const teaser = generateImageTeaser(1, {
        mode: state.analysisMode,
        platform: hints?.platform || 'whatsapp',
        localePreference: state.appLocale,
      });
      return {
        text: teaser.summary,
        speakerBlocks: [],
        detectedLanguage: teaser.detectedLanguage,
        ocrConfidence: teaser.ocrConfidence,
        promptVersion: teaser.promptVersion,
      };
    }
    throw error;
  }

  const payload = await backendResponse.json();
  return normalizeOcrResult(payload);
};

export const extractTextFromImage = async (imageUri: string, hints?: OcrHints): Promise<string> => {
  const result = await extractConversationFromImage(imageUri, hints);
  return result.text;
};

export const extractConversationsFromImages = async (
  imageUris: string[],
  hints?: OcrHints,
  onProgress?: (current: number, total: number) => void
): Promise<OcrResult[]> => {
  const state = useRelateStore.getState();
  const accessState = getClientFeatureAccessState('advanced_ocr', {
    isPremium: hasPremiumAccess({
      quotaIsPremium: state.quota.isPremium,
      entitlementStatus: state.premiumEntitlementStatus,
      testPremiumOverride: state.isTestPremiumOverrideEnabled,
    }),
    hasTrialQuota: state.checkQuota(),
  });

  if (accessState !== 'allowed') {
    onProgress?.(imageUris.length > 0 ? 1 : 0, imageUris.length);
    return [buildImageTeaserResult(Math.max(imageUris.length, 1), state, hints)];
  }

  const results: OcrResult[] = [];

  for (let index = 0; index < imageUris.length; index += 1) {
    onProgress?.(index + 1, imageUris.length);
    results.push(await extractConversationFromImage(imageUris[index], hints));
  }

  return results;
};

export const extractTextFromImages = async (
  imageUris: string[],
  hints?: OcrHints,
  onProgress?: (current: number, total: number) => void
): Promise<string> => {
  const results = await extractConversationsFromImages(imageUris, hints, onProgress);
  return results
    .map((result, index) => `--- Ekran ${index + 1} ---\n${result.text.trim()}`)
    .join('\n\n');
};
