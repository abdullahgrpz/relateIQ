import { translate } from '@/services/i18n';
import type { AnalysisMode, AnalysisReport, Platform } from '@/store/useRelateStore';

interface TeaserOptions {
    mode: AnalysisMode;
    platform: Platform;
    userName?: string;
    otherPartyName?: string;
    localePreference?: string | null;
}

export interface OcrTeaserPreview {
    kind: 'ocr_teaser';
    summary: string;
    imageCount: number;
    detectedLanguage: string;
    ocrConfidence: number;
    promptVersion: string;
}

export interface AudioTranscriptionTeaser {
    kind: 'audio_teaser';
    summary: string;
    durationSeconds: number;
    detectedLanguage: string;
    transcriptionConfidence: number;
    promptVersion: string;
}

const generateId = () => Math.random().toString(36).slice(2, 9);

const safeTranslate = (
    key: string,
    localePreference?: string | null,
    params?: Record<string, string | number>
): string => translate(key, (localePreference ?? 'system') as any, params);

const buildLockedLabel = (localePreference?: string | null): string =>
    safeTranslate('teaser.locked.label', localePreference);

const buildLockedValue = (localePreference?: string | null): string =>
    safeTranslate('teaser.locked.value', localePreference);

const countSpeakerMentions = (text: string, userName?: string, otherPartyName?: string) => {
    const lines = text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

    let youCount = 0;
    let themCount = 0;

    const normalizedUser = userName?.trim().toLocaleLowerCase('tr-TR');
    const normalizedOther = otherPartyName?.trim().toLocaleLowerCase('tr-TR');

    lines.forEach((line) => {
        const label = line.split(':')[0]?.trim().toLocaleLowerCase('tr-TR');
        if (!label) return;

        if (label === 'ben' || label === 'me' || label === 'you' || (normalizedUser && label === normalizedUser)) {
            youCount += 1;
            return;
        }

        if (
            label === 'karşı taraf' ||
            label === 'karsi taraf' ||
            label === 'other party' ||
            label === 'them' ||
            (normalizedOther && label === normalizedOther)
        ) {
            themCount += 1;
        }
    });

    return { youCount, themCount, blockCount: lines.length };
};

const createBaseTeaser = (options: TeaserOptions, summary: string): AnalysisReport => {
    const lockedValue = buildLockedValue(options.localePreference);

    return {
        id: `teaser-${generateId()}`,
        createdAt: new Date().toISOString(),
        platform: options.platform,
        mode: options.mode,
        riskScore: -1,
        summary,
        youPercent: 50,
        themPercent: 50,
        disputeReason: safeTranslate('teaser.locked.reason', options.localePreference),
        keyInsights: [
            safeTranslate('teaser.locked.insight1', options.localePreference),
            safeTranslate('teaser.locked.insight2', options.localePreference),
        ],
        triggerPoints: [safeTranslate('teaser.locked.trigger', options.localePreference)],
        emotionSignals: [
            {
                label: safeTranslate('teaser.locked.emotion', options.localePreference),
                value: 0,
                color: '#9D4EDD',
                icon: 'pulse',
            },
        ],
        manipulationFlags: [],
        stressLevel: 0,
        frustrationLevel: 0,
        dualPerspective: {
            yours: lockedValue,
            theirs: lockedValue,
        },
        analysisConfidence: 0,
        speakerConfidence: 0,
        evidenceHighlights: [],
        replies: [
            { tone: 'soft', label: safeTranslate('teaser.reply.soft', options.localePreference), message: lockedValue, icon: 'heart-outline' },
            { tone: 'balanced', label: safeTranslate('teaser.reply.balanced', options.localePreference), message: lockedValue, icon: 'swap-horizontal' },
            { tone: 'strong', label: safeTranslate('teaser.reply.strong', options.localePreference), message: lockedValue, icon: 'shield' },
        ],
        dayPlan: [],
        extractedActions: [],
        promptVersion: 'teaser:v1',
        detectedLanguage: 'unknown',
        outputLanguage: safeTranslate('teaser.outputLanguage', options.localePreference),
        languageConfidence: 0,
    };
};

export const generateTextTeaser = (text: string, options: TeaserOptions): AnalysisReport => {
    const lineCount = text.split('\n').filter((line) => line.trim().length > 0).length;
    const wordCount = text.split(/\s+/).filter((word) => word.length > 0).length;
    const { youCount, themCount, blockCount } = countSpeakerMentions(text, options.userName, options.otherPartyName);

    let summary = safeTranslate('teaser.text.summary', options.localePreference, {
        lineCount,
        wordCount,
        blockCount,
    });

    if (youCount > 0 || themCount > 0) {
        const total = Math.max(youCount + themCount, 1);
        const youPercent = Math.round((youCount / total) * 100);
        summary += ` ${safeTranslate('teaser.text.share', options.localePreference, { youPercent })}`;
    }

    summary += ` ${safeTranslate('teaser.text.unlock', options.localePreference)}`;

    const report = createBaseTeaser(options, summary);

    if (youCount > 0 || themCount > 0) {
        const total = Math.max(youCount + themCount, 1);
        report.youPercent = Math.round((youCount / total) * 100);
        report.themPercent = 100 - report.youPercent;
    }

    return report;
};

export const generateImageTeaser = (imageCount: number, options: TeaserOptions): OcrTeaserPreview => ({
    kind: 'ocr_teaser',
    summary: safeTranslate('teaser.image.summary', options.localePreference, { imageCount }),
    imageCount,
    detectedLanguage: 'unknown',
    ocrConfidence: 0,
    promptVersion: 'teaser:ocr:v1',
});

export const generateAudioTeaser = (
    durationMillis: number | undefined,
    options: TeaserOptions
): AudioTranscriptionTeaser => {
    const durationSeconds = durationMillis ? Math.max(0, Math.round(durationMillis / 1000)) : 0;
    return {
        kind: 'audio_teaser',
        summary: safeTranslate('teaser.audio.summary', options.localePreference, { durationSeconds }),
        durationSeconds,
        detectedLanguage: 'unknown',
        transcriptionConfidence: 0,
        promptVersion: 'teaser:audio:v1',
    };
};
