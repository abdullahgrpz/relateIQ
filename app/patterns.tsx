import { GlassCard } from '@/components/ui/GlassCard';
import { PremiumLockOverlay } from '@/components/ui/PremiumLockOverlay';
import { TimelineVisualizer } from '@/components/ui/TimelineVisualizer';
import { hasPremiumAccess, isFeatureLockedForFreeUser } from '@/services/monetization';
import { openPaywallForFeature } from '@/services/premiumFlow';
import { useRelateStore } from '@/store/useRelateStore';
import { buildRelationshipMemorySnapshot } from '@/utils/relationshipMemory';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

const categoryMeta = {
    flag: { label: 'Sinyal', icon: 'warning-outline' as const, color: '#FF9B85' },
    reason: { label: 'Gerilim', icon: 'pulse-outline' as const, color: '#9FB8FF' },
    trigger: { label: 'Tetikleyici', icon: 'flash-outline' as const, color: '#69D2B0' },
};

export default function PatternsScreen() {
    const router = useRouter();
    const [showTimeline, setShowTimeline] = useState(false);
    const { analysisHistory, currentReport, profiles, selectedProfileId, quota, premiumEntitlementStatus, isTestPremiumOverrideEnabled } = useRelateStore();

    const relationshipProfiles = useMemo(
        () => profiles.filter((profile) => profile.type === 'relationship'),
        [profiles]
    );
    const relationshipHistory = useMemo(
        () => analysisHistory.filter((report) => report.mode === 'relationship'),
        [analysisHistory]
    );

    const scopedProfileId = useMemo(() => {
        const currentProfileId = currentReport?.profileId;
        if (currentProfileId && relationshipProfiles.some((profile) => profile.id === currentProfileId)) {
            return currentProfileId;
        }

        if (selectedProfileId && relationshipProfiles.some((profile) => profile.id === selectedProfileId)) {
            return selectedProfileId;
        }

        const fallbackProfileId = relationshipHistory.find((report) => report.profileId)?.profileId;
        return fallbackProfileId ?? null;
    }, [currentReport?.profileId, relationshipHistory, relationshipProfiles, selectedProfileId]);

    const scopedReports = useMemo(() => {
        if (!scopedProfileId) return relationshipHistory;
        const reportsForProfile = relationshipHistory.filter((report) => report.profileId === scopedProfileId);
        return reportsForProfile.length > 0 ? reportsForProfile : relationshipHistory;
    }, [relationshipHistory, scopedProfileId]);

    const scopedProfile = useMemo(
        () => relationshipProfiles.find((profile) => profile.id === scopedProfileId) ?? null,
        [relationshipProfiles, scopedProfileId]
    );
    const snapshot = useMemo(() => buildRelationshipMemorySnapshot(scopedReports), [scopedReports]);
    const isPremiumActive = hasPremiumAccess({
        quotaIsPremium: quota.isPremium,
        entitlementStatus: premiumEntitlementStatus,
        testPremiumOverride: isTestPremiumOverrideEnabled,
    });
    const patternLocked = isFeatureLockedForFreeUser('pattern_memory', isPremiumActive);

    const headerTitle = scopedProfile?.name ?? 'Relationship Memory';
    const hasReports = snapshot.totalReports > 0;

    return (
        <View style={styles.container}>
            <LinearGradient colors={['#090312', '#19082C', '#05020A']} style={StyleSheet.absoluteFillObject} />
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={26} color="#F5FBFF" />
                    </TouchableOpacity>
                    <View style={styles.headerTextWrap}>
                        <Text style={styles.headerEyebrow}>MEMORY & PATTERNS</Text>
                        <Text style={styles.headerTitle}>{headerTitle}</Text>
                    </View>
                        <TouchableOpacity
                        onPress={() => {
                            if (patternLocked) {
                                openPaywallForFeature({
                                    feature: 'pattern_memory',
                                    sourceRoute: '/patterns',
                                    reportId: currentReport?.id,
                                });
                                return;
                            }
                            if (hasReports) setShowTimeline(true);
                        }}
                        style={[styles.timelineButton, !hasReports && styles.timelineButtonDisabled]}
                        disabled={!hasReports}
                    >
                        <Ionicons name="analytics-outline" size={18} color={hasReports ? '#9FB8FF' : '#587085'} />
                    </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    {!hasReports ? (
                        <Animated.View entering={FadeInUp.duration(500)}>
                            <GlassCard style={styles.emptyCard}>
                                <Ionicons name="pulse-outline" size={28} color="#9FB8FF" />
                                <Text style={styles.emptyTitle}>Hafıza katmanı için veri bekleniyor</Text>
                                <Text style={styles.emptyText}>
                                    Aynı kişiyle birkaç analiz yaptığında tekrar eden pattern, risk delta ve yükselen gerilim burada görünür.
                                </Text>
                                <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/upload' as any)}>
                                    <Text style={styles.emptyButtonText}>İlk analizi başlat</Text>
                                </TouchableOpacity>
                            </GlassCard>
                        </Animated.View>
                    ) : (
                        <>
                            <Animated.View entering={FadeInDown.duration(500)}>
                                <GlassCard style={styles.heroCard}>
                                    {patternLocked && (
                                        <PremiumLockOverlay
                                            feature="pattern_memory"
                                            sourceRoute="/patterns"
                                            reportId={currentReport?.id}
                                        />
                                    )}
                                    <Text style={styles.heroEyebrow}>RELATIONSHIP SNAPSHOT</Text>
                                    <Text style={styles.heroTitle}>
                                        {snapshot.topReason ?? 'Tekrarlayan gerilim kalıpları görünür hale geliyor.'}
                                    </Text>
                                    <Text style={styles.heroDescription}>
                                        Son {snapshot.recentReports.length} analiz üzerinden neyin tekrar ettiğini, neyin yükseldiğini ve
                                        hangi sinyallerin daha sık döndüğünü tek yerde izliyorsun.
                                    </Text>

                                    <View style={styles.metricGrid}>
                                        <View style={styles.metricCard}>
                                            <Text style={styles.metricValue}>{snapshot.latestRisk ?? '-'}</Text>
                                            <Text style={styles.metricLabel}>Son risk</Text>
                                        </View>
                                        <View style={styles.metricCard}>
                                            <Text style={styles.metricValue}>{snapshot.averageRisk ?? '-'}</Text>
                                            <Text style={styles.metricLabel}>Ort. risk</Text>
                                        </View>
                                        <View style={styles.metricCard}>
                                            <Text style={styles.metricValue}>{snapshot.highestRisk ?? '-'}</Text>
                                            <Text style={styles.metricLabel}>En yüksek</Text>
                                        </View>
                                    </View>

                                    <View style={styles.deltaCard}>
                                        <Ionicons
                                            name={
                                                snapshot.riskDelta?.direction === 'up'
                                                    ? 'trending-up'
                                                    : snapshot.riskDelta?.direction === 'down'
                                                        ? 'trending-down'
                                                        : 'remove'
                                            }
                                            size={16}
                                            color={
                                                snapshot.riskDelta?.direction === 'up'
                                                    ? '#FF9B85'
                                                    : snapshot.riskDelta?.direction === 'down'
                                                        ? '#69D2B0'
                                                        : '#9FB8FF'
                                            }
                                        />
                                        <Text style={styles.deltaText}>
                                            {snapshot.riskDelta?.summary ?? 'Delta için iki ayrı analiz gerekiyor.'}
                                        </Text>
                                    </View>

                                    {snapshot.risingRisk && (
                                        <View style={styles.alertCard}>
                                            <Ionicons name="alert-circle-outline" size={18} color="#FF9B85" />
                                            <Text style={styles.alertText}>
                                                Son üç analizde risk art arda yükselmiş görünüyor. Bu ilişki için daha dikkatli bir onarım planı gerekebilir.
                                            </Text>
                                        </View>
                                    )}
                                </GlassCard>
                            </Animated.View>

                            <Animated.View entering={FadeInUp.delay(80).duration(500)}>
                                <View style={{ position: 'relative' }}>
                                    {patternLocked && (
                                        <PremiumLockOverlay
                                            feature="pattern_memory"
                                            sourceRoute="/patterns"
                                            reportId={currentReport?.id}
                                        />
                                    )}
                                    <Text style={styles.sectionLabel}>TEKRAR EDEN SINYALLER</Text>
                                    {snapshot.topPatterns.map((pattern, index) => {
                                        const meta = categoryMeta[pattern.category];
                                        return (
                                            <GlassCard key={pattern.id} style={[styles.patternCard, index === 0 && styles.patternCardHighlighted]}>
                                                <View style={styles.patternHeader}>
                                                    <View style={[styles.patternIconWrap, { backgroundColor: `${meta.color}18` }]}>
                                                        <Ionicons name={meta.icon} size={18} color={meta.color} />
                                                    </View>
                                                    <View style={styles.patternTextWrap}>
                                                        <Text style={styles.patternTitle}>{pattern.label}</Text>
                                                        <Text style={styles.patternSubtitle}>{meta.label} • {pattern.count} analizde görüldü</Text>
                                                    </View>
                                                    <View style={styles.patternCount}>
                                                        <Text style={styles.patternCountText}>{pattern.count}x</Text>
                                                    </View>
                                                </View>
                                                <Text style={styles.patternDetail}>{pattern.detail}</Text>
                                            </GlassCard>
                                        );
                                    })}
                                </View>
                            </Animated.View>

                            <Animated.View entering={FadeInUp.delay(140).duration(500)}>
                                <Text style={styles.sectionLabel}>SON 5 ANALIZ</Text>
                                {snapshot.recentReports.map((report) => (
                                    <TouchableOpacity key={report.id} activeOpacity={0.85} onPress={() => router.push(`/report?id=${report.id}` as any)}>
                                        <GlassCard style={styles.recentCard}>
                                            <View style={styles.recentHeader}>
                                                <View>
                                                    <Text style={styles.recentReason}>{report.disputeReason}</Text>
                                                    <Text style={styles.recentDate}>
                                                        {new Date(report.createdAt).toLocaleDateString('tr-TR', {
                                                            day: 'numeric',
                                                            month: 'long',
                                                        })}
                                                    </Text>
                                                </View>
                                                <View
                                                    style={[
                                                        styles.recentRiskBadge,
                                                        { backgroundColor: report.riskScore > 60 ? 'rgba(255,155,133,0.12)' : 'rgba(105,210,176,0.12)' },
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.recentRiskText,
                                                            { color: report.riskScore > 60 ? '#FF9B85' : '#69D2B0' },
                                                        ]}
                                                    >
                                                        {report.riskScore}
                                                    </Text>
                                                </View>
                                            </View>
                                            <Text style={styles.recentSummary} numberOfLines={2}>{report.summary}</Text>
                                        </GlassCard>
                                    </TouchableOpacity>
                                ))}
                            </Animated.View>

                            <Animated.View entering={FadeInUp.delay(200).duration(500)}>
                                <TouchableOpacity
                                    style={styles.planButton}
                                    onPress={() => {
                                        if (patternLocked) {
                                            openPaywallForFeature({
                                                feature: 'pattern_memory',
                                                sourceRoute: '/patterns',
                                                reportId: currentReport?.id,
                                            });
                                            return;
                                        }
                                        router.push('/plan' as any);
                                    }}
                                >
                                    <Ionicons name="trail-sign-outline" size={18} color="#F5FBFF" />
                                    <Text style={styles.planButtonText}>Guided Repair planini aç</Text>
                                </TouchableOpacity>
                            </Animated.View>
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>

            <Modal visible={showTimeline} animationType="slide" onRequestClose={() => setShowTimeline(false)}>
                <TimelineVisualizer
                    partyName={headerTitle}
                    reports={scopedReports}
                    onClose={() => setShowTimeline(false)}
                />
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#090312',
    },
    safeArea: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 8,
        paddingBottom: 14,
        gap: 12,
    },
    backButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: 'rgba(255,255,255,0.04)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTextWrap: {
        flex: 1,
        gap: 3,
    },
    headerEyebrow: {
        color: '#C79DFF',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.5,
    },
    headerTitle: {
        color: '#F5FBFF',
        fontSize: 22,
        fontWeight: '800',
    },
    timelineButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: 'rgba(201, 143, 255, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.18)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    timelineButtonDisabled: {
        opacity: 0.55,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 40,
        gap: 14,
    },
    emptyCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.88)',
        borderColor: 'rgba(201, 143, 255, 0.16)',
        gap: 12,
    },
    emptyTitle: {
        color: '#F5FBFF',
        fontSize: 20,
        fontWeight: '800',
    },
    emptyText: {
        color: '#D6C7EC',
        fontSize: 14,
        lineHeight: 21,
    },
    emptyButton: {
        marginTop: 6,
        alignSelf: 'flex-start',
        borderRadius: 14,
        backgroundColor: '#7C3AED',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    emptyButtonText: {
        color: '#F5FBFF',
        fontSize: 13,
        fontWeight: '800',
    },
    heroCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.88)',
        borderColor: 'rgba(201, 143, 255, 0.16)',
        gap: 14,
    },
    heroEyebrow: {
        color: '#C79DFF',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.5,
    },
    heroTitle: {
        color: '#F5FBFF',
        fontSize: 24,
        lineHeight: 30,
        fontWeight: '800',
        letterSpacing: -0.6,
    },
    heroDescription: {
        color: '#D6C7EC',
        fontSize: 14,
        lineHeight: 21,
    },
    metricGrid: {
        flexDirection: 'row',
        gap: 10,
    },
    metricCard: {
        flex: 1,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.14)',
        backgroundColor: 'rgba(255,255,255,0.04)',
        paddingVertical: 14,
        alignItems: 'center',
        gap: 4,
    },
    metricValue: {
        color: '#F5FBFF',
        fontSize: 22,
        fontWeight: '800',
    },
    metricLabel: {
        color: '#C1AADF',
        fontSize: 11,
        fontWeight: '600',
    },
    deltaCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.12)',
        paddingHorizontal: 12,
        paddingVertical: 12,
    },
    deltaText: {
        flex: 1,
        color: '#D6C7EC',
        fontSize: 13,
        lineHeight: 19,
    },
    alertCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        borderRadius: 14,
        backgroundColor: 'rgba(255,155,133,0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255,155,133,0.18)',
        paddingHorizontal: 12,
        paddingVertical: 12,
    },
    alertText: {
        flex: 1,
        color: '#F5D1C9',
        fontSize: 13,
        lineHeight: 19,
    },
    sectionLabel: {
        color: '#C79DFF',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.5,
        marginTop: 4,
    },
    patternCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.86)',
        borderColor: 'rgba(201, 143, 255, 0.14)',
        padding: 18,
        gap: 12,
    },
    patternCardHighlighted: {
        borderColor: 'rgba(201, 143, 255, 0.24)',
    },
    patternHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    patternIconWrap: {
        width: 40,
        height: 40,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    patternTextWrap: {
        flex: 1,
        gap: 3,
    },
    patternTitle: {
        color: '#F5FBFF',
        fontSize: 16,
        fontWeight: '800',
    },
    patternSubtitle: {
        color: '#C1AADF',
        fontSize: 12,
    },
    patternCount: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.06)',
    },
    patternCountText: {
        color: '#F5FBFF',
        fontSize: 12,
        fontWeight: '700',
    },
    patternDetail: {
        color: '#D6C7EC',
        fontSize: 13,
        lineHeight: 20,
    },
    recentCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.86)',
        borderColor: 'rgba(201, 143, 255, 0.14)',
        padding: 18,
        gap: 10,
    },
    recentHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
    },
    recentReason: {
        color: '#F5FBFF',
        fontSize: 16,
        fontWeight: '800',
    },
    recentDate: {
        color: '#C1AADF',
        fontSize: 12,
        marginTop: 4,
    },
    recentRiskBadge: {
        minWidth: 46,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    recentRiskText: {
        fontSize: 14,
        fontWeight: '800',
    },
    recentSummary: {
        color: '#D6C7EC',
        fontSize: 13,
        lineHeight: 19,
    },
    planButton: {
        height: 52,
        borderRadius: 18,
        backgroundColor: '#7C3AED',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 10,
    },
    planButtonText: {
        color: '#F5FBFF',
        fontSize: 14,
        fontWeight: '800',
    },
});
