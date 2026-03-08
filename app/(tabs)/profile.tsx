import { GlassCard } from '@/components/ui/GlassCard';
import { getBillingConfigurationStatus } from '@/services/appConfig';
import { flushCloudSync } from '@/services/cloudSync';
import { getLocaleOptions, useI18n } from '@/services/i18n';
import { hasLegalLink, openLegalLink } from '@/services/legal';
import { hasPremiumAccess } from '@/services/monetization';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuthentication from 'expo-local-authentication';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Image as RNImage, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ProfileScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const {
        analysisHistory,
        profiles,
        quota,
        premiumEntitlementStatus,
        isTestPremiumOverrideEnabled,
        setTestPremiumOverrideEnabled,
        resetAppState,
        isAppLockEnabled,
        setAppLockEnabled,
        appLocale,
        setAppLocale,
    } = useRelateStore();
    const { t } = useI18n();
    const localeOptions = getLocaleOptions();
    const [isLanguageMenuOpen, setIsLanguageMenuOpen] = useState(false);
    const billingStatus = getBillingConfigurationStatus();
    const showTestPremiumCard = billingStatus !== 'ready';
    const relationshipHistory = useMemo(() => analysisHistory.filter((report) => report.mode === 'relationship'), [analysisHistory]);
    const relationshipProfiles = useMemo(() => profiles.filter((profile) => profile.type === 'relationship'), [profiles]);
    const isPremiumActive = useMemo(() => hasPremiumAccess({
        quotaIsPremium: quota.isPremium,
        entitlementStatus: premiumEntitlementStatus,
        testPremiumOverride: isTestPremiumOverrideEnabled,
    }), [isTestPremiumOverrideEnabled, premiumEntitlementStatus, quota.isPremium]);
    const menuItems = useMemo(() => {
        const items = [
            { icon: 'shield-checkmark-outline', label: t('profile.privacyCenter'), color: '#7CE3D1', action: 'privacy' },
            { icon: 'analytics-outline', label: t('profile.memoryPatterns'), color: '#9FB8FF', action: 'patterns' },
            { icon: 'briefcase-outline', label: t('profile.businessWorkspace'), color: '#8CD3FF', action: 'crm' },
            { icon: 'diamond-outline', label: t('profile.upgrade'), color: '#FF007F', isPremium: true, action: 'paywall' },
        ];

        if (hasLegalLink('privacy')) {
            items.push({
                icon: 'document-text-outline',
                label: t('profile.privacyPolicy'),
                color: '#B1A8D9',
                action: 'privacy-link',
            });
        }

        if (hasLegalLink('terms')) {
            items.push({
                icon: 'reader-outline',
                label: t('profile.terms'),
                color: '#B1A8D9',
                action: 'terms-link',
            });
        }

        items.push({ icon: 'trash-outline', label: t('profile.deleteAll'), color: '#FF4500', action: 'delete' });
        return items;
    }, [t]);

    // Compute insight stats from analysis history — MY CREATIVE ADDITION
    const insights = useMemo(() => {
        if (relationshipHistory.length === 0) return null;
        const totalRisk = relationshipHistory.reduce((acc, r) => acc + r.riskScore, 0);
        const avgRisk = Math.round(totalRisk / relationshipHistory.length);
        const totalFlags = relationshipHistory.reduce((acc, r) => acc + r.manipulationFlags.length, 0);
        const highRiskCount = relationshipHistory.filter(r => r.riskScore > 70).length;
        const avgYou = Math.round(relationshipHistory.reduce((acc, r) => acc + r.youPercent, 0) / relationshipHistory.length);
        return { avgRisk, totalFlags, highRiskCount, avgYou };
    }, [relationshipHistory]);

    // Achievement badges — MY CREATIVE ADDITION
    const badges = useMemo(() => {
        const result: { icon: string; label: string; color: string; unlocked: boolean }[] = [
            { icon: 'rocket', label: t('profile.badge.firstAnalysis'), color: '#00F0FF', unlocked: relationshipHistory.length >= 1 },
            { icon: 'flame', label: t('profile.badge.fiveAnalyses'), color: '#FF007F', unlocked: relationshipHistory.length >= 5 },
            { icon: 'star', label: t('profile.badge.tenAnalyses'), color: '#FFD700', unlocked: relationshipHistory.length >= 10 },
            { icon: 'shield-checkmark', label: t('profile.badge.redFlagHunter'), color: '#9D4EDD', unlocked: relationshipHistory.some(r => r.manipulationFlags.length >= 3) },
            { icon: 'heart', label: t('profile.badge.healthyConnection'), color: '#25D366', unlocked: relationshipHistory.some(r => r.riskScore <= 20) },
            { icon: 'pulse', label: t('profile.badge.patternTracker'), color: '#9FB8FF', unlocked: relationshipHistory.length >= 3 },
        ];
        return result;
    }, [relationshipHistory, t]);

    const handleMenuItem = (action: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        switch (action) {
            case 'privacy':
                router.push('/privacy' as any);
                break;
            case 'patterns':
                router.push('/patterns' as any);
                break;
            case 'crm':
                router.push('/crm' as any);
                break;
            case 'paywall':
                router.push('/paywall' as any);
                break;
            case 'privacy-link':
                void openLegalLink('privacy');
                break;
            case 'terms-link':
                void openLegalLink('terms');
                break;
            case 'delete':
                Alert.alert(
                    t('profile.deleteAll.title'),
                    t('profile.deleteAll.desc'),
                    [
                        { text: t('common.cancel'), style: 'cancel' },
                        {
                            text: t('common.delete'),
                            style: 'destructive',
                            onPress: async () => {
                                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                                await resetAppState();
                                router.replace('/onboarding' as any);
                            },
                        },
                    ]
                );
                break;
        }
    };

    const planLabel = isPremiumActive ? t('profile.premium') : t('profile.free');
    const planColor = isPremiumActive ? '#FFD700' : '#B1A8D9';
    const quotaText = isPremiumActive ? '∞' : `${quota.usedToday}/${quota.dailyLimit}`;

    const handleToggleTestPremium = async (enabled: boolean) => {
        setTestPremiumOverrideEnabled(enabled);
        Haptics.notificationAsync(
            enabled
                ? Haptics.NotificationFeedbackType.Success
                : Haptics.NotificationFeedbackType.Warning
        );
        try {
            await flushCloudSync('test_premium_toggle');
        } catch {
            // sync can retry in background
        }
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#0D0620', '#1A114A', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />
            <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
                <Text style={styles.headerTitle}>{t('profile.title')}</Text>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {/* User Avatar — Logo instead of generic icon */}
                <Animated.View entering={FadeIn.delay(100).duration(600)} style={styles.avatarSection}>
                    <View style={styles.avatar}>
                        <RNImage source={require('@/assets/images/relateiq-logo.png')} style={styles.avatarImage} />
                    </View>
                    <Text style={styles.userName}>{t('profile.userLabel')}</Text>
                    <TouchableOpacity
                        style={[styles.planBadge, isPremiumActive && styles.planBadgePremium]}
                        onPress={() => { if (!isPremiumActive) router.push('/paywall' as any); }}
                    >
                        <Ionicons name={isPremiumActive ? 'diamond' : 'sparkles'} size={12} color={planColor} />
                        <Text style={[styles.planText, { color: planColor }]}>{planLabel}</Text>
                    </TouchableOpacity>
                </Animated.View>

                {/* Stats */}
                <Animated.View entering={FadeInDown.delay(200).duration(600)}>
                    <GlassCard style={styles.statsCard}>
                        <View style={styles.statItem}>
                            <Text style={styles.statValue}>{relationshipHistory.length}</Text>
                            <Text style={styles.statLabel}>{t('profile.stat.analyses')}</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Text style={styles.statValue}>{relationshipProfiles.length}</Text>
                            <Text style={styles.statLabel}>{t('profile.stat.people')}</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Text style={[styles.statValue, { color: planColor }]}>{quotaText}</Text>
                            <Text style={styles.statLabel}>{t('profile.stat.quota')}</Text>
                        </View>
                    </GlassCard>
                </Animated.View>

                {/* Insight Summary — MY CREATIVE ADDITION */}
                {insights && (
                    <Animated.View entering={FadeInDown.delay(300).duration(600)}>
                        <Text style={styles.sectionTitle}>{t('profile.section.stats')}</Text>
                        <GlassCard style={styles.insightsCard}>
                            <View style={styles.insightRow}>
                                <View style={[styles.insightDot, { backgroundColor: insights.avgRisk > 60 ? '#FF5252' : insights.avgRisk > 30 ? '#FFC107' : '#25D366' }]} />
                                <Text style={styles.insightLabel}>{t('profile.insight.avgRisk')}</Text>
                                <Text style={[styles.insightValue, { color: insights.avgRisk > 60 ? '#FF5252' : insights.avgRisk > 30 ? '#FFC107' : '#25D366' }]}>{insights.avgRisk}</Text>
                            </View>
                            <View style={styles.insightRow}>
                                <View style={[styles.insightDot, { backgroundColor: '#FF007F' }]} />
                                <Text style={styles.insightLabel}>{t('profile.insight.totalFlags')}</Text>
                                <Text style={[styles.insightValue, { color: '#FF007F' }]}>{insights.totalFlags}</Text>
                            </View>
                            <View style={styles.insightRow}>
                                <View style={[styles.insightDot, { backgroundColor: '#00F0FF' }]} />
                                <Text style={styles.insightLabel}>{t('profile.insight.avgFairness')}</Text>
                                <Text style={[styles.insightValue, { color: '#00F0FF' }]}>%{insights.avgYou}</Text>
                            </View>
                            <View style={styles.insightRow}>
                                <View style={[styles.insightDot, { backgroundColor: '#FFD700' }]} />
                                <Text style={styles.insightLabel}>{t('profile.insight.highRisk')}</Text>
                                <Text style={[styles.insightValue, { color: '#FFD700' }]}>{insights.highRiskCount}</Text>
                            </View>
                        </GlassCard>
                    </Animated.View>
                )}

                {/* Achievement Badges — MY CREATIVE ADDITION */}
                <Animated.View entering={FadeInUp.delay(400).duration(600)}>
                    <Text style={styles.sectionTitle}>{t('profile.section.achievements')}</Text>
                    <View style={styles.badgesGrid}>
                        {badges.map((badge, i) => (
                            <View key={i} style={[styles.badgeItem, !badge.unlocked && styles.badgeLocked]}>
                                <View style={[styles.badgeIcon, { backgroundColor: badge.unlocked ? `${badge.color}20` : 'rgba(26, 17, 74, 0.3)' }]}>
                                    <Ionicons name={badge.icon as any} size={20} color={badge.unlocked ? badge.color : 'rgba(177, 168, 217, 0.2)'} />
                                </View>
                                <Text style={[styles.badgeLabel, !badge.unlocked && { opacity: 0.3 }]}>{badge.label}</Text>
                            </View>
                        ))}
                    </View>
                </Animated.View>

                {/* Menu */}
                <Animated.View entering={FadeInDown.delay(500).duration(600)}>
                    <Text style={styles.sectionTitle}>{t('profile.section.security')}</Text>
                    <GlassCard style={[styles.menuCard, { marginBottom: 16 }]}>
                        <View style={styles.menuItem}>
                            <View style={[styles.menuIconBg, { backgroundColor: `rgba(0, 240, 255, 0.12)` }]}>
                                <Ionicons name="lock-closed-outline" size={20} color="#00F0FF" />
                            </View>
                            <Text style={styles.menuLabel}>{t('profile.appLock')}</Text>
                            <Switch
                                value={isAppLockEnabled}
                                onValueChange={async (value) => {
                                    if (value) {
                                        const hasHardware = await LocalAuthentication.hasHardwareAsync();
                                        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
                                        if (!hasHardware || !isEnrolled) {
                                            Alert.alert(t('profile.appLockUnsupported.title'), t('profile.appLockUnsupported.desc'));
                                            return;
                                        }
                                    }
                                    setAppLockEnabled(value);
                                    Haptics.notificationAsync(value ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
                                }}
                                trackColor={{ false: 'rgba(177, 168, 217, 0.2)', true: 'rgba(0, 240, 255, 0.5)' }}
                                thumbColor={isAppLockEnabled ? '#00F0FF' : '#B1A8D9'}
                            />
                        </View>
                    </GlassCard>

                    <Text style={styles.sectionTitle}>{t('profile.section.language')}</Text>
                    <GlassCard style={[styles.menuCard, { padding: 16, marginBottom: 16 }]}>
                        <TouchableOpacity
                            style={styles.localePickerTrigger}
                            onPress={() => setIsLanguageMenuOpen((open) => !open)}
                            activeOpacity={0.85}
                        >
                            <View style={styles.localePickerTextWrap}>
                                <Text style={styles.localePickerLabel}>{t('profile.languagePicker.label')}</Text>
                                <Text style={styles.localePickerValue}>
                                    {localeOptions.find((option) => option.value === appLocale)?.nativeLabel ?? appLocale}
                                </Text>
                            </View>
                            <Ionicons
                                name={isLanguageMenuOpen ? 'chevron-up' : 'chevron-down'}
                                size={18}
                                color="#B1A8D9"
                            />
                        </TouchableOpacity>
                        {isLanguageMenuOpen ? (
                            <View style={styles.localeMenu}>
                                {localeOptions.map((option) => {
                                    const isActive = appLocale === option.value;
                                    return (
                                        <TouchableOpacity
                                            key={option.value}
                                            style={[styles.localeOptionRow, isActive && styles.localeOptionRowActive]}
                                            onPress={() => {
                                                setAppLocale(option.value);
                                                setIsLanguageMenuOpen(false);
                                                Haptics.selectionAsync();
                                            }}
                                            activeOpacity={0.85}
                                        >
                                            <View style={styles.localeOptionTextWrap}>
                                                <Text style={[styles.localeNative, isActive && styles.localeNativeActive]}>
                                                    {option.nativeLabel}
                                                </Text>
                                            </View>
                                            {isActive ? <Ionicons name="checkmark-circle" size={18} color="#00F0FF" /> : null}
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        ) : null}
                    </GlassCard>

                    {showTestPremiumCard && (
                        <>
                            <Text style={styles.sectionTitle}>{t('profile.section.testing')}</Text>
                            <GlassCard style={[styles.menuCard, { padding: 16, marginBottom: 16 }]}>
                                <View style={styles.testPremiumHeader}>
                                    <View style={styles.testPremiumTextWrap}>
                                        <Text style={styles.testPremiumTitle}>{t('profile.testPremium.title')}</Text>
                                        <Text style={styles.testPremiumDesc}>{t('profile.testPremium.desc')}</Text>
                                    </View>
                                    <Switch
                                        value={isTestPremiumOverrideEnabled}
                                        onValueChange={(value) => { void handleToggleTestPremium(value); }}
                                        trackColor={{ false: 'rgba(177, 168, 217, 0.2)', true: 'rgba(255, 215, 0, 0.45)' }}
                                        thumbColor={isTestPremiumOverrideEnabled ? '#FFD700' : '#B1A8D9'}
                                    />
                                </View>
                                <View style={styles.testPremiumState}>
                                    <Ionicons
                                        name={isTestPremiumOverrideEnabled ? 'diamond' : 'sparkles-outline'}
                                        size={16}
                                        color={isTestPremiumOverrideEnabled ? '#FFD700' : '#B1A8D9'}
                                    />
                                    <Text style={styles.testPremiumStateText}>
                                        {isTestPremiumOverrideEnabled
                                            ? t('profile.testPremium.helperOn')
                                            : t('profile.testPremium.helperOff')}
                                    </Text>
                                </View>
                            </GlassCard>
                        </>
                    )}

                    <Text style={styles.sectionTitle}>{t('profile.section.settings')}</Text>
                    <GlassCard style={styles.menuCard}>
                        {menuItems.map((item, i) => (
                            <TouchableOpacity
                                key={i}
                                style={[styles.menuItem, i < menuItems.length - 1 && styles.menuItemBorder]}
                                onPress={() => handleMenuItem(item.action)}
                            >
                                <View style={[styles.menuIconBg, { backgroundColor: `${item.color}12` }]}>
                                    <Ionicons name={item.icon as any} size={20} color={item.color} />
                                </View>
                                <Text style={[
                                    styles.menuLabel,
                                    item.isPremium && { color: item.color, fontWeight: '600' },
                                    item.action === 'delete' && { color: '#FF4500' },
                                ]}>
                                    {item.label}
                                </Text>
                                <Ionicons name="chevron-forward" size={18} color="rgba(177, 168, 217, 0.4)" />
                            </TouchableOpacity>
                        ))}
                    </GlassCard>
                </Animated.View>

                <Animated.View entering={FadeIn.delay(600).duration(600)} style={styles.versionRow}>
                    <Text style={styles.versionText}>RelateIQ v1.0.0</Text>
                    <Text style={styles.versionSub}>{t('profile.versionSub')}</Text>
                </Animated.View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#080414' },
    header: { paddingHorizontal: 20, paddingBottom: 16 },
    headerTitle: { color: '#fff', fontSize: 24, fontWeight: '700' },
    scrollContent: { paddingHorizontal: 20, paddingBottom: 120 },

    avatarSection: { alignItems: 'center', marginBottom: 24, gap: 8 },
    avatar: {
        width: 80, height: 80, borderRadius: 40,
        backgroundColor: 'rgba(157, 78, 221, 0.15)',
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 2, borderColor: 'rgba(157, 78, 221, 0.3)',
        overflow: 'hidden',
    },
    avatarImage: {
        width: 60, height: 60, borderRadius: 30,
    },
    userName: { color: '#fff', fontSize: 20, fontWeight: '600' },
    planBadge: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: 'rgba(177, 168, 217, 0.1)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12,
    },
    planBadgePremium: {
        backgroundColor: 'rgba(255, 215, 0, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.25)',
    },
    planText: { fontSize: 12, fontWeight: '600' },

    // Section
    sectionTitle: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.2,
        textTransform: 'uppercase',
        marginBottom: 10,
        marginTop: 16,
    },

    statsCard: { flexDirection: 'row', paddingVertical: 18, marginBottom: 4 },
    statItem: { flex: 1, alignItems: 'center', gap: 4 },
    statValue: { color: '#fff', fontSize: 20, fontWeight: '700' },
    statLabel: { color: '#B1A8D9', fontSize: 11, fontWeight: '500' },
    statDivider: { width: 1, backgroundColor: 'rgba(177, 168, 217, 0.15)' },

    // Insights Card
    insightsCard: { padding: 16, gap: 12 },
    insightRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    insightDot: { width: 8, height: 8, borderRadius: 4 },
    insightLabel: { color: '#B1A8D9', fontSize: 13, flex: 1 },
    insightValue: { fontSize: 16, fontWeight: '700' },

    // Badges
    badgesGrid: {
        flexDirection: 'row', flexWrap: 'wrap', gap: 10,
    },
    badgeItem: {
        width: '30%', alignItems: 'center', gap: 6,
        paddingVertical: 12,
        backgroundColor: 'rgba(26, 17, 74, 0.4)',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.12)',
    },
    badgeLocked: {
        borderColor: 'rgba(177, 168, 217, 0.05)',
    },
    badgeIcon: {
        width: 40, height: 40, borderRadius: 20,
        alignItems: 'center', justifyContent: 'center',
    },
    badgeLabel: { color: '#E0AAFF', fontSize: 10, fontWeight: '600', textAlign: 'center' },

    menuCard: { padding: 0, overflow: 'hidden' },
    menuItem: {
        flexDirection: 'row', alignItems: 'center', gap: 14,
        paddingVertical: 14, paddingHorizontal: 18,
    },
    menuItemBorder: {
        borderBottomWidth: 1, borderBottomColor: 'rgba(177, 168, 217, 0.06)',
    },
    menuIconBg: {
        width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    },
    menuLabel: { color: '#E0AAFF', fontSize: 15, flex: 1 },
    localePickerTrigger: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 4,
    },
    localePickerTextWrap: {
        gap: 6,
    },
    localePickerLabel: {
        color: '#B1A8D9',
        fontSize: 12,
        fontWeight: '600',
    },
    localePickerValue: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    localeMenu: {
        marginTop: 14,
        gap: 10,
    },
    localeOptionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.12)',
        backgroundColor: 'rgba(255,255,255,0.03)',
        gap: 12,
    },
    localeOptionRowActive: {
        borderColor: 'rgba(0, 240, 255, 0.42)',
        backgroundColor: 'rgba(0, 240, 255, 0.08)',
    },
    localeOptionTextWrap: {
        flex: 1,
        gap: 2,
    },
    localeNative: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
    localeNativeActive: {
        color: '#00F0FF',
    },
    localeEnglish: {
        color: '#B1A8D9',
        fontSize: 11,
    },
    localeEnglishActive: {
        color: '#D6F8FF',
    },
    testPremiumHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    testPremiumTextWrap: {
        flex: 1,
        gap: 6,
    },
    testPremiumTitle: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '700',
    },
    testPremiumDesc: {
        color: '#B1A8D9',
        fontSize: 12,
        lineHeight: 18,
    },
    testPremiumState: {
        marginTop: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)',
    },
    testPremiumStateText: {
        flex: 1,
        color: '#E0AAFF',
        fontSize: 12,
        lineHeight: 18,
    },

    versionRow: { alignItems: 'center', marginTop: 24, gap: 4 },
    versionText: { color: '#B1A8D9', fontSize: 12, opacity: 0.4 },
    versionSub: { color: '#B1A8D9', fontSize: 10, opacity: 0.25 },
});
