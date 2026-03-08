import {
    getBillingConfigurationStatus,
    getBillingUnavailableReasonKey,
    hasLegalLink,
} from '@/services/appConfig';
import {
    getPaywallOffering,
    hasPremiumEntitlement,
    initializeBilling,
    isPurchaseCancelledError,
    purchaseBillingPackage,
    refreshBillingStatus,
    restoreBillingPurchases,
} from '@/services/billing';
import { flushCloudSync } from '@/services/cloudSync';
import { useI18n } from '@/services/i18n';
import { openLegalLink } from '@/services/legal';
import { hasPremiumAccess } from '@/services/monetization';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    InteractionManager,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PurchasesOffering, PurchasesPackage } from 'react-native-purchases';

type PaywallCard = {
    id: string;
    label: string;
    priceText: string;
    recurringNote: string | null;
    secondaryNote: string | null;
    badge?: string;
    source: PurchasesPackage;
};

const premiumFeatureKeys = [
    { icon: 'infinite', titleKey: 'paywall.feature.unlimited.title', descKey: 'paywall.feature.unlimited.desc' },
    { icon: 'document-text', titleKey: 'paywall.feature.evidence.title', descKey: 'paywall.feature.evidence.desc' },
    { icon: 'chatbubbles', titleKey: 'paywall.feature.reply.title', descKey: 'paywall.feature.reply.desc' },
    { icon: 'analytics', titleKey: 'paywall.feature.memory.title', descKey: 'paywall.feature.memory.desc' },
    { icon: 'shield-checkmark', titleKey: 'paywall.feature.privacy.title', descKey: 'paywall.feature.privacy.desc' },
];

const periodLabelKeys: Record<string, string> = {
    ANNUAL: 'paywall.period.annual',
    MONTHLY: 'paywall.period.monthly',
    WEEKLY: 'paywall.period.weekly',
    LIFETIME: 'paywall.period.lifetime',
    CUSTOM: 'paywall.period.custom',
    UNKNOWN: 'paywall.period.custom',
};

const packagePriority: Record<string, number> = {
    ANNUAL: 0,
    SIX_MONTH: 1,
    THREE_MONTH: 2,
    MONTHLY: 3,
    WEEKLY: 4,
    TWO_MONTH: 5,
    LIFETIME: 6,
    CUSTOM: 7,
    UNKNOWN: 8,
};

const buildPackageCard = (targetPackage: PurchasesPackage, t: (key: any) => string): PaywallCard => {
    const typeKey = String(targetPackage.packageType ?? 'UNKNOWN');
    const labelKey = periodLabelKeys[typeKey] ?? 'paywall.period.custom';
    const label = t(labelKey);
    const product = targetPackage.product;
    const recurringNote = product.subscriptionPeriod
        ? `${product.priceString} / ${typeKey === 'ANNUAL'
            ? '12'
            : typeKey === 'MONTHLY'
                ? '1'
                : typeKey === 'WEEKLY'
                    ? '7d'
                    : ''}`
        : null;
    const secondaryNote =
        product.pricePerMonthString && typeKey !== 'MONTHLY'
            ? `${product.pricePerMonthString}`
            : product.description || null;

    return {
        id: targetPackage.identifier,
        label,
        priceText: product.priceString,
        recurringNote,
        secondaryNote,
        badge: typeKey === 'ANNUAL' ? t('paywall.badge.bestValue') : undefined,
        source: targetPackage,
    };
};

const mapOfferingToCards = (offering: PurchasesOffering | null, t: (key: any) => string): PaywallCard[] => {
    if (!offering) return [];

    return [...offering.availablePackages]
        .sort((left, right) => {
            const leftKey = String(left.packageType ?? 'UNKNOWN');
            const rightKey = String(right.packageType ?? 'UNKNOWN');
            return (packagePriority[leftKey] ?? 99) - (packagePriority[rightKey] ?? 99);
        })
        .map((pkg) => buildPackageCard(pkg, t));
};

export default function PaywallScreen() {
    const { t } = useI18n();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const billingStatus = getBillingConfigurationStatus();
    const quota = useRelateStore((state) => state.quota);
    const premiumEntitlementStatus = useRelateStore((state) => state.premiumEntitlementStatus);
    const isTestPremiumOverrideEnabled = useRelateStore((state) => state.isTestPremiumOverrideEnabled);
    const setTestPremiumOverrideEnabled = useRelateStore((state) => state.setTestPremiumOverrideEnabled);
    const billingUnavailableReason = useMemo(() => {
        const reasonKey = getBillingUnavailableReasonKey(billingStatus);
        return reasonKey ? t(reasonKey as any) : '';
    }, [billingStatus, t]);

    const [offering, setOffering] = useState<PurchasesOffering | null>(null);
    const [availablePackages, setAvailablePackages] = useState<PaywallCard[]>([]);
    const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
    const [isLoadingPackages, setIsLoadingPackages] = useState(true);
    const [isPurchasing, setIsPurchasing] = useState(false);
    const [isRestoring, setIsRestoring] = useState(false);
    const [billingError, setBillingError] = useState<string | null>(null);
    const [resumePendingActionRequested, setResumePendingActionRequested] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const loadOfferings = async () => {
            if (billingStatus !== 'ready') {
                setOffering(null);
                setAvailablePackages([]);
                setSelectedPackageId(null);
                setBillingError(billingUnavailableReason);
                setIsLoadingPackages(false);
                return;
            }

            setIsLoadingPackages(true);
            setBillingError(null);
            try {
                const ready = await initializeBilling();
                if (!isMounted) return;

                if (!ready) {
                    setOffering(null);
                    setAvailablePackages([]);
                    setSelectedPackageId(null);
                    setBillingError(billingUnavailableReason);
                    return;
                }

                const nextOffering = await getPaywallOffering();
                if (!isMounted) return;

                const cards = mapOfferingToCards(nextOffering, t);
                setOffering(nextOffering);
                setAvailablePackages(cards);
                setSelectedPackageId((current) => current ?? cards[0]?.id ?? null);

                if (!nextOffering || cards.length === 0) {
                    setBillingError('RevenueCat offering bulundu ama satin alinabilir paket donmedi.');
                }
            } catch (error: any) {
                if (!isMounted) return;
                setBillingError(error?.message ?? 'Paketler yuklenemedi.');
                setAvailablePackages([]);
                setSelectedPackageId(null);
            } finally {
                if (isMounted) {
                    setIsLoadingPackages(false);
                }
            }
        };

        void loadOfferings();

        return () => {
            isMounted = false;
        };
    }, [billingStatus, billingUnavailableReason, t]);

    const selectedPackage = useMemo(
        () => availablePackages.find((item) => item.id === selectedPackageId) ?? null,
        [availablePackages, selectedPackageId]
    );

    const isPremiumActive = hasPremiumAccess({
        quotaIsPremium: quota.isPremium,
        entitlementStatus: premiumEntitlementStatus,
        testPremiumOverride: isTestPremiumOverrideEnabled,
    });
    const billingUnavailable = Boolean(billingError) && availablePackages.length === 0;
    const statusText = isPremiumActive
        ? isTestPremiumOverrideEnabled
            ? t('paywall.status.testOverride')
            : premiumEntitlementStatus === 'grace'
            ? t('paywall.status.grace')
            : t('paywall.status.active')
        : billingError;

    useEffect(() => {
        if (!resumePendingActionRequested || !isPremiumActive) {
            return;
        }

        setResumePendingActionRequested(false);
        router.back();
        InteractionManager.runAfterInteractions(() => {
            useRelateStore.getState().resumePendingAction();
        });
    }, [isPremiumActive, resumePendingActionRequested, router]);

    const enableTestPremium = useCallback(async () => {
        setTestPremiumOverrideEnabled(true);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        try {
            await flushCloudSync('test_premium_toggle');
        } catch {
            // ignore and let background sync retry
        }
        router.back();
    }, [router, setTestPremiumOverrideEnabled]);

    if (billingStatus !== 'ready') {
        return (
            <View style={styles.container}>
                <LinearGradient
                    colors={['#1A114A', '#0D0620', '#080414']}
                    locations={[0, 0.4, 1]}
                    style={StyleSheet.absoluteFillObject}
                />

                <View style={[styles.closeBtn, { top: insets.top + 12 }]}>
                    <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={styles.closeBtnCircle}>
                        <Ionicons name="close" size={24} color="#B1A8D9" />
                    </TouchableOpacity>
                </View>

                <View style={[styles.simpleFallbackWrap, { paddingTop: insets.top + 72, paddingBottom: insets.bottom + 24 }]}>
                    <View style={styles.simpleFallbackCard}>
                        <Text style={styles.title}>{t('paywall.title')} <Text style={styles.titleAccent}>{t('paywall.titleAccent')}</Text></Text>
                        <Text style={styles.subtitle}>{t('paywall.subtitle')}</Text>
                        <View style={styles.statusPanel}>
                            <Ionicons name="information-circle-outline" size={18} color="#FFD700" />
                            <Text style={styles.statusPanelText}>{statusText || billingUnavailableReason}</Text>
                        </View>
                        <Text style={styles.trustText}>{t('paywall.trustText')}</Text>
                        {!isTestPremiumOverrideEnabled && (
                            <>
                                <Text style={styles.testPremiumNote}>{t('paywall.testPremiumNote')}</Text>
                                <TouchableOpacity
                                    style={styles.testPremiumButton}
                                    onPress={() => { void enableTestPremium(); }}
                                    activeOpacity={0.86}
                                >
                                    <Text style={styles.testPremiumButtonText}>{t('paywall.testPremiumCta')}</Text>
                                </TouchableOpacity>
                            </>
                        )}
                        <TouchableOpacity style={styles.simpleFallbackButton} onPress={() => router.back()} activeOpacity={0.86}>
                            <LinearGradient colors={['#7C3AED', '#EC4899']} style={[StyleSheet.absoluteFillObject, { borderRadius: 20 }]} />
                            <Text style={styles.simpleFallbackButtonText}>{t('report.button.back')}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        );
    }

    const handleSubscribe = async () => {
        if (!selectedPackage || isPurchasing || billingUnavailable || isPremiumActive) {
            return;
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setIsPurchasing(true);
        try {
            const status = await purchaseBillingPackage(selectedPackage.source);
            if (hasPremiumEntitlement(status)) {
                await refreshBillingStatus();
                setResumePendingActionRequested(true);
                return;
            }

            Alert.alert('Satin alma tamamlanmadi', 'Satin alma sonrasi aktif entitlement bulunamadi.');
        } catch (error: any) {
            if (!isPurchaseCancelledError(error)) {
                Alert.alert(
                    'Satin alma basarisiz',
                    error?.message ?? 'Magaza satin alma akisi tamamlanamadi.'
                );
            }
        } finally {
            setIsPurchasing(false);
        }
    };

    const handleRestore = async () => {
        if (isRestoring || billingUnavailable) {
            return;
        }

        Haptics.selectionAsync();
        setIsRestoring(true);
        try {
            const status = await restoreBillingPurchases();
            if (hasPremiumEntitlement(status)) {
                await refreshBillingStatus();
                setResumePendingActionRequested(true);
                return;
            }

            Alert.alert('Entitlement bulunamadi', 'Bu hesap icin aktif bir premium entitlement donmedi.');
        } catch (error: any) {
            Alert.alert('Restore basarisiz', error?.message ?? 'Restore akisi tamamlanamadi.');
        } finally {
            setIsRestoring(false);
        }
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#1A114A', '#0D0620', '#080414']}
                locations={[0, 0.4, 1]}
                style={StyleSheet.absoluteFillObject}
            />

            <Animated.View entering={FadeIn.delay(250)} style={[styles.closeBtn, { top: insets.top + 12 }]}>
                <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={styles.closeBtnCircle}>
                    <Ionicons name="close" size={24} color="#B1A8D9" />
                </TouchableOpacity>
            </Animated.View>

            <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 132 }} showsVerticalScrollIndicator={false}>
                <Animated.View entering={FadeInDown.delay(80).duration(600)} style={[styles.header, { paddingTop: insets.top + 40 }]}>
                    <View style={styles.logoContainer}>
                        <Image source={require('@/assets/images/relateiq-logo.png')} style={styles.logoImage} />
                    </View>
                    <Text style={styles.title}>{t('paywall.title')} <Text style={styles.titleAccent}>{t('paywall.titleAccent')}</Text></Text>
                    <Text style={styles.subtitle}>
                        {t('paywall.subtitle')}
                    </Text>
                    <View style={[styles.statusChip, isPremiumActive && styles.statusChipActive]}>
                        <Ionicons
                            name={isPremiumActive ? 'checkmark-circle' : billingUnavailable ? 'alert-circle-outline' : 'shield-checkmark-outline'}
                            size={14}
                            color={isPremiumActive ? '#080414' : '#FFD700'}
                        />
                        <Text style={[styles.statusChipText, isPremiumActive && styles.statusChipTextActive]}>
                            {isPremiumActive
                                ? isTestPremiumOverrideEnabled
                                    ? t('paywall.status.testOverride')
                                    : premiumEntitlementStatus === 'grace'
                                    ? t('paywall.status.grace')
                                    : t('paywall.status.active')
                                : billingUnavailable
                                    ? t('paywall.btn.unavailable')
                                    : 'RevenueCat Verification'}
                        </Text>
                    </View>
                </Animated.View>

                <Animated.View entering={FadeInUp.delay(180).duration(600)} style={styles.featuresContainer}>
                    {premiumFeatureKeys.map((feature, index) => (
                        <Animated.View
                            key={feature.titleKey}
                            entering={FadeInDown.delay(220 + index * 70).duration(450)}
                            style={styles.featureRow}
                        >
                            <View style={styles.featureIconBg}>
                                <Ionicons name={feature.icon as any} size={20} color="#FFD700" />
                            </View>
                            <View style={styles.featureTexts}>
                                <Text style={styles.featureLabel}>{t(feature.titleKey as any)}</Text>
                                <Text style={styles.featureDesc}>{t(feature.descKey as any)}</Text>
                            </View>
                        </Animated.View>
                    ))}
                </Animated.View>

                <Animated.View entering={FadeInUp.delay(420).duration(600)} style={styles.pricingContainer}>
                    <View style={styles.pricingHeader}>
                        <Text style={styles.pricingTitle}>{t('paywall.storePackages')}</Text>
                        {offering?.identifier ? (
                            <Text style={styles.pricingMeta}>Offering: {offering.identifier}</Text>
                        ) : null}
                    </View>

                    {isLoadingPackages ? (
                        <View style={styles.loadingWrap}>
                            <ActivityIndicator color="#FFD700" />
                            <Text style={styles.loadingText}>{t('paywall.loadingPackages')}</Text>
                        </View>
                    ) : availablePackages.length > 0 ? (
                        availablePackages.map((pkg) => {
                            const active = pkg.id === selectedPackageId;
                            return (
                                <TouchableOpacity
                                    key={pkg.id}
                                    style={[styles.pricingCard, active && styles.pricingCardSelected]}
                                    activeOpacity={0.9}
                                    disabled={isPremiumActive}
                                    onPress={() => {
                                        Haptics.selectionAsync();
                                        setSelectedPackageId(pkg.id);
                                    }}
                                >
                                    {pkg.badge ? (
                                        <View style={styles.popularBadge}>
                                            <Text style={styles.popularBadgeText}>{pkg.badge}</Text>
                                        </View>
                                    ) : null}
                                    <View style={styles.pricingRadio}>
                                        {active && <View style={styles.pricingRadioInner} />}
                                    </View>
                                    <View style={styles.pricingTexts}>
                                        <Text style={[styles.pricingPeriod, active && styles.pricingPeriodActive]}>{pkg.label}</Text>
                                        <Text style={styles.pricingPriceText}>{pkg.priceText}</Text>
                                        {pkg.recurringNote ? <Text style={styles.pricingNote}>{pkg.recurringNote}</Text> : null}
                                        {pkg.secondaryNote ? <Text style={styles.savingText}>{pkg.secondaryNote}</Text> : null}
                                    </View>
                                </TouchableOpacity>
                            );
                        })
                    ) : (
                        <View style={styles.unavailableCard}>
                            <Ionicons name="information-circle-outline" size={18} color="#FFD700" />
                            <Text style={styles.unavailableText}>
                                {billingError ?? t('paywall.unavailableText')}
                            </Text>
                        </View>
                    )}
                </Animated.View>

                <Animated.View entering={FadeIn.delay(520)} style={styles.trustBadge}>
                    <Ionicons name="lock-closed" size={14} color="rgba(177, 168, 217, 0.7)" />
                    <Text style={styles.trustText}>
                        {t('paywall.trustText')}
                    </Text>
                </Animated.View>

                {statusText ? (
                    <Animated.View entering={FadeIn.delay(560)} style={styles.statusPanel}>
                        <Ionicons name="alert-circle-outline" size={18} color="#FFD700" />
                        <Text style={styles.statusPanelText}>{statusText}</Text>
                    </Animated.View>
                ) : null}
            </ScrollView>

            <Animated.View entering={FadeInUp.delay(620).duration(500)} style={[styles.ctaContainer, { paddingBottom: insets.bottom + 16 }]}>
                <LinearGradient
                    colors={['transparent', '#080414', '#080414']}
                    locations={[0, 0.4, 1]}
                    style={styles.ctaGradient}
                />
                <TouchableOpacity
                    style={[
                        styles.subscribeBtn,
                        (billingUnavailable || !selectedPackage || isPremiumActive || isPurchasing) && styles.subscribeBtnDisabled,
                    ]}
                    onPress={handleSubscribe}
                    disabled={billingUnavailable || !selectedPackage || isPremiumActive || isPurchasing}
                    activeOpacity={0.88}
                >
                    <LinearGradient
                        colors={
                            billingUnavailable || !selectedPackage || isPremiumActive
                                ? ['rgba(157, 78, 221, 0.45)', 'rgba(123, 47, 190, 0.45)']
                                : ['#FFD700', '#FFA500']
                        }
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[StyleSheet.absoluteFillObject, { borderRadius: 32 }]}
                    />
                    {isPurchasing ? (
                        <ActivityIndicator color={billingUnavailable || isPremiumActive ? '#F6E7FF' : '#080414'} />
                    ) : (
                        <>
                            <Text style={[styles.subscribeText, (billingUnavailable || isPremiumActive) && styles.subscribeTextMuted]}>
                                {isPremiumActive
                                    ? t('paywall.btn.active')
                                    : selectedPackage
                                        ? t('paywall.btn.subscribe').replace('{{package}}', selectedPackage.label.split(' ')[0])
                                        : billingUnavailable
                                            ? t('paywall.btn.unavailable')
                                            : t('paywall.btn.select')}
                            </Text>
                            <Ionicons
                                name={isPremiumActive ? 'checkmark' : 'arrow-forward'}
                                size={20}
                                color={billingUnavailable || isPremiumActive ? '#F6E7FF' : '#080414'}
                            />
                        </>
                    )}
                </TouchableOpacity>

                <View style={styles.footerLinks}>
                    {!billingUnavailable && (
                        <>
                            <TouchableOpacity onPress={handleRestore} disabled={isRestoring} activeOpacity={0.8}>
                                <Text style={styles.footerText}>
                                    {isRestoring ? t('paywall.restoring') : t('paywall.restore')}
                                </Text>
                            </TouchableOpacity>
                            {(hasLegalLink('privacy') || hasLegalLink('terms')) && <Text style={styles.footerDot}>•</Text>}
                        </>
                    )}
                    {hasLegalLink('privacy') && (
                        <TouchableOpacity onPress={() => void openLegalLink('privacy')} activeOpacity={0.8}>
                            <Text style={styles.footerText}>{t('profile.privacyPolicy')}</Text>
                        </TouchableOpacity>
                    )}
                    {hasLegalLink('privacy') && hasLegalLink('terms') && <Text style={styles.footerDot}>•</Text>}
                    {hasLegalLink('terms') && (
                        <TouchableOpacity onPress={() => void openLegalLink('terms')} activeOpacity={0.8}>
                            <Text style={styles.footerText}>{t('profile.terms')}</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#080414' },
    closeBtn: { position: 'absolute', right: 16, zIndex: 20 },
    closeBtnCircle: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(26, 17, 74, 0.6)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    header: {
        alignItems: 'center',
        paddingHorizontal: 24,
        gap: 10,
        marginBottom: 28,
    },
    logoContainer: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: 'rgba(13, 6, 32, 0.95)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: 'rgba(255, 215, 0, 0.3)',
        marginBottom: 10,
        overflow: 'hidden',
    },
    logoImage: { width: 64, height: 64, borderRadius: 32 },
    title: { color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
    titleAccent: { color: '#FFD700' },
    subtitle: { color: '#C8BBFF', fontSize: 16, textAlign: 'center', lineHeight: 22, paddingHorizontal: 12 },
    statusChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: 'rgba(255, 215, 0, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.18)',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
    },
    statusChipActive: {
        backgroundColor: '#FFD700',
        borderColor: '#FFD700',
    },
    statusChipText: { color: '#FFD700', fontSize: 12, fontWeight: '700' },
    statusChipTextActive: { color: '#080414' },
    featuresContainer: {
        marginHorizontal: 20,
        padding: 20,
        borderRadius: 24,
        backgroundColor: 'rgba(18, 8, 40, 0.55)',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.18)',
        gap: 16,
    },
    featureRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
    featureIconBg: {
        width: 42,
        height: 42,
        borderRadius: 14,
        backgroundColor: 'rgba(255, 215, 0, 0.08)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.18)',
    },
    featureTexts: { flex: 1, gap: 4 },
    featureLabel: { color: '#FFF4FF', fontSize: 16, fontWeight: '700' },
    featureDesc: { color: '#C7BEF1', fontSize: 13, lineHeight: 19 },
    pricingContainer: {
        marginHorizontal: 20,
        marginTop: 20,
        padding: 20,
        borderRadius: 24,
        backgroundColor: 'rgba(12, 5, 28, 0.65)',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.18)',
        gap: 12,
    },
    pricingHeader: { gap: 4, marginBottom: 6 },
    pricingTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
    pricingMeta: { color: '#9F8FDB', fontSize: 12 },
    loadingWrap: { paddingVertical: 24, alignItems: 'center', gap: 10 },
    loadingText: { color: '#C7BEF1', fontSize: 13 },
    pricingCard: {
        position: 'relative',
        flexDirection: 'row',
        gap: 14,
        alignItems: 'center',
        padding: 18,
        borderRadius: 18,
        backgroundColor: 'rgba(30, 15, 62, 0.72)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.16)',
        overflow: 'hidden',
    },
    pricingCardSelected: {
        borderColor: 'rgba(255, 215, 0, 0.45)',
        backgroundColor: 'rgba(52, 24, 88, 0.9)',
    },
    popularBadge: {
        position: 'absolute',
        right: 14,
        top: 10,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        backgroundColor: 'rgba(255, 215, 0, 0.16)',
    },
    popularBadgeText: { color: '#FFD700', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
    pricingRadio: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 2,
        borderColor: '#FFD700',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 2,
    },
    pricingRadioInner: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#FFD700',
    },
    pricingTexts: { flex: 1, gap: 4 },
    pricingPeriod: { color: '#F6E7FF', fontSize: 17, fontWeight: '700' },
    pricingPeriodActive: { color: '#FFD700' },
    pricingPriceText: { color: '#fff', fontSize: 22, fontWeight: '800' },
    pricingNote: { color: '#C7BEF1', fontSize: 12 },
    savingText: { color: '#9FB8FF', fontSize: 12, lineHeight: 18 },
    unavailableCard: {
        flexDirection: 'row',
        gap: 10,
        alignItems: 'flex-start',
        padding: 16,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 215, 0, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.16)',
    },
    unavailableText: { flex: 1, color: '#F6E7FF', fontSize: 13, lineHeight: 19 },
    trustBadge: {
        flexDirection: 'row',
        gap: 10,
        alignItems: 'flex-start',
        marginHorizontal: 20,
        marginTop: 20,
        padding: 16,
        borderRadius: 16,
        backgroundColor: 'rgba(177, 168, 217, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.12)',
    },
    trustText: { flex: 1, color: '#C7BEF1', fontSize: 12, lineHeight: 18 },
    statusPanel: {
        flexDirection: 'row',
        gap: 10,
        alignItems: 'flex-start',
        marginHorizontal: 20,
        marginTop: 14,
        padding: 16,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 215, 0, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.16)',
    },
    statusPanelText: { flex: 1, color: '#F6E7FF', fontSize: 12, lineHeight: 18 },
    testPremiumNote: {
        color: '#B1A8D9',
        fontSize: 12,
        lineHeight: 19,
        textAlign: 'center',
        marginTop: -2,
    },
    testPremiumButton: {
        height: 52,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.22)',
        backgroundColor: 'rgba(255, 215, 0, 0.08)',
    },
    testPremiumButtonText: {
        color: '#FFD166',
        fontSize: 14,
        fontWeight: '800',
    },
    ctaContainer: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 20,
    },
    ctaGradient: {
        ...StyleSheet.absoluteFillObject,
        height: 160,
    },
    subscribeBtn: {
        height: 64,
        borderRadius: 32,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 10,
        overflow: 'hidden',
    },
    subscribeBtnDisabled: {
        opacity: 0.9,
    },
    subscribeText: { color: '#080414', fontSize: 16, fontWeight: '800' },
    subscribeTextMuted: { color: '#F6E7FF' },
    footerLinks: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 14,
    },
    footerText: { color: '#C7BEF1', fontSize: 12, fontWeight: '600' },
    footerDot: { color: '#7C6BB6', fontSize: 12 },
    simpleFallbackWrap: {
        flex: 1,
        paddingHorizontal: 20,
        justifyContent: 'center',
    },
    simpleFallbackCard: {
        backgroundColor: 'rgba(18, 8, 40, 0.82)',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.2)',
        borderRadius: 28,
        padding: 24,
        gap: 18,
    },
    simpleFallbackButton: {
        height: 56,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        marginTop: 4,
    },
    simpleFallbackButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '800',
    },
});
