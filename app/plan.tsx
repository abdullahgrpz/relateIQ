import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { interpolate, useI18n } from '@/services/i18n';
import { hasPremiumAccess, isFeatureLockedForFreeUser } from '@/services/monetization';
import { openPaywallForFeature } from '@/services/premiumFlow';
import { useRelateStore } from '@/store/useRelateStore';
import { getCompletedGuidedRepairCount, getCurrentGuidedRepairStep } from '@/utils/guidedRepair';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';

const getStepAccent = (status: 'pending' | 'active' | 'completed') => {
    if (status === 'completed') return '#7CE3D1';
    if (status === 'active') return '#F2C879';
    return '#8CA0BA';
};

export default function PlanScreen() {
    const { t } = useI18n();
    const router = useRouter();
    const {
        currentReport,
        ensureGuidedRepairSession,
        getGuidedRepairSession,
        quota,
        premiumEntitlementStatus,
        isTestPremiumOverrideEnabled,
        toggleGuidedRepairStep,
        setGuidedRepairPaused,
        setGuidedRepairReminders,
    } = useRelateStore();
    const guidedRepairLocked = isFeatureLockedForFreeUser(
        'guided_repair',
        hasPremiumAccess({
            quotaIsPremium: quota.isPremium,
            entitlementStatus: premiumEntitlementStatus,
            testPremiumOverride: isTestPremiumOverrideEnabled,
        })
    );

    useEffect(() => {
        if (!currentReport) return;
        ensureGuidedRepairSession(currentReport.id, currentReport.dayPlan);
    }, [currentReport, ensureGuidedRepairSession]);

    const session = useMemo(
        () => (currentReport ? getGuidedRepairSession(currentReport.id) : null),
        [currentReport, getGuidedRepairSession]
    );

    const completedCount = getCompletedGuidedRepairCount(session);
    const currentStep = getCurrentGuidedRepairStep(session);

    if (!currentReport || !session) {
        return (
            <View style={styles.container}>
                <LinearGradient colors={['#071018', '#0D1622', '#060B12']} style={StyleSheet.absoluteFillObject} />
                <SafeAreaView style={styles.safeArea}>
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                            <Ionicons name="chevron-back" size={24} color="#F4F7FB" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>{t('plan.title')}</Text>
                        <View style={{ width: 28 }} />
                    </View>

                    <View style={styles.emptyState}>
                        <View style={styles.emptyIcon}>
                            <Ionicons name="compass-outline" size={28} color="#7CE3D1" />
                        </View>
                        <Text style={styles.emptyTitle}>{t('plan.empty.title')}</Text>
                        <Text style={styles.emptyText}>
                            {t('plan.empty.text')}
                        </Text>
                        <NeonButton title={t('plan.empty.btn')} onPress={() => router.push('/upload' as any)} fullWidth />
                    </View>
                </SafeAreaView>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <LinearGradient colors={['#071018', '#0D1622', '#060B12']} style={StyleSheet.absoluteFillObject} />
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={24} color="#F4F7FB" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{t('plan.title')}</Text>
                    <TouchableOpacity style={styles.reportBtn} onPress={() => router.push('/report' as any)}>
                        <Ionicons name="document-text-outline" size={18} color="#8CA0BA" />
                    </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    {guidedRepairLocked ? (
                        <Animated.View entering={FadeInDown.duration(500)}>
                            <GlassCard style={styles.summaryCard}>
                                <Text style={styles.eyebrow}>{t('plan.eyebrow')}</Text>
                                <Text style={styles.summaryTitle}>{t('plan.summaryTitle')}</Text>
                                <Text style={styles.summaryText}>
                                    {t('plan.summaryText')}
                                </Text>
                                <NeonButton
                                    title={t('premium.unlock_now')}
                                    onPress={() =>
                                        openPaywallForFeature({
                                            feature: 'guided_repair',
                                            sourceRoute: '/plan',
                                            reportId: currentReport.id,
                                        })
                                    }
                                    fullWidth
                                />
                            </GlassCard>
                        </Animated.View>
                    ) : (
                        <>
                    <Animated.View entering={FadeInDown.duration(500)}>
                        <GlassCard style={styles.summaryCard}>
                            <Text style={styles.eyebrow}>{t('plan.eyebrow')}</Text>
                            <Text style={styles.summaryTitle}>{t('plan.summaryTitle')}</Text>
                            <Text style={styles.summaryText}>
                                {t('plan.summaryText')}
                            </Text>

                            <View style={styles.summaryStats}>
                                <View style={styles.summaryStat}>
                                    <Text style={styles.summaryValue}>{completedCount}/{session.steps.length}</Text>
                                    <Text style={styles.summaryLabel}>{t('plan.stat.completed')}</Text>
                                </View>
                                <View style={styles.summaryDivider} />
                                <View style={styles.summaryStat}>
                                    <Text style={styles.summaryValue}>{currentStep?.day ?? '-'}</Text>
                                    <Text style={styles.summaryLabel}>{t('plan.stat.active')}</Text>
                                </View>
                                <View style={styles.summaryDivider} />
                                <View style={styles.summaryStat}>
                                    <Text style={styles.summaryValue}>{session.paused ? t('plan.status.paused') : t('plan.status.active')}</Text>
                                    <Text style={styles.summaryLabel}>{t('plan.stat.status')}</Text>
                                </View>
                            </View>
                        </GlassCard>
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(120).duration(500)}>
                        <GlassCard style={styles.controlCard}>
                            <View style={styles.controlRow}>
                                <View style={styles.controlCopy}>
                                    <Text style={styles.controlTitle}>{t('plan.control.flowTitle')}</Text>
                                    <Text style={styles.controlDesc}>
                                        {t('plan.control.flowDesc')}
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    style={[styles.pauseBtn, session.paused && styles.pauseBtnActive]}
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setGuidedRepairPaused(session.reportId, !session.paused);
                                    }}
                                >
                                    <Text style={[styles.pauseBtnText, session.paused && styles.pauseBtnTextActive]}>
                                        {session.paused ? t('plan.btn.resume') : t('plan.btn.pause')}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.controlDivider} />

                            <View style={styles.controlRow}>
                                <View style={styles.controlCopy}>
                                    <Text style={styles.controlTitle}>{t('plan.control.reminderTitle')}</Text>
                                    <Text style={styles.controlDesc}>
                                        {t('plan.control.reminderDesc')}
                                    </Text>
                                </View>
                                <Switch
                                    value={session.remindersEnabled}
                                    onValueChange={(enabled) => {
                                        Haptics.selectionAsync();
                                        void setGuidedRepairReminders(session.reportId, enabled);
                                    }}
                                    trackColor={{ false: 'rgba(177, 168, 217, 0.18)', true: 'rgba(124, 227, 209, 0.36)' }}
                                    thumbColor={session.remindersEnabled ? '#7CE3D1' : '#E9EEF4'}
                                />
                            </View>
                        </GlassCard>
                    </Animated.View>

                    <Animated.View entering={FadeIn.delay(180).duration(500)}>
                        <Text style={styles.sectionTitle}>{t('plan.section.steps')}</Text>
                    </Animated.View>

                    {session.steps.map((step, index) => {
                        const accent = getStepAccent(step.status);
                        return (
                            <Animated.View key={step.day} entering={FadeInUp.delay(240 + index * 80).duration(420)}>
                                <GlassCard style={styles.stepCard}>
                                    <View style={styles.stepHeader}>
                                        <View style={[styles.stepBadge, { backgroundColor: `${accent}16` }]}>
                                            <Text style={[styles.stepBadgeText, { color: accent }]}>{interpolate(t('plan.step.day'), { day: step.day.toString() })}</Text>
                                        </View>
                                        <Text style={[styles.stepState, { color: accent }]}>
                                            {step.status === 'completed' ? t('plan.step.status.completed') : step.status === 'active' ? t('plan.step.status.active') : t('plan.step.status.pending')}
                                        </Text>
                                    </View>

                                    <Text style={styles.stepTitle}>{step.title}</Text>
                                    <Text style={styles.stepDesc}>{step.description}</Text>

                                    {step.hasMessage && (
                                        <View style={styles.messageHint}>
                                            <Ionicons name={step.messageType === 'mail' ? 'mail-outline' : step.messageType === 'call' ? 'call-outline' : 'chatbubble-outline'} size={14} color="#8CA0BA" />
                                            <Text style={styles.messageHintText}>{t('plan.step.hint')}</Text>
                                        </View>
                                    )}

                                    <TouchableOpacity
                                        style={[styles.stepActionBtn, step.status === 'completed' && styles.stepActionBtnCompleted]}
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            toggleGuidedRepairStep(session.reportId, step.day);
                                        }}
                                    >
                                        <Ionicons
                                            name={step.status === 'completed' ? 'refresh-outline' : 'checkmark-outline'}
                                            size={16}
                                            color={step.status === 'completed' ? '#08111B' : '#F4F7FB'}
                                        />
                                        <Text style={[styles.stepActionText, step.status === 'completed' && styles.stepActionTextCompleted]}>
                                            {step.status === 'completed' ? t('plan.step.btn.reopen') : t('plan.step.btn.complete')}
                                        </Text>
                                    </TouchableOpacity>
                                </GlassCard>
                            </Animated.View>
                        );
                    })}
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#060B12' },
    safeArea: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 10,
        paddingBottom: 14,
    },
    backButton: { padding: 4 },
    reportBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.04)',
    },
    headerTitle: {
        color: '#F4F7FB',
        fontSize: 20,
        fontWeight: '700',
    },
    content: {
        paddingHorizontal: 20,
        paddingBottom: 40,
        gap: 14,
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 24,
        gap: 14,
    },
    emptyIcon: {
        width: 72,
        height: 72,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(124, 227, 209, 0.12)',
    },
    emptyTitle: {
        color: '#F4F7FB',
        fontSize: 22,
        fontWeight: '700',
    },
    emptyText: {
        color: '#AFC0CF',
        fontSize: 14,
        lineHeight: 22,
    },
    summaryCard: {
        backgroundColor: 'rgba(10, 20, 30, 0.95)',
        borderColor: 'rgba(124, 227, 209, 0.15)',
        padding: 20,
    },
    eyebrow: {
        color: '#7CE3D1',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.2,
        marginBottom: 10,
    },
    summaryTitle: {
        color: '#F4F7FB',
        fontSize: 21,
        lineHeight: 28,
        fontWeight: '800',
    },
    summaryText: {
        color: '#B9C6D6',
        fontSize: 13,
        lineHeight: 20,
        marginTop: 8,
    },
    summaryStats: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 18,
    },
    summaryStat: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
    },
    summaryValue: {
        color: '#F4F7FB',
        fontSize: 18,
        fontWeight: '800',
        textAlign: 'center',
    },
    summaryLabel: {
        color: '#8CA0BA',
        fontSize: 11,
        textAlign: 'center',
    },
    summaryDivider: {
        width: 1,
        height: 36,
        backgroundColor: 'rgba(177, 168, 217, 0.1)',
    },
    controlCard: {
        backgroundColor: 'rgba(10, 20, 30, 0.95)',
        borderColor: 'rgba(177, 168, 217, 0.12)',
        padding: 18,
        gap: 14,
    },
    controlRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    controlCopy: {
        flex: 1,
        gap: 4,
    },
    controlTitle: {
        color: '#F4F7FB',
        fontSize: 15,
        fontWeight: '700',
    },
    controlDesc: {
        color: '#8CA0BA',
        fontSize: 12,
        lineHeight: 18,
    },
    controlDivider: {
        height: 1,
        backgroundColor: 'rgba(177, 168, 217, 0.08)',
    },
    pauseBtn: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.15)',
    },
    pauseBtnActive: {
        backgroundColor: '#7CE3D1',
        borderColor: '#7CE3D1',
    },
    pauseBtnText: {
        color: '#F4F7FB',
        fontSize: 12,
        fontWeight: '700',
    },
    pauseBtnTextActive: {
        color: '#08111B',
    },
    sectionTitle: {
        color: '#8CA0BA',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.1,
        marginTop: 4,
    },
    stepCard: {
        backgroundColor: 'rgba(10, 20, 30, 0.95)',
        borderColor: 'rgba(177, 168, 217, 0.1)',
        padding: 18,
        gap: 10,
    },
    stepHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    stepBadge: {
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    stepBadgeText: {
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    stepState: {
        fontSize: 12,
        fontWeight: '700',
    },
    stepTitle: {
        color: '#F4F7FB',
        fontSize: 17,
        fontWeight: '700',
    },
    stepDesc: {
        color: '#B9C6D6',
        fontSize: 13,
        lineHeight: 20,
    },
    messageHint: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: 'rgba(17, 34, 48, 0.92)',
    },
    messageHintText: {
        flex: 1,
        color: '#8CA0BA',
        fontSize: 12,
        lineHeight: 17,
    },
    stepActionBtn: {
        marginTop: 4,
        height: 46,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.06)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.12)',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
    },
    stepActionBtnCompleted: {
        backgroundColor: '#7CE3D1',
        borderColor: '#7CE3D1',
    },
    stepActionText: {
        color: '#F4F7FB',
        fontSize: 13,
        fontWeight: '700',
    },
    stepActionTextCompleted: {
        color: '#08111B',
    },
});
