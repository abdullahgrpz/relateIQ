import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { getPublicEnv } from '@/utils/env';

export type LegalLinkKind = 'privacy' | 'terms';
export type BillingConfigurationStatus =
    | 'ready'
    | 'unsupported_runtime'
    | 'unsupported_platform'
    | 'missing_api_key'
    | 'missing_entitlement';

const BILLING_REASON_KEYS: Record<Exclude<BillingConfigurationStatus, 'ready'>, string> = {
    unsupported_runtime: 'paywall.reason.unsupportedRuntime',
    unsupported_platform: 'paywall.reason.unsupportedPlatform',
    missing_api_key: 'paywall.reason.missingApiKey',
    missing_entitlement: 'paywall.reason.missingEntitlement',
};

type RevenueCatConfig = {
    apiKey: string | null;
    entitlementId: string | null;
    offeringId: string | null;
    placementId: string | null;
};

const legalLinks = {
    privacy: getPublicEnv('EXPO_PUBLIC_PRIVACY_POLICY_URL'),
    terms: getPublicEnv('EXPO_PUBLIC_TERMS_URL'),
} satisfies Record<LegalLinkKind, string | null>;

export const getLegalLinks = (): Record<LegalLinkKind, string | null> => ({
    privacy: legalLinks.privacy,
    terms: legalLinks.terms,
});

export const getLegalLink = (kind: LegalLinkKind): string | null => legalLinks[kind];

export const hasLegalLink = (kind: LegalLinkKind): boolean => Boolean(getLegalLink(kind));

export const getRevenueCatConfig = (): RevenueCatConfig => {
    const apiKey =
        Platform.OS === 'android'
            ? getPublicEnv('EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY')
            : Platform.OS === 'ios'
                ? getPublicEnv('EXPO_PUBLIC_REVENUECAT_IOS_API_KEY')
                : null;

    return {
        apiKey,
        entitlementId: getPublicEnv('EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID'),
        offeringId: getPublicEnv('EXPO_PUBLIC_REVENUECAT_OFFERING_ID'),
        placementId: getPublicEnv('EXPO_PUBLIC_REVENUECAT_PLACEMENT_ID'),
    };
};

export const getBillingConfigurationStatus = (): BillingConfigurationStatus => {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
        return 'unsupported_platform';
    }

    if (Constants.appOwnership === 'expo') {
        return 'unsupported_runtime';
    }

    const config = getRevenueCatConfig();
    if (!config.apiKey) {
        return 'missing_api_key';
    }

    if (!config.entitlementId) {
        return 'missing_entitlement';
    }

    return 'ready';
};

export const isBillingConfigured = (): boolean => getBillingConfigurationStatus() === 'ready';

export const getBillingUnavailableReasonKey = (
    status: BillingConfigurationStatus = getBillingConfigurationStatus()
): string => {
    if (status === 'ready') {
        return '';
    }

    return BILLING_REASON_KEYS[status];
};

export const getBillingUnavailableReason = (): string => {
    switch (getBillingConfigurationStatus()) {
        case 'unsupported_runtime':
            return 'Expo Go içinde mağaza satın alımı çalışmaz. Paywall için dev build veya mağaza buildi kullanın.';
        case 'unsupported_platform':
            return 'Bu platformda mağaza satın alımı desteklenmiyor.';
        case 'missing_api_key':
            return 'RevenueCat API anahtarı eksik. Faturalandırma henüz yapılandırılmadı.';
        case 'missing_entitlement':
            return 'RevenueCat entitlement tanımı eksik. Premium erişim bağlanmadı.';
        case 'ready':
        default:
            return '';
    }
};
