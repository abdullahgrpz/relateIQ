import { GlassCard } from '@/components/ui/GlassCard';
import { RoleplaySetupModal } from '@/components/ui/RoleplaySetupModal';
import { useI18n } from '@/services/i18n';
import { hasPremiumAccess } from '@/services/monetization';
import { trackEvent } from '@/services/telemetry';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Dimensions, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { height } = Dimensions.get('window');

export default function HomeScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [showRoleplayModal, setShowRoleplayModal] = useState(false);
    const { analysisHistory, profiles, quota, premiumEntitlementStatus, isTestPremiumOverrideEnabled } = useRelateStore();
    const { t } = useI18n();

    const relationshipHistory = useMemo(
        () => analysisHistory.filter((report) => report.mode === 'relationship'),
        [analysisHistory]
    );
    const relationshipProfiles = useMemo(
        () => profiles,
        [profiles]
    );
    const lastRelationshipReport = relationshipHistory[0] ?? null;
    const isPremiumActive = hasPremiumAccess({
        quotaIsPremium: quota.isPremium,
        entitlementStatus: premiumEntitlementStatus,
        testPremiumOverride: isTestPremiumOverrideEnabled,
    });
    const isPreviewOnlyPlan = !isPremiumActive && quota.dailyLimit === 0;
    const remainingAnalyses = isPremiumActive
        ? '∞'
        : isPreviewOnlyPlan
            ? t('quota.previewShort')
            : String(Math.max(0, quota.dailyLimit - quota.usedToday));
    const curiosityHooks = useMemo(
        () => [
            { icon: 'heart-circle-outline', title: t('home.hook.affection.title'), subtitle: t('home.hook.affection.sub') },
            { icon: 'shield-half-outline', title: t('home.hook.trust.title'), subtitle: t('home.hook.trust.sub') },
            { icon: 'pulse-outline', title: t('home.hook.risk.title'), subtitle: t('home.hook.risk.sub') },
        ],
        [t]
    );

    const navigateTo = (path: string, source?: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        if (path === '/upload-relationship') {
            void trackEvent('home_cta_click', {
                source: source ?? 'home',
            });
        }
        router.push(path as any);
    };

    return (
        <View style={styles.container}>
            <View style={StyleSheet.absoluteFillObject}>
                <Image
                    source={require('@/assets/images/hero-couple.png')}
                    style={styles.heroImage}
                    resizeMode="cover"
                />
                <LinearGradient
                    colors={['rgba(12, 3, 25, 0.16)', 'rgba(12, 3, 25, 0.7)', '#090312', '#090312']}
                    locations={[0, 0.42, 0.68, 1]}
                    style={StyleSheet.absoluteFillObject}
                />
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16, paddingBottom: 120 }]}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View entering={FadeInDown.duration(500)} style={styles.header}>
                    <View style={styles.headerBrand}>
                        <View style={styles.logoWrap}>
                            <Image source={require('@/assets/images/relateiq-logo.png')} style={styles.logoImage} />
                        </View>
                        <View>
                            <Text style={styles.headerEyebrow}>{t('home.eyebrow')}</Text>
                            <Text style={styles.headerTitle}>RelateIQ</Text>
                        </View>
                    </View>

                    <TouchableOpacity activeOpacity={0.85} onPress={() => navigateTo('/paywall')} style={styles.planBadge}>
                        {isPremiumActive && (
                            <LinearGradient colors={['#F7E5A4', '#D4B66B']} style={StyleSheet.absoluteFillObject} />
                        )}
                        <View style={styles.planBadgeContent}>
                            <Ionicons name="diamond-outline" size={15} color={isPremiumActive ? '#090312' : '#E8D9A8'} />
                            <Text style={[styles.planBadgeText, isPremiumActive && { color: '#090312' }]}>
                                {isPremiumActive ? t('home.plan.plusActive') : t('home.plan.plus')}
                            </Text>
                        </View>
                    </TouchableOpacity>
                </Animated.View>

                <Animated.View entering={FadeInUp.delay(60).duration(520)} style={styles.heroSpace}>
                    <Text style={styles.heroTitle}>{t('home.heroTitle')}</Text>
                    <Text style={styles.heroSubtitle}>{t('home.heroSubtitle')}</Text>
                    <Text style={styles.heroDescription}>
                        {t('home.heroDescription')}
                    </Text>
                </Animated.View>

                <Animated.View entering={FadeInUp.delay(120).duration(520)}>
                    <GlassCard style={styles.primaryCard}>
                        <View style={styles.quickStats}>
                            <View style={styles.quickStat}>
                                <Text style={styles.quickStatValue}>{relationshipHistory.length}</Text>
                                <Text style={styles.quickStatLabel}>{t('home.stat.analyses')}</Text>
                            </View>
                            <View style={styles.quickDivider} />
                            <View style={styles.quickStat}>
                                <Text style={styles.quickStatValue}>{relationshipProfiles.length}</Text>
                                <Text style={styles.quickStatLabel}>{t('home.stat.people')}</Text>
                            </View>
                            <View style={styles.quickDivider} />
                            <View style={styles.quickStat}>
                                <Text style={[styles.quickStatValue, isPreviewOnlyPlan && styles.quickStatValueCompact]}>
                                    {remainingAnalyses}
                                </Text>
                                <Text style={styles.quickStatLabel}>{t('home.stat.remaining')}</Text>
                            </View>
                        </View>

                        <TouchableOpacity activeOpacity={0.88} style={styles.primaryButton} onPress={() => navigateTo('/upload-relationship', 'home_primary')}>
                            <LinearGradient
                                colors={['#FF4FBF', '#D14DFF', '#7C3AED']}
                                start={{ x: 0, y: 0.2 }}
                                end={{ x: 1, y: 0.8 }}
                                style={StyleSheet.absoluteFillObject}
                            />
                            <Ionicons name="arrow-up-circle-outline" size={18} color="#FFFFFF" />
                            <Text style={styles.primaryButtonText}>{t('home.action.analyze')}</Text>
                        </TouchableOpacity>

                        <View style={styles.secondaryRow}>
                            <TouchableOpacity style={styles.secondaryButton} activeOpacity={0.85} onPress={() => navigateTo('/patterns')}>
                                <Ionicons name="pulse-outline" size={18} color="#9FB8FF" />
                                <Text style={styles.secondaryButtonText}>{t('home.action.memory')}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.secondaryButton, styles.secondaryButtonAccent]} activeOpacity={0.85} onPress={() => setShowRoleplayModal(true)}>
                                <Ionicons name="chatbubbles-outline" size={18} color="#00F0FF" />
                                <Text style={styles.secondaryButtonText}>{t('home.action.practice')}</Text>
                            </TouchableOpacity>
                        </View>
                    </GlassCard>
                </Animated.View>
                {lastRelationshipReport ? (
                    <Animated.View entering={FadeInUp.delay(180).duration(520)}>
                        <GlassCard style={styles.lastReportCard}>
                            <View style={styles.lastReportHeader}>
                                <View>
                                    <Text style={styles.sectionEyebrow}>{t('home.lastReport.eyebrow')}</Text>
                                    <Text style={styles.sectionTitle}>{t('home.lastReport.title')}</Text>
                                </View>
                                <View
                                    style={[
                                        styles.riskPill,
                                        {
                                            backgroundColor:
                                                lastRelationshipReport.riskScore > 60 ? 'rgba(255,155,133,0.12)' : 'rgba(105,210,176,0.12)',
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.riskPillText,
                                            { color: lastRelationshipReport.riskScore > 60 ? '#FF9B85' : '#69D2B0' },
                                        ]}
                                    >
                                        {t('home.lastReport.risk', { score: lastRelationshipReport.riskScore })}
                                    </Text>
                                </View>
                            </View>

                            <Text style={styles.lastReportReason}>{lastRelationshipReport.disputeReason}</Text>
                            <Text style={styles.lastReportSummary} numberOfLines={3}>
                                {lastRelationshipReport.summary}
                            </Text>

                            <View style={styles.lastReportFooter}>
                                <TouchableOpacity activeOpacity={0.85} onPress={() => navigateTo(`/report?id=${lastRelationshipReport.id}`)}>
                                    <Text style={styles.lastReportLink}>{t('home.lastReport.open')}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity activeOpacity={0.85} onPress={() => navigateTo('/privacy')}>
                                    <Text style={styles.lastReportLinkMuted}>{t('home.lastReport.privacy')}</Text>
                                </TouchableOpacity>
                            </View>
                        </GlassCard>
                    </Animated.View>
                ) : (
                    <Animated.View entering={FadeInUp.delay(180).duration(520)}>
                        <GlassCard style={[styles.lastReportCard, { alignItems: 'center', paddingVertical: 32 }]}>
                            <View style={[styles.logoWrap, { width: 64, height: 64, borderRadius: 32, marginBottom: 16, backgroundColor: 'rgba(201, 143, 255, 0.1)' }]}>
                                <Ionicons name="chatbubbles-outline" size={32} color="#C79DFF" />
                            </View>
                            <Text style={[styles.sectionTitle, { textAlign: 'center' }]}>{t('home.empty.title')}</Text>
                            <Text style={[styles.heroDescription, { textAlign: 'center', marginTop: 8 }]}>
                                {t('home.empty.description')}
                            </Text>
                            <View style={styles.hookGrid}>
                                {curiosityHooks.map((hook) => (
                                    <View key={hook.title} style={styles.hookCard}>
                                        <Ionicons name={hook.icon as any} size={16} color="#FFB4E8" />
                                        <View style={styles.hookTextWrap}>
                                            <Text style={styles.hookTitle}>{hook.title}</Text>
                                            <Text style={styles.hookSubtitle}>{hook.subtitle}</Text>
                                        </View>
                                    </View>
                                ))}
                            </View>
                            <TouchableOpacity activeOpacity={0.85} onPress={() => navigateTo('/upload-relationship', 'home_empty')} style={[styles.primaryButton, { height: 48, marginTop: 20, width: '100%', borderRadius: 16 }]}>
                                <LinearGradient colors={['rgba(201, 143, 255, 0.15)', 'rgba(201, 143, 255, 0.05)']} style={StyleSheet.absoluteFillObject} />
                                <Ionicons name="add-circle-outline" size={20} color="#C79DFF" />
                                <Text style={[styles.primaryButtonText, { color: '#C79DFF', fontSize: 15 }]}>{t('home.empty.cta')}</Text>
                            </TouchableOpacity>
                        </GlassCard>
                    </Animated.View>
                )}
            </ScrollView>

            <RoleplaySetupModal visible={showRoleplayModal} onClose={() => setShowRoleplayModal(false)} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#090312',
    },
    heroImage: {
        width: '100%',
        height: height * 0.72,
        opacity: 0.92,
    },
    scrollContent: {
        paddingHorizontal: 20,
        gap: 18,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerBrand: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    logoWrap: {
        width: 46,
        height: 46,
        borderRadius: 16,
        backgroundColor: 'rgba(33, 10, 52, 0.38)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.14)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    logoImage: {
        width: 34,
        height: 34,
    },
    headerEyebrow: {
        color: '#D7B6FF',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.2,
    },
    headerTitle: {
        color: '#FFFFFF',
        fontSize: 22,
        fontWeight: '800',
        letterSpacing: -0.4,
    },
    planBadge: {
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 16,
        backgroundColor: 'rgba(232, 217, 168, 0.08)',
        borderWidth: 1.5,
        borderColor: 'rgba(232, 217, 168, 0.4)',
        overflow: 'hidden',
    },
    planBadgeContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    planBadgeText: {
        color: '#E8D9A8',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.8,
    },
    heroSpace: {
        minHeight: 220,
        justifyContent: 'flex-start',
        paddingTop: 24,
        paddingHorizontal: 6,
    },
    heroTitle: {
        color: '#FFFFFF',
        fontSize: 30,
        fontWeight: '900',
        lineHeight: 36,
        letterSpacing: -0.8,
        textShadowColor: 'rgba(0,0,0,0.55)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 14,
    },
    heroSubtitle: {
        marginTop: 6,
        color: '#DDE8EE',
        fontSize: 24,
        fontWeight: '700',
        lineHeight: 30,
    },
    heroDescription: {
        marginTop: 14,
        maxWidth: 320,
        color: '#E5D5F7',
        fontSize: 14,
        lineHeight: 21,
    },
    hookGrid: {
        marginTop: 14,
        width: '100%',
        gap: 8,
    },
    hookCard: {
        width: '100%',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 180, 232, 0.22)',
        backgroundColor: 'rgba(255, 180, 232, 0.09)',
        paddingHorizontal: 12,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    hookTextWrap: {
        flex: 1,
        gap: 2,
    },
    hookTitle: {
        color: '#FEE9F8',
        fontSize: 13,
        fontWeight: '700',
    },
    hookSubtitle: {
        color: '#DDBBDE',
        fontSize: 11,
        lineHeight: 16,
    },
    primaryCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.86)',
        borderColor: 'rgba(201, 143, 255, 0.18)',
        gap: 16,
    },
    quickStats: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    quickStat: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
    },
    quickStatValue: {
        color: '#FFFFFF',
        fontSize: 22,
        fontWeight: '800',
    },
    quickStatValueCompact: {
        fontSize: 13,
        lineHeight: 16,
        textAlign: 'center',
    },
    quickStatLabel: {
        color: '#CCB5F1',
        fontSize: 11,
        fontWeight: '600',
    },
    quickDivider: {
        width: 1,
        height: 30,
        backgroundColor: 'rgba(201, 143, 255, 0.2)',
    },
    primaryButton: {
        height: 54,
        borderRadius: 18,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        shadowColor: '#FF4FBF',
        shadowOffset: { width: 0, height: 9 },
        shadowOpacity: 0.28,
        shadowRadius: 16,
        elevation: 10,
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '800',
    },
    secondaryRow: {
        flexDirection: 'row',
        gap: 10,
    },
    secondaryButton: {
        flex: 1,
        borderRadius: 16,
        paddingVertical: 13,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.18)',
        backgroundColor: 'rgba(255,255,255,0.05)',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    secondaryButtonAccent: {
        borderColor: 'rgba(255, 148, 214, 0.34)',
        backgroundColor: 'rgba(255, 125, 225, 0.12)',
    },
    secondaryButtonText: {
        color: '#F1D7FF',
        fontSize: 12,
        fontWeight: '700',
    },
    checkInCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.84)',
        borderColor: 'rgba(201, 143, 255, 0.18)',
        gap: 14,
    },
    checkInHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    sectionEyebrow: {
        color: '#C79DFF',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.4,
        marginBottom: 5,
    },
    sectionTitle: {
        color: '#F5FBFF',
        fontSize: 18,
        fontWeight: '700',
    },
    streakChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderColor: 'rgba(244, 201, 93, 0.22)',
        backgroundColor: 'rgba(244, 201, 93, 0.08)',
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
    },
    streakChipText: {
        color: '#F4C95D',
        fontSize: 12,
        fontWeight: '700',
    },
    moodGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 16,
    },
    moodChip: {
        width: '48%',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.16)',
        backgroundColor: 'rgba(255,255,255,0.04)',
        paddingHorizontal: 12,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    moodChipText: {
        color: '#D8C8F2',
        fontSize: 13,
        fontWeight: '700',
    },
    lastReportCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.84)',
        borderColor: 'rgba(201, 143, 255, 0.18)',
        gap: 12,
    },
    lastReportHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
    },
    riskPill: {
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
    },
    riskPillText: {
        fontSize: 12,
        fontWeight: '700',
    },
    lastReportReason: {
        color: '#FFFFFF',
        fontSize: 20,
        fontWeight: '800',
    },
    lastReportSummary: {
        color: '#D6C7EC',
        fontSize: 14,
        lineHeight: 20,
    },
    lastReportFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
    },
    lastReportLink: {
        color: '#FF7DE1',
        fontSize: 13,
        fontWeight: '700',
    },
    lastReportLinkMuted: {
        color: '#C5AFE7',
        fontSize: 13,
        fontWeight: '600',
    },
});
