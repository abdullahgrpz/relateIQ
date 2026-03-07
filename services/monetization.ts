export type MonetizationFeature =
    | 'full_analysis'
    | 'evidence_board'
    | 'reply_suggestions'
    | 'guided_repair'
    | 'pattern_memory'
    | 'report_chat'
    | 'roleplay'
    | 'audio_transcription'
    | 'advanced_ocr'
    | 'share_artifacts'
    | 'regenerate_report';

export type FeatureAccessLevel = 'free' | 'teaser_only' | 'one_time_trial' | 'premium_only';

export interface MonetizationPolicy {
    level: FeatureAccessLevel;
    titleKey: string;
}

export interface PendingActionRef {
    feature: MonetizationFeature;
    sourceRoute?: string;
    sessionId?: string;
    draftRef?: string;
    reportId?: string;
}

export const FEATURE_POLICIES: Record<MonetizationFeature, MonetizationPolicy> = {
    full_analysis: {
        level: 'teaser_only',
        titleKey: 'premium.feature.fullAnalysis',
    },
    evidence_board: {
        level: 'premium_only',
        titleKey: 'premium.feature.evidenceBoard',
    },
    reply_suggestions: {
        level: 'premium_only',
        titleKey: 'premium.feature.replySuggestions',
    },
    guided_repair: {
        level: 'premium_only',
        titleKey: 'premium.feature.guidedRepair',
    },
    pattern_memory: {
        level: 'premium_only',
        titleKey: 'premium.feature.patternMemory',
    },
    report_chat: {
        level: 'premium_only',
        titleKey: 'premium.feature.reportChat',
    },
    roleplay: {
        level: 'premium_only',
        titleKey: 'premium.feature.roleplay',
    },
    audio_transcription: {
        level: 'premium_only',
        titleKey: 'premium.feature.audioTranscription',
    },
    advanced_ocr: {
        level: 'one_time_trial',
        titleKey: 'premium.feature.advancedOcr',
    },
    share_artifacts: {
        level: 'premium_only',
        titleKey: 'premium.feature.shareArtifacts',
    },
    regenerate_report: {
        level: 'premium_only',
        titleKey: 'premium.feature.regenerateReport',
    },
};

export const isPremiumStatusActive = (status: string | null | undefined): boolean =>
    status === 'active' || status === 'grace';

export const hasPremiumAccess = (options: {
    quotaIsPremium?: boolean;
    entitlementStatus?: string | null;
    testPremiumOverride?: boolean;
}): boolean =>
    Boolean(options.testPremiumOverride || options.quotaIsPremium || isPremiumStatusActive(options.entitlementStatus));

export const getFeaturePolicy = (feature: MonetizationFeature): MonetizationPolicy => FEATURE_POLICIES[feature];

export const getClientFeatureAccessState = (
    feature: MonetizationFeature,
    options: { isPremium: boolean; hasTrialQuota?: boolean }
): 'allowed' | 'teaser' | 'locked' => {
    const policy = getFeaturePolicy(feature);
    if (options.isPremium) return 'allowed';

    switch (policy.level) {
        case 'free':
            return 'allowed';
        case 'teaser_only':
            return 'teaser';
        case 'one_time_trial':
            return options.hasTrialQuota ? 'allowed' : 'teaser';
        case 'premium_only':
        default:
            return 'locked';
    }
};

export const isFeatureLockedForFreeUser = (feature: MonetizationFeature, isPremium: boolean): boolean =>
    getFeaturePolicy(feature).level === 'premium_only' && !isPremium;
