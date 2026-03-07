import Constants from 'expo-constants';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Platform } from 'react-native';

import { ensureAnonymousFirebaseUser, getFirebaseRuntime, getMissingFirebaseEnvKeys, isFirebaseConfigured } from '@/services/firebase';
import { getInstallationId } from '@/services/installations';
import { hasPremiumAccess } from '@/services/monetization';
import { type AnalysisMode, type Platform as ChatPlatform, useRelateStore } from '@/store/useRelateStore';

const CLOUD_SYNC_DEBOUNCE_MS = 1500;

type MetadataSnapshot = {
    hasSeenOnboarding: boolean;
    isPremium: boolean;
    testPremiumOverride: boolean;
    isPrivateMode: boolean;
    isCloudSyncEnabled: boolean;
    dailyLimit: number;
    usedToday: number;
    lastResetDate: string;
    analysisCount: number;
    profileCount: number;
    relationshipProfileCount: number;
    businessProfileCount: number;
    invitedCount: number;
    bonusAnalyses: number;
    lastMode: AnalysisMode | null;
    lastPlatform: ChatPlatform | null;
    hasCurrentReport: boolean;
    lastAnalysisAt: string | null;
};

let hasWarnedMissingConfig = false;
let hasInitializedCloudSync = false;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSync: Promise<void> = Promise.resolve();
let lastSyncedKey: string | null = null;
let unsubscribeStore: (() => void) | null = null;

const buildMetadataSnapshot = (): MetadataSnapshot => {
    const state = useRelateStore.getState();
    const relationshipProfileCount = state.profiles.filter((profile) => profile.type === 'relationship').length;
    const businessProfileCount = state.profiles.filter((profile) => profile.type === 'business').length;
    const mostRecentReport = state.analysisHistory[0] ?? state.currentReport;
    const privateMode = state.isPrivateMode;

    return {
        hasSeenOnboarding: state.hasSeenOnboarding,
        isPremium: hasPremiumAccess({
            quotaIsPremium: state.quota.isPremium,
            entitlementStatus: state.premiumEntitlementStatus,
            testPremiumOverride: state.isTestPremiumOverrideEnabled,
        }),
        testPremiumOverride: state.isTestPremiumOverrideEnabled,
        isPrivateMode: privateMode,
        isCloudSyncEnabled: state.isCloudSyncEnabled,
        dailyLimit: state.quota.dailyLimit,
        usedToday: state.quota.usedToday,
        lastResetDate: state.quota.lastResetDate,
        analysisCount: state.analysisHistory.length,
        profileCount: state.profiles.length,
        relationshipProfileCount,
        businessProfileCount,
        invitedCount: state.referral.invitedCount,
        bonusAnalyses: state.referral.bonusAnalyses,
        lastMode: privateMode ? null : state.analysisMode,
        lastPlatform: privateMode ? null : state.platform,
        hasCurrentReport: privateMode ? false : Boolean(state.currentReport),
        lastAnalysisAt: privateMode ? null : mostRecentReport?.createdAt ?? null,
    };
};

const isCloudSyncEnabled = (): boolean => useRelateStore.getState().isCloudSyncEnabled;

const warnMissingFirebaseConfig = (): void => {
    if (hasWarnedMissingConfig) return;
    const missingKeys = getMissingFirebaseEnvKeys();
    if (missingKeys.length === 0) return;

    console.log(
        `[RelateIQ] Firebase metadata sync pasif. Eksik env: ${missingKeys.join(', ')}`
    );
    hasWarnedMissingConfig = true;
};

const getAppVersion = (): string =>
    Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? 'dev';

const buildSyncKey = (snapshot: MetadataSnapshot): string => JSON.stringify(snapshot);

const pushMetadataSnapshot = async (reason: string, force = false): Promise<void> => {
    if (!isFirebaseConfigured()) {
        warnMissingFirebaseConfig();
        return;
    }
    if (!isCloudSyncEnabled()) return;

    const runtime = getFirebaseRuntime();
    if (!runtime) return;

    const user = await ensureAnonymousFirebaseUser();
    if (!user) return;

    const snapshot = buildMetadataSnapshot();
    const syncKey = buildSyncKey(snapshot);

    if (!force && syncKey === lastSyncedKey) {
        return;
    }

    const installationId = await getInstallationId();
    const appVersion = getAppVersion();
    const userRef = doc(runtime.db, 'users', user.uid);
    const deviceRef = doc(runtime.db, 'users', user.uid, 'devices', installationId);

    await Promise.all([
        setDoc(
            userRef,
            {
                uid: user.uid,
                metadataVersion: 1,
                onboardingCompleted: snapshot.hasSeenOnboarding,
                isPremium: snapshot.isPremium,
                testPremiumOverride: snapshot.testPremiumOverride,
                privateModeEnabled: snapshot.isPrivateMode,
                metadataSyncEnabled: snapshot.isCloudSyncEnabled,
                usage: {
                    dailyLimit: snapshot.dailyLimit,
                    usedToday: snapshot.usedToday,
                    lastResetDate: snapshot.lastResetDate,
                },
                counts: {
                    analysisCount: snapshot.analysisCount,
                    profileCount: snapshot.profileCount,
                    relationshipProfileCount: snapshot.relationshipProfileCount,
                    businessProfileCount: snapshot.businessProfileCount,
                },
                referral: {
                    invitedCount: snapshot.invitedCount,
                    bonusAnalyses: snapshot.bonusAnalyses,
                },
                lastMode: snapshot.lastMode,
                lastPlatform: snapshot.lastPlatform,
                hasCurrentReport: snapshot.hasCurrentReport,
                lastAnalysisAt: snapshot.lastAnalysisAt,
                updatedAt: serverTimestamp(),
            },
            { merge: true }
        ),
        setDoc(
            deviceRef,
            {
                installationId,
                platform: Platform.OS,
                osVersion: String(Platform.Version),
                appVersion,
                buildVersion: Constants.nativeBuildVersion ?? null,
                appOwnership: Constants.appOwnership ?? 'unknown',
                executionEnvironment: String(Constants.executionEnvironment ?? 'unknown'),
                lastSyncReason: reason,
                lastActiveAt: serverTimestamp(),
            },
            { merge: true }
        ),
    ]);

    lastSyncedKey = syncKey;
};

const enqueueSync = (reason: string, force = false): Promise<void> => {
    pendingSync = pendingSync
        .catch(() => undefined)
        .then(() => pushMetadataSnapshot(reason, force))
        .catch((error: any) => {
            console.warn('[RelateIQ] Firebase metadata sync failed:', error?.message ?? error);
        });

    return pendingSync;
};

export const initializeCloudSync = async (): Promise<void> => {
    if (hasInitializedCloudSync) return;
    if (!isFirebaseConfigured()) {
        warnMissingFirebaseConfig();
        return;
    }

    if (isCloudSyncEnabled()) {
        await enqueueSync('bootstrap', true);
    }

    unsubscribeStore = useRelateStore.subscribe(() => {
        scheduleCloudSync('state_change');
    });

    hasInitializedCloudSync = true;
};

export const scheduleCloudSync = (reason = 'state_change'): void => {
    if (!isFirebaseConfigured()) {
        warnMissingFirebaseConfig();
        return;
    }
    if (!isCloudSyncEnabled()) return;

    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
        syncTimer = null;
        void enqueueSync(reason);
    }, CLOUD_SYNC_DEBOUNCE_MS);
};

export const flushCloudSync = async (reason = 'manual'): Promise<void> => {
    if (!isCloudSyncEnabled()) return;

    if (syncTimer) {
        clearTimeout(syncTimer);
        syncTimer = null;
    }

    await enqueueSync(reason, true);
};

export const stopCloudSync = (): void => {
    if (syncTimer) {
        clearTimeout(syncTimer);
        syncTimer = null;
    }

    unsubscribeStore?.();
    unsubscribeStore = null;
    hasInitializedCloudSync = false;
};
