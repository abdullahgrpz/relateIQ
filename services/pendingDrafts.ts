type OcrDraft = {
    kind: 'ocr_images';
    imageUris: string[];
    hints?: {
        platform?: 'whatsapp' | 'telegram' | 'sms' | 'email';
        userName?: string;
        otherPartyName?: string;
    };
};

type AudioDraft = {
    kind: 'audio_file';
    file: {
        uri: string;
        name: string;
        mimeType: string;
        sizeBytes?: number;
        durationMillis?: number;
    };
    languageHint?: string;
};

export type PendingDraftPayload = OcrDraft | AudioDraft;

const pendingDraftCache = new Map<string, PendingDraftPayload>();

const generateDraftRef = () => `draft-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const cachePendingDraft = (payload: PendingDraftPayload): string => {
    const draftRef = generateDraftRef();
    pendingDraftCache.set(draftRef, payload);
    return draftRef;
};

export const getPendingDraft = (draftRef?: string | null): PendingDraftPayload | null => {
    if (!draftRef) return null;
    return pendingDraftCache.get(draftRef) ?? null;
};

export const consumePendingDraft = (draftRef?: string | null): PendingDraftPayload | null => {
    if (!draftRef) return null;
    const payload = pendingDraftCache.get(draftRef) ?? null;
    if (payload) {
        pendingDraftCache.delete(draftRef);
    }
    return payload;
};

export const clearPendingDraft = (draftRef?: string | null): void => {
    if (!draftRef) return;
    pendingDraftCache.delete(draftRef);
};
