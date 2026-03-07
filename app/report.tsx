import { AiChatBox } from '@/components/ui/AiChatBox';
import { AnalysisLoading } from '@/components/ui/AnalysisLoading';
import { EvidenceBoard } from '@/components/ui/EvidenceBoard';
import { GlassCard } from '@/components/ui/GlassCard';
import { LiveWhisperSimulator } from '@/components/ui/LiveWhisperSimulator';
import { NeonButton } from '@/components/ui/NeonButton';
import { PremiumLockOverlay } from '@/components/ui/PremiumLockOverlay';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { SafetyPanel } from '@/components/ui/SafetyPanel';
import { SeverityDots } from '@/components/ui/SeverityDots';
import { ShareStoryCard } from '@/components/ui/ShareStoryCard';
import { SmartActionsCard } from '@/components/ui/SmartActionsCard';
import { SpiderChart } from '@/components/ui/SpiderChart';
import { TeaserSalesDeck } from '@/components/ui/TeaserSalesDeck';
import { analyzeConversation } from '@/services/ai';
import { useI18n } from '@/services/i18n';
import { hasPremiumAccess, isFeatureLockedForFreeUser } from '@/services/monetization';
import { openPaywallForFeature } from '@/services/premiumFlow';
import { ExtractedAction, useRelateStore } from '@/store/useRelateStore';
import { deriveSafetyIntervention } from '@/utils/safety';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Modal, SafeAreaView, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';

export default function ReportScreen() {
    const router = useRouter();
    const { t } = useI18n();
    const params = useLocalSearchParams<{ id?: string | string[] }>();
    const routeReportId = Array.isArray(params.id) ? params.id[0] : params.id;
    const {
        currentReport,
        analysisHistory,
        isAnalyzing,
        isTeaserMode,
        startAnalysis,
        analysisProgress,
        analysisError,
        clearAnalysisError,
        setReport,
        replaceReport,
        quota,
        appLocale,
        premiumEntitlementStatus,
        isTestPremiumOverrideEnabled,
        pendingAction,
        setPendingAction,
    } = useRelateStore();
    const [selectedTone, setSelectedTone] = useState<string | null>(null);
    const [showWhisper, setShowWhisper] = useState(false);
    const [isRegenerating, setIsRegenerating] = useState(false);
    const [crmToastMessage, setCrmToastMessage] = useState<string | null>(null);

    // Manage dismissed actions locally so we don't mutate the raw report right away
    const [dismissedActionIds, setDismissedActionIds] = useState<Set<string>>(new Set());

    const report = useMemo(() => {
        if (!routeReportId) return currentReport;
        if (currentReport?.id === routeReportId) return currentReport;
        return analysisHistory.find((item) => item.id === routeReportId) ?? null;
    }, [analysisHistory, currentReport, routeReportId]);

    const activeActions = useMemo(() => {
        return (report?.extractedActions ?? []).filter(a => !dismissedActionIds.has(a.id));
    }, [report?.extractedActions, dismissedActionIds]);

    const safetyIntervention = useMemo(() => deriveSafetyIntervention(report), [report]);
    const isPremiumActive = hasPremiumAccess({
        quotaIsPremium: quota.isPremium,
        entitlementStatus: premiumEntitlementStatus,
        testPremiumOverride: isTestPremiumOverrideEnabled,
    });
    const showSalesPreview = isTeaserMode || !isPremiumActive;
    const evidenceLocked = showSalesPreview || isFeatureLockedForFreeUser('evidence_board', isPremiumActive);
    const repliesLocked = showSalesPreview || isFeatureLockedForFreeUser('reply_suggestions', isPremiumActive);
    const reportChatLocked = showSalesPreview || isFeatureLockedForFreeUser('report_chat', isPremiumActive);
    const roleplayLocked = showSalesPreview || isFeatureLockedForFreeUser('roleplay', isPremiumActive);
    const patternsLocked = isFeatureLockedForFreeUser('pattern_memory', isPremiumActive);
    const guidedRepairLocked = isFeatureLockedForFreeUser('guided_repair', isPremiumActive);
    const shareLocked = isFeatureLockedForFreeUser('share_artifacts', isPremiumActive);
    const regenerateLocked = isFeatureLockedForFreeUser('regenerate_report', isPremiumActive);

    useEffect(() => {
        if (!routeReportId && !currentReport && !isAnalyzing && !analysisError) {
            startAnalysis();
        }
    }, [analysisError, currentReport, isAnalyzing, routeReportId, startAnalysis]);

    useEffect(() => {
        if (report && currentReport?.id !== report.id) {
            setReport(report);
        }
    }, [currentReport?.id, report, setReport]);

    useEffect(() => {
        if (currentReport) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
    }, [currentReport]);

    useEffect(() => {
        if (!crmToastMessage) return;
        const timer = setTimeout(() => setCrmToastMessage(null), 2400);
        return () => clearTimeout(timer);
    }, [crmToastMessage]);

    const selectedReply = useMemo(() => {
        if (!report?.replies?.length) return null;
        // If selectedTone is null (initial state), default to 'balanced' or the first available
        const toneToFind = selectedTone || 'balanced';
        return report.replies.find((r) => r.tone === toneToFind) ?? report.replies[0];
    }, [report, selectedTone]);

    const handleShareReport = async () => {
        if (!report) return;
        if (shareLocked) {
            openPaywallForFeature({
                feature: 'share_artifacts',
                sourceRoute: '/report',
                reportId: report.id,
            });
            return;
        }
        try {
            await Share.share({
                title: 'RelateIQ Analiz Özeti',
                message: `Risk: ${report.riskScore}/100\nSebep: ${report.disputeReason}\n\n${report.summary}`,
            });
        } catch {
            // no-op
        }
    };

    const handleRegenerateInAppLanguage = useCallback(async () => {
        if (!report?.sourceText || !report.analysisContext || isRegenerating) {
            Alert.alert(t('report.regenerateUnavailableTitle'), t('report.regenerateUnavailableBody'));
            return;
        }

        setIsRegenerating(true);
        try {
            const refreshed = await analyzeConversation({
                text: report.sourceText,
                platform: report.platform,
                mode: report.mode,
                depth: report.analysisContext.depth,
                userName: report.analysisContext.userName,
                otherPartyName: report.analysisContext.otherPartyName,
                customerCompany: report.analysisContext.customerCompany,
                businessGoal: report.analysisContext.businessGoal,
                businessContext: report.analysisContext.businessContext,
                appLocale,
                targetLanguageMode: 'app_locale',
            });

            const nextReport = {
                ...refreshed,
                id: report.id,
                profileId: report.profileId,
            };
            replaceReport(report.id, nextReport);
            Alert.alert(t('report.regenerateDoneTitle'), t('report.regenerateDoneBody'));
        } catch (error: any) {
            Alert.alert(t('report.regenerateErrorTitle'), error?.message ?? t('report.regenerateErrorTitle'));
        } finally {
            setIsRegenerating(false);
        }
    }, [appLocale, isRegenerating, replaceReport, report, t]);

    useEffect(() => {
        if (!report || !isPremiumActive || !pendingAction) return;
        if (pendingAction.reportId && pendingAction.reportId !== report.id) return;

        if (pendingAction.feature === 'regenerate_report') {
            setPendingAction(null);
            void handleRegenerateInAppLanguage();
            return;
        }

        if (
            pendingAction.feature === 'report_chat' ||
            pendingAction.feature === 'share_artifacts' ||
            pendingAction.feature === 'reply_suggestions' ||
            pendingAction.feature === 'evidence_board'
        ) {
            setPendingAction(null);
        }
    }, [handleRegenerateInAppLanguage, isPremiumActive, pendingAction, report, setPendingAction]);

    const handleCopyReply = async () => {
        if (!selectedReply?.message) return;
        await Clipboard.setStringAsync(selectedReply.message);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert(t('report.copySuccessTitle'), t('report.copySuccessDesc'));
    };

    const handleAddActionToCrm = (action: ExtractedAction) => {
        setDismissedActionIds(prev => new Set(prev).add(action.id));

        // Logic to add to the actual profile task list!
        if (report?.profileId) {
            const profile = useRelateStore.getState().profiles.find(p => p.id === report.profileId);
            if (profile) {
                const currentTasks = profile.tasks || [];
                useRelateStore.getState().updateProfile(profile.id, {
                    tasks: [...currentTasks, { ...action, isCompleted: false }]
                });
            }
        }

        setCrmToastMessage(t('report.crmSuccessDesc', { title: action.title }));
    };

    const handleDismissAction = (actionId: string) => {
        setDismissedActionIds(prev => new Set(prev).add(actionId));
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#0D0620', '#1A114A', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />
            <SafeAreaView style={styles.safeArea}>
                {report && (
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                            <Ionicons name="chevron-back" size={28} color="#fff" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>{t('report.title')}</Text>
                        <View style={styles.headerActions}>
                            {report.sourceText && report.analysisContext && (
                                <TouchableOpacity
                                    style={[styles.shareButton, isRegenerating && styles.headerButtonDisabled]}
                                    onPress={() => {
                                        if (regenerateLocked) {
                                            openPaywallForFeature({
                                                feature: 'regenerate_report',
                                                sourceRoute: '/report',
                                                reportId: report.id,
                                            });
                                            return;
                                        }
                                        void handleRegenerateInAppLanguage();
                                    }}
                                    disabled={isRegenerating}
                                >
                                    <Ionicons name="refresh" size={20} color="#00F0FF" />
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity style={styles.shareButton} onPress={handleShareReport}>
                                <Ionicons name="share-outline" size={22} color="#B1A8D9" />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {!report ? (
                    isAnalyzing ? (
                        <AnalysisLoading progress={analysisProgress} />
                    ) : isTeaserMode ? (
                        // If we have a report, we fall through to the main view
                        // If no report yet, we show a generic teaser state or just wait for currentReport if it's being set
                        <AnalysisLoading progress={analysisProgress} />
                    ) : (
                        <View style={styles.errorState}>
                            <View style={styles.errorIcon}>
                                <Ionicons name="warning-outline" size={36} color="#FF8A65" />
                            </View>
                            <Text style={styles.errorTitle}>
                                {routeReportId ? t('report.error.notFound') : t('report.error.failed')}
                            </Text>
                            <Text style={styles.errorText}>
                                {analysisError ?? (routeReportId
                                    ? t('report.error.notFoundBody')
                                    : t('report.error.failedBody'))}
                            </Text>
                            <View style={styles.errorActions}>
                                {!routeReportId && (
                                    <TouchableOpacity
                                        style={styles.retryBtn}
                                        onPress={() => {
                                            clearAnalysisError();
                                            startAnalysis();
                                        }}
                                    >
                                        <Ionicons name="refresh" size={16} color="#080414" />
                                        <Text style={styles.retryBtnText}>{t('report.button.tryAgain')}</Text>
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity style={styles.backGhostBtn} onPress={() => router.back()}>
                                    <Text style={styles.backGhostBtnText}>{t('report.button.back')}</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )
                ) : (
                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        {showSalesPreview ? (
                            <>
                                <Animated.View entering={FadeInDown.delay(100).duration(700)}>
                                    <TeaserSalesDeck report={report} />
                                </Animated.View>

                                <Animated.View entering={FadeInUp.delay(220).duration(700)} style={{ marginTop: 8, marginBottom: 100 }}>
                                    <Text style={styles.teaserShareEyebrow}>{t('report.share')}</Text>
                                    <ShareStoryCard report={report} isPremium={false} />
                                </Animated.View>
                            </>
                        ) : (
                            <>
                        {/* Risk Score Badge */}
                        <Animated.View entering={FadeInDown.delay(100).duration(800)} style={styles.riskBadge}>
                            <View style={styles.riskScoreCircle}>
                                <Text style={styles.riskScoreText}>{report.riskScore === -1 ? '?' : report.riskScore}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.riskLabel}>{t('report.riskScore')}</Text>
                                <Text style={styles.riskLevel}>
                                    {report.riskScore > 70 ? t('report.risk.high') : report.riskScore > 40 ? t('report.risk.medium') : t('report.risk.low')}
                                </Text>
                                <View style={styles.confidenceRow}>
                                    <View style={styles.confidenceChip}>
                                        <Text style={styles.confidenceChipText}>{t('report.label.analysisConfidence')} {report.analysisConfidence ?? 72}</Text>
                                    </View>
                                    <View style={styles.confidenceChip}>
                                        <Text style={styles.confidenceChipText}>{t('report.label.speakerConfidence')} {report.speakerConfidence ?? 65}</Text>
                                    </View>
                                    {report.outputLanguage && (
                                        <View style={styles.confidenceChip}>
                                            <Text style={styles.confidenceChipText}>{t('report.label.outputLanguage')} {report.outputLanguage}</Text>
                                        </View>
                                    )}
                                    {report.detectedLanguage && (
                                        <View style={styles.confidenceChip}>
                                            <Text style={styles.confidenceChipText}>{t('report.label.detectedLanguage')} {report.detectedLanguage}</Text>
                                        </View>
                                    )}
                                    {typeof report.languageConfidence === 'number' && (
                                        <View style={styles.confidenceChip}>
                                            <Text style={styles.confidenceChipText}>{t('report.label.languageConfidence')} {report.languageConfidence}</Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        </Animated.View>

                        {/* Hak Dağılımı — Ring Charts */}
                        <Animated.View entering={FadeInUp.delay(200).duration(800).springify()}>
                            <GlassCard style={styles.distributionCard}>
                                <Text style={styles.cardTitle}>{t('report.distribution')}</Text>
                                <View style={styles.ringsContainer}>
                                    {isTeaserMode && (
                                        <PremiumLockOverlay
                                            feature="full_analysis"
                                            featureName={t('premium.feature.fullAnalysis')}
                                            sourceRoute="/report"
                                            reportId={report.id}
                                        />
                                    )}
                                    <View style={styles.ringWrapper}>
                                        <ProgressRing
                                            percentage={report.youPercent}
                                            color="#00F0FF"
                                            label={t('report.distribution.you')}
                                            sublabel={t('report.distribution.youRight')}
                                        />
                                    </View>
                                    <View style={styles.ringWrapper}>
                                        <ProgressRing
                                            percentage={report.themPercent}
                                            color="#FF007F"
                                            label={t('report.distribution.them')}
                                            sublabel={t('report.distribution.themRight')}
                                        />
                                    </View>
                                </View>
                            </GlassCard>
                        </Animated.View>

                        {/* Tartışma Sebebi */}
                        <Animated.View entering={FadeIn.delay(350).duration(800)} style={styles.reasonBanner}>
                            <Text style={styles.reasonLabel}>{t('report.reason')}</Text>
                            <Text style={styles.reasonMain}>{report.disputeReason}</Text>
                        </Animated.View>

                        <Animated.View entering={FadeInUp.delay(420).duration(800)}>
                            <View style={{ position: 'relative' }}>
                                {evidenceLocked && (
                                    <PremiumLockOverlay
                                        feature="evidence_board"
                                        featureName={t('premium.feature.evidenceBoard')}
                                        sourceRoute="/report"
                                        reportId={report.id}
                                    />
                                )}
                                <EvidenceBoard report={report} />
                            </View>
                        </Animated.View>

                        {/* Çok Boyutlu Duygu Haritası — Spider Chart */}
                        <Animated.View entering={FadeInDown.delay(400).duration(800)}>
                            <GlassCard style={styles.statsCard}>
                                <View style={styles.cardTitleRow}>
                                    <Ionicons name="analytics" size={20} color="#00F0FF" />
                                    <Text style={styles.cardTitle}>{t('report.emotionMap')}</Text>
                                </View>
                                {evidenceLocked && <PremiumLockOverlay feature="evidence_board" featureName={t('report.emotionMap')} sourceRoute="/report" reportId={report.id} />}
                                <View style={{ alignItems: 'center', marginTop: 10 }}>
                                    <SpiderChart data={report.emotionSignals as any} size={260} color="#00F0FF" />
                                </View>
                            </GlassCard>
                        </Animated.View>

                        {/* Kilit İçgörüler */}
                        <Animated.View entering={FadeInUp.delay(550).duration(800)}>
                            <GlassCard style={styles.insightsCard}>
                                <View style={styles.cardTitleRow}>
                                    <Ionicons name="bulb" size={20} color="#FFD700" />
                                    <Text style={styles.cardTitle}>{t('report.keyInsights')}</Text>
                                </View>
                                {evidenceLocked && <PremiumLockOverlay feature="evidence_board" featureName={t('report.keyInsights')} sourceRoute="/report" reportId={report.id} />}
                                {report.keyInsights.map((insight, i) => (
                                    <View key={i} style={styles.insightRow}>
                                        <View style={styles.insightDot} />
                                        <Text style={styles.insightText}>{insight}</Text>
                                    </View>
                                ))}
                            </GlassCard>
                        </Animated.View>

                        {/* Manipülasyon Tespiti */}
                        <Animated.View entering={FadeInUp.delay(650).duration(800)}>
                            <GlassCard style={styles.manipulationCard}>
                                <View style={styles.cardTitleRow}>
                                    <Ionicons name="warning" size={20} color="#FF4500" />
                                    <Text style={styles.cardTitle}>{t('report.riskSignals')}</Text>
                                </View>
                                {evidenceLocked && <PremiumLockOverlay feature="evidence_board" featureName={t('report.riskSignals')} sourceRoute="/report" reportId={report.id} />}
                                {report.manipulationFlags.length > 0 ? (
                                    report.manipulationFlags.map((flag, i) => (
                                        <View key={i} style={styles.flagItem}>
                                            <View style={styles.flagHeader}>
                                                <Text style={styles.flagLabel}>{flag.label}</Text>
                                                <SeverityDots severity={flag.severity} color="#FF4500" />
                                            </View>
                                            <Text style={styles.flagDesc}>{flag.description}</Text>
                                            <View style={styles.evidenceBox}>
                                                <Ionicons name="chatbubble-ellipses-outline" size={14} color="#B1A8D9" />
                                                <Text style={styles.evidenceText}>{flag.evidence}</Text>
                                            </View>
                                        </View>
                                    ))
                                ) : (
                                    <View style={styles.emptyFlagState}>
                                        <Ionicons name="shield-checkmark-outline" size={18} color="#7CE3D1" />
                                        <Text style={styles.emptyFlagText}>
                                            {t('report.manipulation.empty')}
                                        </Text>
                                    </View>
                                )}
                            </GlassCard>
                        </Animated.View>

                        {/* Tetikleyici Noktalar */}
                        <Animated.View entering={FadeInUp.delay(750).duration(800)}>
                            <GlassCard style={styles.insightsCard}>
                                <View style={styles.cardTitleRow}>
                                    <Ionicons name="flash" size={20} color="#FF007F" />
                                    <Text style={styles.cardTitle}>{t('report.triggerPoints')}</Text>
                                </View>
                                {evidenceLocked && <PremiumLockOverlay feature="evidence_board" featureName={t('report.triggerPoints')} sourceRoute="/report" reportId={report.id} />}
                                {report.triggerPoints.map((point, i) => (
                                    <View key={i} style={styles.insightRow}>
                                        <View style={[styles.insightDot, { backgroundColor: '#FF007F' }]} />
                                        <Text style={styles.insightText}>{point}</Text>
                                    </View>
                                ))}
                            </GlassCard>
                        </Animated.View>

                        {/* Dual Perspective */}
                        <Animated.View entering={FadeInUp.delay(850).duration(800)}>
                            <GlassCard style={styles.perspectiveCard}>
                                <View style={styles.cardTitleRow}>
                                    <Ionicons name="eye" size={20} color="#00F0FF" />
                                    <Text style={styles.cardTitle}>{t('report.dualPerspective')}</Text>
                                </View>
                                {evidenceLocked && <PremiumLockOverlay feature="evidence_board" featureName={t('report.dualPerspective')} sourceRoute="/report" reportId={report.id} />}

                                <View style={styles.perspectiveItem}>
                                    <View style={[styles.perspectiveTag, { backgroundColor: 'rgba(0, 240, 255, 0.15)' }]}>
                                        <Text style={[styles.perspectiveTagText, { color: '#00F0FF' }]}>{t('report.dualPerspective.yours')}</Text>
                                    </View>
                                    <Text style={styles.perspectiveText}>{report.dualPerspective.yours}</Text>
                                </View>

                                <View style={styles.perspDivider} />

                                <View style={styles.perspectiveItem}>
                                    <View style={[styles.perspectiveTag, { backgroundColor: 'rgba(255, 0, 127, 0.15)' }]}>
                                        <Text style={[styles.perspectiveTagText, { color: '#FF007F' }]}>{t('report.dualPerspective.theirs')}</Text>
                                    </View>
                                    <Text style={styles.perspectiveText}>{report.dualPerspective.theirs}</Text>
                                </View>
                            </GlassCard>
                        </Animated.View>

                        {safetyIntervention && (
                            <Animated.View entering={FadeInUp.delay(900).duration(800)}>
                                <SafetyPanel intervention={safetyIntervention} />
                            </Animated.View>
                        )}

                        {/* Reply Generator Preview */}
                        <Animated.View entering={FadeInUp.delay(950).duration(800)}>
                            <GlassCard style={styles.replyCard}>
                                <View style={styles.cardTitleRow}>
                                    <Ionicons name="chatbubbles" size={20} color="#9D4EDD" />
                                    <Text style={styles.cardTitle}>{t('report.replyGenerator')}</Text>
                                </View>
                                {repliesLocked && <PremiumLockOverlay feature="reply_suggestions" featureName={t('premium.feature.replySuggestions')} sourceRoute="/report" reportId={report.id} />}
                                <View style={styles.replyTones}>
                                    {report.replies.map((reply) => (
                                        <TouchableOpacity
                                            key={reply.tone}
                                            style={[
                                                styles.replyToneBtn,
                                                selectedTone === reply.tone && styles.replyToneBtnActive,
                                            ]}
                                            onPress={() => {
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                setSelectedTone(reply.tone);
                                            }}
                                        >
                                            <Ionicons name={reply.icon as any} size={18} color="#E0AAFF" />
                                            <Text style={styles.replyToneText}>{reply.label}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                <View style={styles.replyPreview}>
                                    <Text style={styles.replyPreviewText}>
                                        {selectedReply?.message ?? t('report.replyFallback')}
                                    </Text>
                                </View>
                                <TouchableOpacity style={styles.copyBtn} onPress={handleCopyReply}>
                                    <Ionicons name="copy-outline" size={16} color="#00F0FF" />
                                    <Text style={styles.copyBtnText}>{t('report.button.copy')}</Text>
                                </TouchableOpacity>
                            </GlassCard>
                        </Animated.View>

                        {/* CTA Buttons */}
                        <Animated.View entering={FadeInUp.delay(1050).duration(800)} style={styles.ctaRow}>
                            <NeonButton
                                title={t('report.btn.psychology')}
                                icon="pulse"
                                variant="secondary"
                                onPress={() => router.push('/insights' as any)}
                            />
                        </Animated.View>
                        <Animated.View entering={FadeInUp.delay(1100).duration(800)} style={{ marginTop: 12 }}>
                            <NeonButton
                                title={t('report.btn.patterns')}
                                icon="repeat"
                                variant="secondary"
                                onPress={() => {
                                    if (patternsLocked) {
                                        openPaywallForFeature({
                                            feature: 'pattern_memory',
                                            sourceRoute: '/report',
                                            reportId: report.id,
                                        });
                                        return;
                                    }
                                    router.push('/patterns' as any);
                                }}
                            />
                        </Animated.View>
                        <Animated.View entering={FadeInUp.delay(1150).duration(800)} style={{ marginTop: 12 }}>
                            <NeonButton
                                title={t('report.btn.plan')}
                                onPress={() => {
                                    if (guidedRepairLocked) {
                                        openPaywallForFeature({
                                            feature: 'guided_repair',
                                            sourceRoute: '/report',
                                            reportId: report.id,
                                        });
                                        return;
                                    }
                                    router.push('/plan' as any);
                                }}
                                fullWidth
                            />
                        </Animated.View>

                        {/* Smart Action Extractor (CRM+) */}
                        {activeActions.length > 0 && (
                            <SmartActionsCard
                                actions={activeActions}
                                onAddAction={handleAddActionToCrm}
                                onDismissAction={handleDismissAction}
                            />
                        )}

                        {/* AI Interactive Chat */}
                        <Animated.View entering={FadeInUp.delay(1200).duration(800)} style={{ marginTop: activeActions.length > 0 ? 4 : 24 }}>
                            {reportChatLocked && <PremiumLockOverlay feature="report_chat" featureName={t('premium.feature.reportChat')} sourceRoute="/report" reportId={report.id} />}
                            <AiChatBox report={report} />
                        </Animated.View>

                        {/* Live Whisper Roleplay */}
                        <Animated.View entering={FadeInUp.delay(1250).duration(800)} style={{ marginTop: 16 }}>
                            <TouchableOpacity
                                style={styles.whisperBtn}
                                onPress={() => {
                                    if (roleplayLocked) {
                                        openPaywallForFeature({
                                            feature: 'roleplay',
                                            sourceRoute: '/report',
                                            reportId: report.id,
                                        });
                                    } else {
                                        setShowWhisper(true);
                                    }
                                }}
                                activeOpacity={0.8}
                            >
                                {roleplayLocked && <PremiumLockOverlay feature="roleplay" featureName={t('premium.feature.roleplay')} sourceRoute="/report" reportId={report.id} />}
                                <LinearGradient
                                    colors={['rgba(255, 0, 127, 0.2)', 'rgba(157, 78, 221, 0.2)']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={StyleSheet.absoluteFillObject}
                                />
                                <Ionicons name="mic" size={24} color="#FF007F" />
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.whisperTitle}>Live Whisper</Text>
                                    <Text style={styles.whisperDesc}>{t('report.whisper.desc')}</Text>
                                </View>
                                <Ionicons name="chevron-forward" size={20} color="#B1A8D9" />
                            </TouchableOpacity>
                        </Animated.View>

                        {/* Persona Roleplay (Text Simulator) */}
                        <Animated.View entering={FadeInUp.delay(1300).duration(800)} style={{ marginTop: 12 }}>
                            <TouchableOpacity
                                style={styles.whisperBtn}
                                onPress={() => {
                                    if (roleplayLocked) {
                                        openPaywallForFeature({
                                            feature: 'roleplay',
                                            sourceRoute: '/report',
                                            reportId: report.id,
                                        });
                                    } else {
                                        router.push(`/roleplay?reportId=${report.id}` as any);
                                    }
                                }}
                                activeOpacity={0.8}
                            >
                                {roleplayLocked && <PremiumLockOverlay feature="roleplay" featureName={t('premium.feature.roleplay')} sourceRoute="/report" reportId={report.id} />}
                                <LinearGradient
                                    colors={['rgba(124, 58, 237, 0.2)', 'rgba(0, 240, 255, 0.1)']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={StyleSheet.absoluteFillObject}
                                />
                                <Ionicons name="chatbox-ellipses" size={24} color="#00F0FF" />
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.whisperTitle, { color: '#00F0FF' }]}>{t('report.askAI')}</Text>
                                    <Text style={styles.whisperDesc}>
                                        {t('report.askAI.desc')}
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={20} color="#B1A8D9" />
                            </TouchableOpacity>
                        </Animated.View>

                        {/* Share Story */}
                        <Animated.View entering={FadeInUp.delay(1300).duration(800)} style={{ marginTop: 24, marginBottom: 100 }}>
                            <Text style={{ color: '#B1A8D9', fontSize: 12, fontWeight: '600', letterSpacing: 1.5, textAlign: 'center', marginBottom: 12 }}>{t('report.share')}</Text>
                            <ShareStoryCard report={report} isPremium={isPremiumActive && !shareLocked} />
                        </Animated.View>
                            </>
                        )}
                    </ScrollView>
                )}
            </SafeAreaView>

            <Modal visible={showWhisper} animationType="slide" presentationStyle="pageSheet">
                <LiveWhisperSimulator onClose={() => setShowWhisper(false)} />
            </Modal>

            {crmToastMessage && (
                <Animated.View entering={FadeInDown.duration(220)} style={styles.crmToastWrap}>
                    <LinearGradient
                        colors={['rgba(124, 58, 237, 0.95)', 'rgba(236, 72, 153, 0.92)']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={StyleSheet.absoluteFillObject}
                    />
                    <View style={styles.crmToastIcon}>
                        <Ionicons name="checkmark-done" size={16} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.crmToastTitle}>{t('report.crmSuccessTitle')}</Text>
                        <Text style={styles.crmToastDesc}>{crmToastMessage}</Text>
                    </View>
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#080414' },
    safeArea: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 16,
    },
    backButton: { padding: 4 },
    headerTitle: { color: '#fff', fontSize: 20, fontWeight: '600' },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    shareButton: {
        width: 36,
        height: 36,
        borderRadius: 12,
        backgroundColor: 'rgba(26, 17, 74, 0.6)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerButtonDisabled: {
        opacity: 0.45,
    },
    crmToastWrap: {
        position: 'absolute',
        left: 20,
        right: 20,
        bottom: 34,
        minHeight: 74,
        borderRadius: 22,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.14)',
        shadowColor: '#EC4899',
        shadowOpacity: 0.25,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
        elevation: 12,
    },
    crmToastIcon: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.18)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.18)',
    },
    crmToastTitle: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '800',
        marginBottom: 2,
    },
    crmToastDesc: {
        color: 'rgba(255,255,255,0.92)',
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '600',
    },

    scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },
    teaserShareEyebrow: {
        color: '#B1A8D9',
        fontSize: 12,
        fontWeight: '600',
        letterSpacing: 1.5,
        textAlign: 'center',
        marginBottom: 12,
    },

    // Loading
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 40,
    },
    loadingCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(0, 240, 255, 0.08)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.2)',
    },
    loadingText: {
        color: '#00F0FF',
        marginTop: 24,
        fontSize: 18,
        fontWeight: '600',
    },
    errorState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 28,
        gap: 14,
    },
    errorIcon: {
        width: 72,
        height: 72,
        borderRadius: 36,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 138, 101, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(255, 138, 101, 0.24)',
    },
    errorTitle: {
        color: '#fff',
        fontSize: 22,
        fontWeight: '700',
        textAlign: 'center',
    },
    errorText: {
        color: '#B1A8D9',
        fontSize: 14,
        lineHeight: 22,
        textAlign: 'center',
    },
    errorActions: {
        width: '100%',
        gap: 12,
        marginTop: 8,
    },
    retryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#FFD700',
    },
    retryBtnText: {
        color: '#080414',
        fontSize: 15,
        fontWeight: '700',
    },
    backGhostBtn: {
        height: 46,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.2)',
        backgroundColor: 'rgba(26, 17, 74, 0.35)',
    },
    backGhostBtnText: {
        color: '#E0AAFF',
        fontSize: 14,
        fontWeight: '600',
    },
    progressTrack: {
        width: '70%',
        height: 4,
        backgroundColor: 'rgba(157, 78, 221, 0.2)',
        borderRadius: 2,
        marginTop: 20,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        backgroundColor: '#00F0FF',
        borderRadius: 2,
    },
    loadingSubText: {
        color: '#B1A8D9',
        fontSize: 13,
        marginTop: 12,
        opacity: 0.6,
    },

    // Risk Badge
    riskBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 69, 0, 0.1)',
        borderRadius: 16,
        padding: 12,
        gap: 14,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 69, 0, 0.2)',
    },
    riskScoreCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(255, 69, 0, 0.2)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#FF4500',
    },
    riskScoreText: {
        color: '#FF4500',
        fontSize: 20,
        fontWeight: '800',
    },
    riskLabel: {
        color: '#B1A8D9',
        fontSize: 12,
        letterSpacing: 0.5,
    },
    riskLevel: {
        color: '#FF4500',
        fontSize: 16,
        fontWeight: '700',
    },
    confidenceRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 10,
    },
    confidenceChip: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
    },
    confidenceChipText: {
        color: '#F2EDE5',
        fontSize: 11,
        fontWeight: '700',
    },

    // Distribution
    distributionCard: {
        paddingVertical: 24,
        marginBottom: 16,
    },
    cardTitle: {
        color: '#E0AAFF',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 16,
        letterSpacing: 0.5,
    },
    ringsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
    },
    ringWrapper: {
        alignItems: 'center',
    },

    // Reason
    reasonBanner: {
        alignItems: 'center',
        marginBottom: 20,
        paddingVertical: 12,
    },
    reasonLabel: {
        color: '#B1A8D9',
        fontSize: 13,
        marginBottom: 6,
        letterSpacing: 0.5,
    },
    reasonMain: {
        color: '#FF007F',
        fontSize: 22,
        fontWeight: '800',
        letterSpacing: 1.5,
    },

    // Stats
    statsCard: { paddingVertical: 20, marginBottom: 16 },

    // Insights
    insightsCard: { paddingVertical: 20, marginBottom: 16 },
    cardTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 16,
    },
    insightRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 12,
    },
    insightDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#FFD700',
        marginTop: 6,
    },
    insightText: {
        color: '#E0AAFF',
        fontSize: 14,
        lineHeight: 20,
        flex: 1,
    },

    // Manipulation
    manipulationCard: { paddingVertical: 20, marginBottom: 16 },
    flagItem: {
        marginBottom: 20,
        paddingBottom: 20,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(177, 168, 217, 0.08)',
    },
    flagHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    flagLabel: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    flagDesc: {
        color: '#B1A8D9',
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 10,
    },
    evidenceBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        backgroundColor: 'rgba(26, 17, 74, 0.6)',
        borderRadius: 12,
        padding: 12,
        borderLeftWidth: 3,
        borderLeftColor: '#FF4500',
    },
    evidenceText: {
        color: '#E0AAFF',
        fontSize: 13,
        fontStyle: 'italic',
        flex: 1,
        lineHeight: 18,
    },
    emptyFlagState: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderRadius: 14,
        padding: 14,
        backgroundColor: 'rgba(124, 227, 209, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(124, 227, 209, 0.14)',
    },
    emptyFlagText: {
        flex: 1,
        color: '#C5D8E6',
        fontSize: 13,
        lineHeight: 19,
    },

    // Perspectives
    perspectiveCard: { paddingVertical: 20, marginBottom: 16 },
    perspectiveItem: { gap: 8 },
    perspectiveTag: {
        alignSelf: 'flex-start',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 8,
    },
    perspectiveTagText: { fontSize: 12, fontWeight: '600' },
    perspectiveText: {
        color: '#B1A8D9',
        fontSize: 13,
        lineHeight: 20,
    },
    perspDivider: {
        height: 1,
        backgroundColor: 'rgba(177, 168, 217, 0.1)',
        marginVertical: 16,
    },

    // Reply Generator
    replyCard: { paddingVertical: 20, marginBottom: 16 },
    replyTones: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 16,
    },
    replyToneBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: 'rgba(157, 78, 221, 0.15)',
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.2)',
    },
    replyToneBtnActive: {
        backgroundColor: 'rgba(0, 240, 255, 0.12)',
        borderColor: 'rgba(0, 240, 255, 0.4)',
    },
    replyToneText: {
        color: '#E0AAFF',
        fontSize: 12,
        fontWeight: '500',
    },
    replyPreview: {
        backgroundColor: 'rgba(26, 17, 74, 0.5)',
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.15)',
        marginBottom: 12,
    },
    replyPreviewText: {
        color: '#E0AAFF',
        fontSize: 14,
        lineHeight: 20,
    },
    copyBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    copyBtnText: {
        color: '#00F0FF',
        fontSize: 13,
        fontWeight: '500',
    },

    ctaRow: {
        marginTop: 24,
    },
    whisperBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 0, 127, 0.3)',
        gap: 16,
        overflow: 'hidden',
    },
    whisperTitle: {
        color: '#FF007F',
        fontSize: 16,
        fontWeight: '700',
    },
    whisperDesc: {
        color: '#E0AAFF',
        fontSize: 13,
        marginTop: 4,
    },
});
