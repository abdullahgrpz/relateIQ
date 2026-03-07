import { ensureAnonymousFirebaseUser } from '@/services/firebase';
import { buildBackendServiceError, isPremiumGateError } from '@/services/backendErrors';
import { translate } from '@/services/i18n';
import { getClientFeatureAccessState, hasPremiumAccess } from '@/services/monetization';
import { useRelateStore } from '@/store/useRelateStore';
import { getPublicEnv } from '@/utils/env';
import { Audio } from 'expo-av';
import * as DocumentPicker from 'expo-document-picker';

const AUDIO_URL = getPublicEnv('EXPO_PUBLIC_AUDIO_URL');
const BACKEND_BASE_URL = getPublicEnv('EXPO_PUBLIC_BACKEND_URL');
const BACKEND_URL = AUDIO_URL ?? (BACKEND_BASE_URL ? `${BACKEND_BASE_URL}/transcribeAudio` : null);

type PickedAudio = {
  uri: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  durationMillis?: number;
};

interface AudioTranscriptionSuccess {
  kind: 'transcription';
  transcript: string;
  detectedLanguage: string;
  transcriptionConfidence: number;
  promptVersion?: string;
}

export type AudioTranscriptionResult = AudioTranscriptionSuccess;

export const pickAudioFile = async (): Promise<PickedAudio | null> => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['audio/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets?.[0]) return null;

  const file = result.assets[0];
  const durationMillis = await getAudioDurationMillis(file.uri);
  return {
    uri: file.uri,
    name: file.name ?? `audio-${Date.now()}.m4a`,
    mimeType: file.mimeType ?? 'audio/m4a',
    sizeBytes: typeof file.size === 'number' ? file.size : undefined,
    durationMillis,
  };
};

export const transcribeAudio = async (file: PickedAudio, languageHint?: string): Promise<AudioTranscriptionResult> => {
  const state = useRelateStore.getState();
  const accessState = getClientFeatureAccessState('audio_transcription', {
    isPremium: hasPremiumAccess({
      quotaIsPremium: state.quota.isPremium,
      entitlementStatus: state.premiumEntitlementStatus,
      testPremiumOverride: state.isTestPremiumOverrideEnabled,
    }),
    hasTrialQuota: state.checkQuota(),
  });

  if (accessState !== 'allowed') {
    throw new Error(translate('uploadWs.audio.locked', state.appLocale as any));
  }

  if (!BACKEND_URL) {
    throw new Error('Ses çözümleme servisi yapılandırılmamış. Güvenli backend URL gerekli.');
  }

  const FileSystem = await import('expo-file-system/legacy');
  const audioBase64 = await FileSystem.readAsStringAsync(file.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  let token = '';
  const user = await ensureAnonymousFirebaseUser();
  if (user) {
    try {
      token = await user.getIdToken();
    } catch {
      // ignore
    }
  }

  const backendResponse = await fetch(BACKEND_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      audioBase64,
      mimeType: file.mimeType,
      fileName: file.name,
      languageHint,
    }),
  });

  if (!backendResponse.ok) {
    const raw = await backendResponse.text().catch(() => '');
    const error = buildBackendServiceError(backendResponse.status, raw, 'Ses çözümleme');
    if (isPremiumGateError(error) && error.code === 'insufficient_quota') {
      throw new Error(translate('uploadWs.audio.locked', state.appLocale as any));
    }
    throw error;
  }

  const payload = await backendResponse.json();
  const transcript = typeof payload?.transcript === 'string'
    ? payload.transcript.trim()
    : typeof payload?.text === 'string'
      ? payload.text.trim()
      : '';

  if (!transcript) {
    throw new Error('Ses dosyasından metin çıkarılamadı');
  }

  return {
    kind: 'transcription',
    transcript,
    detectedLanguage: typeof payload?.detectedLanguage === 'string' && payload.detectedLanguage.trim() ? payload.detectedLanguage.trim() : 'en',
    transcriptionConfidence: Number.isFinite(Number(payload?.transcriptionConfidence))
      ? Math.max(0, Math.min(100, Math.round(Number(payload.transcriptionConfidence))))
      : 70,
    promptVersion: typeof payload?.promptVersion === 'string' ? payload.promptVersion : undefined,
  };
};

export const transcribeAudioFile = async (file: PickedAudio, languageHint?: string): Promise<string> => {
  const result = await transcribeAudio(file, languageHint);
  return result.transcript;
};

const getAudioDurationMillis = async (uri: string): Promise<number | undefined> => {
  let sound: Audio.Sound | null = null;
  try {
    const created = await Audio.Sound.createAsync(
      { uri },
      { shouldPlay: false },
      undefined,
      false
    );
    sound = created.sound;
    const status = created.status;
    if (status.isLoaded && typeof status.durationMillis === 'number') {
      return status.durationMillis;
    }
    return undefined;
  } catch {
    return undefined;
  } finally {
    if (sound) {
      try {
        await sound.unloadAsync();
      } catch {
        // ignore unload errors
      }
    }
  }
};
