import {
    GuidedRepairSession,
    GuidedRepairSourceStep,
    buildGuidedRepairSession,
    toNotificationSteps,
    setGuidedRepairPaused as updateGuidedRepairPaused,
    setGuidedRepairReminders as updateGuidedRepairReminders,
    toggleGuidedRepairStep as updateGuidedRepairStep,
} from '@/utils/guidedRepair';
import { isPremiumGateError } from '@/services/backendErrors';
import {
    getClientFeatureAccessState,
    hasPremiumAccess,
    isPremiumStatusActive,
    type PendingActionRef,
} from '@/services/monetization';
import type { CheckInMood, DailyCheckInEntry } from '@/utils/retention';
import { AppStorage } from '@/utils/storage';
import { getWorkingConversationWindow } from '@/utils/conversation';
import { router } from 'expo-router';
import { create } from 'zustand';

export type AnalysisMode = 'relationship' | 'business';
export type AnalysisDepth = 'tarafsiz' | 'detailed' | 'psychology';
export type Platform = 'whatsapp' | 'telegram' | 'sms' | 'email';
export type ReplyTone = 'soft' | 'balanced' | 'strong';
export type PremiumEntitlementStatus = 'inactive' | 'active' | 'grace' | 'unknown';

export interface SharedImportNotice {
    source: 'whatsapp_share';
    fileName: string;
    importedAt: string;
    status: 'processing' | 'ready' | 'unreadable';
}

export interface ManipulationFlag {
    type: string;
    label: string;
    description: string;
    severity: number;
    evidence: string;
}

export interface EvidenceHighlight {
    id: string;
    quote: string;
    insight: string;
    speaker: 'you' | 'them' | 'unknown';
    confidence: number;
}

export interface EmotionSignal {
    label: string;
    value: number;
    color: string;
    icon: string;
}

export interface DayPlanItem {
    day: number;
    title: string;
    description: string;
    status: 'completed' | 'current' | 'upcoming' | 'final';
    hasMessage: boolean;
    messageType?: 'chat' | 'mail' | 'call';
}

export interface ExtractedAction {
    id: string;
    type: 'meeting' | 'deadline' | 'todo' | 'promise';
    title: string;
    date?: string;
    description?: string;
    confidenceScore: number;
}

export interface ReplyOption {
    tone: ReplyTone;
    label: string;
    message: string;
    icon: string;
}

export interface AnalysisContextSnapshot {
    depth: AnalysisDepth;
    userName?: string;
    otherPartyName?: string;
    customerCompany?: string;
    businessGoal?: string;
    businessContext?: string;
    appLocale?: string;
    targetLanguageMode?: 'same_as_input' | 'app_locale' | 'custom';
    customLanguage?: string;
}

export interface AnalysisReport {
    id: string;
    createdAt: string;
    platform: Platform;
    mode: AnalysisMode;
    riskScore: number;
    summary: string;
    youPercent: number;
    themPercent: number;
    disputeReason: string;
    keyInsights: string[];
    triggerPoints: string[];
    emotionSignals: EmotionSignal[];
    manipulationFlags: ManipulationFlag[];
    replies: ReplyOption[];
    dayPlan: DayPlanItem[];
    stressLevel: number;
    frustrationLevel: number;
    dualPerspective: { yours: string; theirs: string };
    analysisConfidence: number;
    speakerConfidence: number;
    evidenceHighlights: EvidenceHighlight[];
    profileId?: string;
    extractedActions?: ExtractedAction[];
    detectedLanguage?: string;
    outputLanguage?: string;
    languageConfidence?: number;
    promptVersion?: string;
    sourceText?: string;
    analysisContext?: AnalysisContextSnapshot;
}

export interface CrmTask extends ExtractedAction {
    isCompleted?: boolean;
}

export interface UserProfile {
    id: string;
    name: string;
    type: 'relationship' | 'business';
    avatar?: string;
    icon?: string;
    color?: string;
    lastAnalysis?: string;
    lastContactAt?: string;
    riskScore?: number;
    analysisCount: number;
    notes?: string;
    createdAt?: string;
    tasks?: CrmTask[]; // Newly extracted tasks
    businessType?: string;
    trustLevel?: number;
    // CRM fields
    mood?: 'angry' | 'neutral' | 'happy' | 'frustrated';
    issueStatus?: 'open' | 'resolved' | 'pending';
    stage?: 'lead' | 'meeting' | 'proposal' | 'negotiation' | 'won' | 'lost';
    lastIssue?: string;
    nextAction?: string;
    expectedValue?: number;
    closeProbability?: number;
    phone?: string;
    email?: string;
}

interface QuotaState {
    dailyLimit: number;
    usedToday: number;
    lastResetDate: string;
    isPremium: boolean;
}

interface ReferralState {
    myCode: string;
    invitedCount: number;
    bonusAnalyses: number;
}

const FREE_DAILY_LIMIT = 1;

interface RelateState {
    // Upload
    platform: Platform;
    analysisMode: AnalysisMode;
    analysisDepth: AnalysisDepth;
    conversationText: string;
    isPrivateMode: boolean;
    isCloudSyncEnabled: boolean;
    isAppLockEnabled: boolean;
    appLocale: string;
    userName: string;
    otherPartyName: string;
    customerCompany: string;
    businessGoal: string;
    businessContext: string;

    // Analysis
    isAnalyzing: boolean;
    isTeaserMode: boolean;
    currentReport: AnalysisReport | null;
    analysisProgress: number;
    analysisError: string | null;

    // History
    analysisHistory: AnalysisReport[];
    profiles: UserProfile[];
    selectedProfileId: string | null;
    guidedRepairSessions: Record<string, GuidedRepairSession>;
    dailyCheckIns: DailyCheckInEntry[];

    // Quota
    quota: QuotaState;
    premiumEntitlementStatus: PremiumEntitlementStatus;
    premiumLastSyncedAt: string | null;
    isTestPremiumOverrideEnabled: boolean;
    sharedImportNotice: SharedImportNotice | null;

    // Onboarding
    hasSeenOnboarding: boolean;

    // UI
    showQuotaModal: boolean;

    // Referral
    referral: ReferralState;

    // Monetization Resume
    pendingAction: PendingActionRef | null;

    // Actions
    setPlatform: (p: Platform) => void;
    setAnalysisMode: (m: AnalysisMode) => void;
    setAnalysisDepth: (d: AnalysisDepth) => void;
    setConversationText: (t: string) => void;
    setIsPrivateMode: (v: boolean) => void;
    setCloudSyncEnabled: (v: boolean) => void;
    setAppLockEnabled: (v: boolean) => void;
    setAppLocale: (locale: string) => void;
    setSharedImportNotice: (notice: SharedImportNotice | null) => void;
    clearSharedImportNotice: () => void;
    setUserName: (n: string) => void;
    setOtherPartyName: (n: string) => void;
    setCustomerCompany: (c: string) => void;
    setBusinessGoal: (g: string) => void;
    setBusinessContext: (c: string) => void;
    clearWorkspaceDraft: (mode: AnalysisMode) => void;
    startAnalysis: () => void;
    startTeaserAnalysis: () => void;
    setReport: (r: AnalysisReport) => void;
    resetAnalysis: () => void;
    clearAnalysisError: () => void;
    completeOnboarding: () => void;

    // Monetization Actions
    setPendingAction: (action: PendingActionRef | null) => void;
    resumePendingAction: () => void;

    // Profile actions
    addProfile: (p: UserProfile) => void;
    removeProfile: (id: string) => void;
    updateProfile: (id: string, patch: Partial<UserProfile>) => void;
    setSelectedProfile: (id: string | null) => void;
    ensureGuidedRepairSession: (reportId: string, dayPlan: GuidedRepairSourceStep[]) => void;
    toggleGuidedRepairStep: (reportId: string, day: number) => void;
    setGuidedRepairPaused: (reportId: string, paused: boolean) => void;
    setGuidedRepairReminders: (reportId: string, enabled: boolean) => Promise<void>;
    getGuidedRepairSession: (reportId: string) => GuidedRepairSession | null;

    // Quota actions
    checkQuota: () => boolean;
    resetQuotaIfNewDay: () => void;
    setPremium: (v: boolean) => void;
    setPremiumEntitlementStatus: (status: PremiumEntitlementStatus, syncedAt?: string | null) => void;
    setTestPremiumOverrideEnabled: (enabled: boolean) => void;
    setShowQuotaModal: (v: boolean) => void;

    // Persistence
    loadFromStorage: () => Promise<void>;
    saveToStorage: () => Promise<void>;
    resetAppState: () => Promise<void>;

    // Referral
    applyReferralBonus: () => void;
    getReportById: (id: string) => AnalysisReport | null;
    upsertDailyCheckIn: (mood: CheckInMood, note?: string) => void;
    replaceReport: (previousId: string, report: AnalysisReport) => void;
}

const STORAGE_KEY = '@relateiq_state';

const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
const getToday = () => new Date().toISOString().split('T')[0];
const generateReferralCode = () => 'RIQ-' + Math.random().toString(36).substr(2, 6).toUpperCase();
const createDefaultQuota = (): QuotaState => ({
    dailyLimit: FREE_DAILY_LIMIT,
    usedToday: 0,
    lastResetDate: getToday(),
    isPremium: false,
});

const applyEntitlementStatusToQuota = (
    status: PremiumEntitlementStatus,
    quota: QuotaState
): QuotaState => {
    if (status === 'unknown') return quota;

    const isPremium = isPremiumStatusActive(status);
    return {
        ...quota,
        isPremium,
        dailyLimit: isPremium ? 999 : FREE_DAILY_LIMIT,
    };
};

const createDefaultReferral = (): ReferralState => ({
    myCode: generateReferralCode(),
    invitedCount: 0,
    bonusAnalyses: 0,
});

export const useRelateStore = create<RelateState>((set, get) => ({
    platform: 'whatsapp',
    analysisMode: 'relationship',
    analysisDepth: 'detailed',
    conversationText: '',
    isPrivateMode: false,
    isCloudSyncEnabled: true,
    isAppLockEnabled: false,
    appLocale: 'system',
    userName: '',
    otherPartyName: '',
    customerCompany: '',
    businessGoal: '',
    businessContext: '',
    isAnalyzing: false,
    isTeaserMode: false,
    currentReport: null,
    analysisProgress: 0,
    analysisError: null,
    analysisHistory: [],
    profiles: [],
    selectedProfileId: null,
    guidedRepairSessions: {},
    dailyCheckIns: [],
    quota: createDefaultQuota(),
    premiumEntitlementStatus: 'inactive',
    premiumLastSyncedAt: null,
    isTestPremiumOverrideEnabled: false,
    sharedImportNotice: null,
    hasSeenOnboarding: false,
    showQuotaModal: false,
    referral: createDefaultReferral(),
    pendingAction: null,
    setPendingAction: (action) => set({ pendingAction: action }),
    resumePendingAction: () => {
        const { pendingAction } = get();
        if (!pendingAction) return;

        if (pendingAction.feature === 'full_analysis') {
            set({ pendingAction: null });
            get().startAnalysis();
            return;
        }

        if (pendingAction.feature === 'roleplay' && pendingAction.reportId) {
            set({ pendingAction: null });
            router.push(`/roleplay?reportId=${pendingAction.reportId}` as any);
            return;
        }

        if (pendingAction.feature === 'pattern_memory') {
            set({ pendingAction: null });
            router.push('/patterns' as any);
            return;
        }

        if (pendingAction.feature === 'guided_repair') {
            set({ pendingAction: null });
            router.push('/plan' as any);
            return;
        }

        if (
            pendingAction.feature === 'report_chat' ||
            pendingAction.feature === 'share_artifacts' ||
            pendingAction.feature === 'evidence_board' ||
            pendingAction.feature === 'reply_suggestions'
        ) {
            set({ pendingAction: null });
            return;
        }
    },

    setPlatform: (p) => set({ platform: p }),
    setAnalysisMode: (m) => set({ analysisMode: m }),
    setAnalysisDepth: (d) => set({ analysisDepth: d }),
    setConversationText: (t) => set({ conversationText: t }),
    setIsPrivateMode: (v) => set({ isPrivateMode: v }),
    setCloudSyncEnabled: (v) => {
        set({ isCloudSyncEnabled: v });
        void get().saveToStorage();
    },
    setAppLockEnabled: (v) => {
        set({ isAppLockEnabled: v });
        void get().saveToStorage();
    },
    setAppLocale: (locale) => {
        set({ appLocale: locale });
        void get().saveToStorage();
    },
    setSharedImportNotice: (notice) => {
        set({ sharedImportNotice: notice });
        void get().saveToStorage();
    },
    clearSharedImportNotice: () => {
        set({ sharedImportNotice: null });
        void get().saveToStorage();
    },
    setUserName: (n) => set({ userName: n }),
    setOtherPartyName: (n) => set({ otherPartyName: n }),
    setCustomerCompany: (c) => set({ customerCompany: c }),
    setBusinessGoal: (g) => set({ businessGoal: g }),
    setBusinessContext: (c) => set({ businessContext: c }),
    clearWorkspaceDraft: (mode) => {
        set({
            platform: mode === 'business' ? 'email' : 'whatsapp',
            analysisMode: mode,
            analysisDepth: 'detailed',
            conversationText: '',
            userName: '',
            otherPartyName: '',
            customerCompany: '',
            businessGoal: '',
            businessContext: '',
            sharedImportNotice: null,
            currentReport: null,
            analysisError: null,
            analysisProgress: 0,
            isAnalyzing: false,
            isTeaserMode: false,
            showQuotaModal: false,
            pendingAction: null,
        });
        void get().saveToStorage();
    },

    startTeaserAnalysis: async () => {
        const initialState = get();
        const text = getWorkingConversationWindow(
            initialState.conversationText,
            initialState.userName,
            initialState.otherPartyName
        ).text.trim();
        if (!text) return;

        set({ isAnalyzing: true, analysisProgress: 0, isTeaserMode: true });

        const progressInterval = setInterval(() => {
            set((s) => ({ analysisProgress: Math.min(95, s.analysisProgress + 15) }));
        }, 300);

        try {
                const { generateTextTeaser } = await import('@/services/teaser');
                const report = generateTextTeaser(text, {
                mode: initialState.analysisMode,
                platform: initialState.platform,
                userName: initialState.userName || undefined,
                otherPartyName: initialState.otherPartyName || undefined,
                localePreference: initialState.appLocale,
            });

            setTimeout(() => {
                clearInterval(progressInterval);
                const currentState = get();
                const shouldConsumeFreeUsage =
                    !hasPremiumAccess({
                        quotaIsPremium: currentState.quota.isPremium,
                        entitlementStatus: currentState.premiumEntitlementStatus,
                        testPremiumOverride: currentState.isTestPremiumOverrideEnabled,
                    });
                const nextQuota = shouldConsumeFreeUsage
                    ? {
                        ...currentState.quota,
                        usedToday: Math.min(currentState.quota.dailyLimit, currentState.quota.usedToday + 1),
                    }
                    : currentState.quota;
                set({
                    isAnalyzing: false,
                    analysisProgress: 100,
                    currentReport: report,
                    isTeaserMode: true,
                    quota: nextQuota,
                    // We don't clear conversationText here yet, 
                    // user might want to buy premium and re-run
                });
                void get().saveToStorage();
            }, 1000);
        } catch (e) {
            clearInterval(progressInterval);
            set({ isAnalyzing: false, analysisError: 'Teaser generated failed.' });
        }
    },

    startAnalysis: () => {
        const initialState = get();
        const text = getWorkingConversationWindow(
            initialState.conversationText,
            initialState.userName,
            initialState.otherPartyName
        ).text.trim();

        if (!text || text.length <= 20) {
            set({
                isAnalyzing: false,
                analysisProgress: 0,
                isTeaserMode: false,
                currentReport: null,
                analysisError: 'Analiz başlatmak için en az 20 karakterlik gerçek konuşma metni gerekli.',
            });
            return;
        }

        set({ isAnalyzing: true, analysisProgress: 0, analysisError: null, isTeaserMode: false });

        // Check entitlement before expensive call
        const clientAccessState = getClientFeatureAccessState('full_analysis', {
            isPremium: hasPremiumAccess({
                quotaIsPremium: initialState.quota.isPremium,
                entitlementStatus: initialState.premiumEntitlementStatus,
                testPremiumOverride: initialState.isTestPremiumOverrideEnabled,
            }),
            hasTrialQuota: initialState.quota.usedToday < initialState.quota.dailyLimit,
        });

        if (clientAccessState !== 'allowed') {
            get().setPendingAction({ feature: 'full_analysis', sourceRoute: '/report' });
            void get().startTeaserAnalysis();
            return;
        }

        // Visual progress animation (runs independently of API call)
        const progressInterval = setInterval(() => {
            set((s) => {
                if (s.analysisProgress >= 90) return {}; // cap at 90% until API returns
                return { analysisProgress: s.analysisProgress + Math.random() * 12 };
            });
        }, 500);

        // Real AI API call
        const doAnalysis = async () => {
            try {
                const { analyzeConversation } = await import('@/services/ai');
                // Read FRESH text from store (not stale snapshot)
                const freshState = get();
                const freshText = getWorkingConversationWindow(
                    freshState.conversationText,
                    freshState.userName,
                    freshState.otherPartyName
                ).text.trim();

                console.log('[RelateIQ] Starting analysis, text length:', freshText?.length ?? 0);

                console.log('[RelateIQ] Calling analysis backend...');
                const report = await analyzeConversation({
                    text: freshText!,
                    platform: freshState.platform,
                    mode: freshState.analysisMode,
                    depth: freshState.analysisDepth,
                    userName: freshState.userName || undefined,
                    otherPartyName: freshState.otherPartyName || undefined,
                    customerCompany: freshState.customerCompany || undefined,
                    businessGoal: freshState.businessGoal || undefined,
                    businessContext: freshState.businessContext || undefined,
                    appLocale: freshState.appLocale,
                });
                console.log('[RelateIQ] Analysis returned. Risk:', report.riskScore);

                clearInterval(progressInterval);

                const currentState = get();
                const selectedProfileId = currentState.selectedProfileId ?? undefined;
                const shouldPersistHistory = !currentState.isPrivateMode;
                const reportWithProfile = selectedProfileId
                    ? { ...report, profileId: selectedProfileId }
                    : report;
                const newHistory = shouldPersistHistory
                    ? [reportWithProfile, ...currentState.analysisHistory].slice(0, 50)
                    : currentState.analysisHistory;
                let updatedProfiles = currentState.profiles;
                if (selectedProfileId && shouldPersistHistory) {
                    updatedProfiles = currentState.profiles.map((p) =>
                        p.id === selectedProfileId
                            ? {
                                ...p,
                                lastAnalysis: reportWithProfile.createdAt,
                                lastContactAt: reportWithProfile.createdAt,
                                riskScore: reportWithProfile.riskScore,
                                analysisCount: p.analysisCount + 1,
                            }
                            : p
                    );
                }
                const newQuota = { ...currentState.quota, usedToday: currentState.quota.usedToday + 1 };
                const nextRepairSession = buildGuidedRepairSession(reportWithProfile.id, reportWithProfile.dayPlan);

                set({
                    analysisProgress: 100,
                    isAnalyzing: false,
                    currentReport: reportWithProfile,
                    analysisError: null,
                    analysisHistory: newHistory,
                    profiles: updatedProfiles,
                    guidedRepairSessions: {
                        ...currentState.guidedRepairSessions,
                        [reportWithProfile.id]: nextRepairSession,
                    },
                    quota: newQuota,
                    conversationText: '', // Clear text after analysis
                    businessGoal: currentState.analysisMode === 'business' ? currentState.businessGoal : '',
                    businessContext: currentState.analysisMode === 'business' ? currentState.businessContext : '',
                });

                void get().saveToStorage();
            } catch (error: any) {
                console.warn('AI analysis failed:', error?.message);
                clearInterval(progressInterval);

                if (isPremiumGateError(error) && error.code === 'insufficient_quota') {
                    try {
                        const { generateTextTeaser } = await import('@/services/teaser');
                        const currentState = get();
                        const teaserReport = generateTextTeaser(getWorkingConversationWindow(
                            currentState.conversationText,
                            currentState.userName,
                            currentState.otherPartyName
                        ).text, {
                            mode: currentState.analysisMode,
                            platform: currentState.platform,
                            userName: currentState.userName || undefined,
                            otherPartyName: currentState.otherPartyName || undefined,
                            localePreference: currentState.appLocale,
                        });

                        set({
                            analysisProgress: 100,
                            isAnalyzing: false,
                            currentReport: teaserReport,
                            analysisError: null,
                            isTeaserMode: true,
                            pendingAction: {
                                feature: 'full_analysis',
                                sourceRoute: '/report',
                            },
                        });
                        return;
                    } catch (teaserError) {
                        console.warn('Teaser fallback failed:', teaserError);
                    }
                }

                set({
                    analysisProgress: 0,
                    isAnalyzing: false,
                    currentReport: null,
                    analysisError: error?.message ?? 'Analiz tamamlanamadı. Lütfen tekrar deneyin.',
                });
            }
        };

        doAnalysis();
    },

    setReport: (r) => set({ currentReport: r, isAnalyzing: false, analysisError: null }),
    resetAnalysis: () => set({ currentReport: null, isAnalyzing: false, analysisProgress: 0, analysisError: null }),
    clearAnalysisError: () => set({ analysisError: null }),

    completeOnboarding: () => {
        set({ hasSeenOnboarding: true });
        get().saveToStorage();
    },



    addProfile: (p) => {
        set((s) => ({ profiles: [...s.profiles, p] }));
        get().saveToStorage();
    },
    removeProfile: (id) => {
        set((s) => ({ profiles: s.profiles.filter((p) => p.id !== id) }));
        get().saveToStorage();
    },
    updateProfile: (id, patch) => {
        set((s) => ({
            profiles: s.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }));
        get().saveToStorage();
    },
    setSelectedProfile: (id) => {
        set({ selectedProfileId: id });
        void get().saveToStorage();
    },
    ensureGuidedRepairSession: (reportId, dayPlan) => {
        const current = get().guidedRepairSessions[reportId];
        if (current) return;

        set((state) => ({
            guidedRepairSessions: {
                ...state.guidedRepairSessions,
                [reportId]: buildGuidedRepairSession(reportId, dayPlan),
            },
        }));
        void get().saveToStorage();
    },
    toggleGuidedRepairStep: (reportId, day) => {
        const session = get().guidedRepairSessions[reportId];
        if (!session) return;

        set((state) => ({
            guidedRepairSessions: {
                ...state.guidedRepairSessions,
                [reportId]: updateGuidedRepairStep(session, day),
            },
        }));
        void get().saveToStorage();
    },
    setGuidedRepairPaused: (reportId, paused) => {
        const session = get().guidedRepairSessions[reportId];
        if (!session) return;

        set((state) => ({
            guidedRepairSessions: {
                ...state.guidedRepairSessions,
                [reportId]: updateGuidedRepairPaused(session, paused),
            },
        }));
        void get().saveToStorage();
    },
    setGuidedRepairReminders: async (reportId, enabled) => {
        const session = get().guidedRepairSessions[reportId];
        if (!session) return;

        const nextSession = updateGuidedRepairReminders(session, enabled);
        set((state) => ({
            guidedRepairSessions: {
                ...state.guidedRepairSessions,
                [reportId]: nextSession,
            },
        }));
        await get().saveToStorage();

        const { cancelAllNotifications, schedule7DayPlanNotifications } = await import('@/services/notifications');
        if (!enabled) {
            await cancelAllNotifications();
            return;
        }

        const notificationSteps = toNotificationSteps(nextSession).map((step) => ({
            ...step,
            status: 'upcoming',
        }));
        await schedule7DayPlanNotifications(notificationSteps);
    },
    getGuidedRepairSession: (reportId) => get().guidedRepairSessions[reportId] ?? null,

    checkQuota: () => {
        const { quota, premiumEntitlementStatus, isTestPremiumOverrideEnabled } = get();
        if (hasPremiumAccess({
            quotaIsPremium: quota.isPremium,
            entitlementStatus: premiumEntitlementStatus,
            testPremiumOverride: isTestPremiumOverrideEnabled,
        })) return true;
        return quota.usedToday < quota.dailyLimit;
    },

    resetQuotaIfNewDay: () => {
        const today = getToday();
        const { quota } = get();
        if (quota.lastResetDate !== today) {
            set({ quota: { ...quota, usedToday: 0, lastResetDate: today } });
            get().saveToStorage();
        }
    },

    setPremium: (v) => {
        get().setPremiumEntitlementStatus(v ? 'active' : 'inactive');
    },

    setPremiumEntitlementStatus: (status, syncedAt) => {
        set((state) => ({
            premiumEntitlementStatus: status,
            premiumLastSyncedAt: syncedAt ?? state.premiumLastSyncedAt ?? new Date().toISOString(),
            quota: applyEntitlementStatusToQuota(status, state.quota),
        }));
        void get().saveToStorage();
    },

    setTestPremiumOverrideEnabled: (enabled) => {
        set({ isTestPremiumOverrideEnabled: enabled });
        void get().saveToStorage();
    },

    setShowQuotaModal: (v) => set({ showQuotaModal: v }),

    applyReferralBonus: () => {
        set((s) => ({
            referral: {
                ...s.referral,
                invitedCount: s.referral.invitedCount + 1,
                bonusAnalyses: s.referral.bonusAnalyses + 3,
            },
        }));
        get().saveToStorage();
    },

    getReportById: (id) => {
        const { currentReport, analysisHistory } = get();
        if (currentReport?.id === id) return currentReport;
        return analysisHistory.find((report) => report.id === id) ?? null;
    },
    upsertDailyCheckIn: (mood, note) => {
        const today = getToday();
        const nextEntry: DailyCheckInEntry = {
            id: `${today}-${Math.random().toString(36).slice(2, 6)}`,
            date: today,
            mood,
            note,
            createdAt: new Date().toISOString(),
        };

        set((state) => ({
            dailyCheckIns: [
                nextEntry,
                ...state.dailyCheckIns.filter((entry) => entry.date !== today),
            ].sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()),
        }));
        void get().saveToStorage();
    },
    replaceReport: (previousId, report) => {
        set((state) => ({
            currentReport: report,
            analysisHistory: [report, ...state.analysisHistory.filter((item) => item.id !== previousId)].slice(0, 50),
            guidedRepairSessions: {
                ...state.guidedRepairSessions,
                [report.id]: buildGuidedRepairSession(report.id, report.dayPlan),
            },
        }));
        void get().saveToStorage();
    },

    loadFromStorage: async () => {
        try {
            const raw = await AppStorage.getItem(STORAGE_KEY);
            if (raw) {
                const data = JSON.parse(raw);
                set({
                    analysisHistory: data.analysisHistory ?? [],
                    profiles: data.profiles ?? [],
                    guidedRepairSessions: data.guidedRepairSessions ?? {},
                    dailyCheckIns: data.dailyCheckIns ?? [],
                    premiumEntitlementStatus:
                        data.premiumEntitlementStatus ?? ((data.quota?.isPremium ?? false) ? 'active' : 'inactive'),
                    premiumLastSyncedAt: data.premiumLastSyncedAt ?? null,
                    isTestPremiumOverrideEnabled: data.isTestPremiumOverrideEnabled ?? false,
                    sharedImportNotice: data.sharedImportNotice ?? null,
                    quota: applyEntitlementStatusToQuota(
                        data.premiumEntitlementStatus ?? ((data.quota?.isPremium ?? false) ? 'active' : 'inactive'),
                        data.quota ?? createDefaultQuota()
                    ),
                    hasSeenOnboarding: data.hasSeenOnboarding ?? false,
                    isPrivateMode: data.isPrivateMode ?? false,
                    isCloudSyncEnabled: data.isCloudSyncEnabled ?? true,
                    isAppLockEnabled: data.isAppLockEnabled ?? false,
                    appLocale: data.appLocale ?? 'system',
                    referral: data.referral ?? createDefaultReferral(),
                    currentReport: data.currentReport ?? null,
                    selectedProfileId: data.selectedProfileId ?? null,
                    platform: data.platform ?? 'whatsapp',
                    analysisMode: data.analysisMode ?? 'relationship',
                    analysisDepth: data.analysisDepth ?? 'detailed',
                    userName: data.userName ?? '',
                    otherPartyName: data.otherPartyName ?? '',
                    customerCompany: data.customerCompany ?? '',
                    businessGoal: data.businessGoal ?? '',
                    businessContext: data.businessContext ?? '',
                    pendingAction: data.pendingAction ?? null,
                    conversationText: data.conversationText ?? '',
                });
                // Reset quota if new day
                get().resetQuotaIfNewDay();
            }
        } catch (e) {
            console.warn('Failed to load state from storage:', e);
        }
    },

    saveToStorage: async () => {
        try {
            const state = get();
            const data = {
                analysisHistory: state.analysisHistory,
                profiles: state.profiles,
                guidedRepairSessions: state.guidedRepairSessions,
                dailyCheckIns: state.dailyCheckIns,
                quota: state.quota,
                premiumEntitlementStatus: state.premiumEntitlementStatus,
                premiumLastSyncedAt: state.premiumLastSyncedAt,
                isTestPremiumOverrideEnabled: state.isTestPremiumOverrideEnabled,
                sharedImportNotice: state.sharedImportNotice,
                hasSeenOnboarding: state.hasSeenOnboarding,
                isPrivateMode: state.isPrivateMode,
                isCloudSyncEnabled: state.isCloudSyncEnabled,
                isAppLockEnabled: state.isAppLockEnabled,
                appLocale: state.appLocale,
                referral: state.referral,
                currentReport: state.currentReport,
                selectedProfileId: state.selectedProfileId,
                platform: state.platform,
                analysisMode: state.analysisMode,
                analysisDepth: state.analysisDepth,
                userName: state.userName,
                otherPartyName: state.otherPartyName,
                customerCompany: state.customerCompany,
                businessGoal: state.businessGoal,
                businessContext: state.businessContext,
                pendingAction: state.pendingAction,
                conversationText: state.conversationText,
            };
            await AppStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (e) {
            console.warn('Failed to save state to storage:', e);
        }
    },

    resetAppState: async () => {
        await AppStorage.removeItem(STORAGE_KEY);
        const { cancelAllNotifications } = await import('@/services/notifications');
        await cancelAllNotifications();
        set({
            platform: 'whatsapp',
            analysisMode: 'relationship',
            analysisDepth: 'detailed',
            conversationText: '',
            isPrivateMode: false,
            isCloudSyncEnabled: true,
            isAppLockEnabled: false,
            appLocale: 'system',
            userName: '',
            otherPartyName: '',
            customerCompany: '',
            businessGoal: '',
            businessContext: '',
            isAnalyzing: false,
            isTeaserMode: false,
            currentReport: null,
            analysisProgress: 0,
            analysisError: null,
            analysisHistory: [],
            profiles: [],
            selectedProfileId: null,
            guidedRepairSessions: {},
            dailyCheckIns: [],
            quota: createDefaultQuota(),
            premiumEntitlementStatus: 'inactive',
            premiumLastSyncedAt: null,
            isTestPremiumOverrideEnabled: false,
            sharedImportNotice: null,
            hasSeenOnboarding: false,
            showQuotaModal: false,
            referral: createDefaultReferral(),
            pendingAction: null,
        });
    },
}));
