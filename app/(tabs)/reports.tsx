import { GlassCard } from '@/components/ui/GlassCard';
import { useI18n } from '@/services/i18n';
import { useRelateStore, UserProfile } from '@/store/useRelateStore';
import { buildRelationshipMemorySnapshot } from '@/utils/relationshipMemory';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const relationshipPresets: { id: string; labelKey: string; icon: string; color: string }[] = [
    { id: 'partner', labelKey: 'people.preset.partner', icon: 'heart', color: '#D68484' },
    { id: 'spouse', labelKey: 'people.preset.spouse', icon: 'people', color: '#9FB8FF' },
    { id: 'family', labelKey: 'people.preset.family', icon: 'home', color: '#E5C97A' },
    { id: 'friend', labelKey: 'people.preset.friend', icon: 'chatbubble-ellipses', color: '#69D2B0' },
];

export default function ReportsScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { locale, t } = useI18n();
    const { profiles, analysisHistory, addProfile, removeProfile, setSelectedProfile } = useRelateStore();

    const relationshipProfiles = useMemo(
        () => profiles.filter((profile) => profile.type === 'relationship'),
        [profiles]
    );
    const relationshipHistory = useMemo(
        () => analysisHistory.filter((report) => report.mode === 'relationship'),
        [analysisHistory]
    );

    const memorySnapshot = useMemo(() => buildRelationshipMemorySnapshot(relationshipHistory), [relationshipHistory]);

    const handleAddProfile = (preset: (typeof relationshipPresets)[0]) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        const newProfile: UserProfile = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: t(preset.labelKey),
            type: 'relationship',
            icon: preset.icon,
            color: preset.color,
            analysisCount: 0,
            createdAt: new Date().toISOString(),
        };
        addProfile(newProfile);
    };

    const handleDeleteProfile = (id: string, name: string) => {
        Alert.alert(
            t('people.delete.title'),
            t('people.delete.body', { name }),
            [
                { text: t('people.delete.cancel'), style: 'cancel' },
                {
                    text: t('people.delete.confirm'),
                    style: 'destructive',
                    onPress: () => {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                        removeProfile(id);
                    },
                },
            ]
        );
    };

    const handleStartAnalysis = (id: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setSelectedProfile(id);
        router.push('/upload-relationship' as any);
    };

    const handleOpenMemory = (id: string) => {
        Haptics.selectionAsync();
        setSelectedProfile(id);
        router.push('/patterns' as any);
    };

    const formatDate = (iso?: string) => {
        if (!iso) return t('people.profile.noAnalysis');
        return new Date(iso).toLocaleDateString(locale === 'zh-Hans' ? 'zh-CN' : locale, { day: 'numeric', month: 'long' });
    };

    return (
        <View style={styles.container}>
            <LinearGradient colors={['#090312', '#19082C', '#05020A']} style={StyleSheet.absoluteFillObject} />

            <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
                <View>
                    <Text style={styles.headerEyebrow}>{t('people.eyebrow')}</Text>
                    <Text style={styles.headerTitle}>{t('people.title')}</Text>
                </View>
                <View style={styles.countBadge}>
                    <Text style={styles.countText}>{t('people.count', { count: relationshipProfiles.length })}</Text>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                <Animated.View entering={FadeInDown.duration(520)}>
                    <GlassCard style={styles.summaryCard}>
                        <View style={styles.summaryMetric}>
                            <Text style={styles.summaryValue}>{relationshipHistory.length}</Text>
                            <Text style={styles.summaryLabel}>{t('people.summary.totalAnalyses')}</Text>
                        </View>
                        <View style={styles.summaryMetric}>
                            <Text style={styles.summaryValue}>{memorySnapshot.latestRisk ?? '-'}</Text>
                            <Text style={styles.summaryLabel}>{t('people.summary.latestRisk')}</Text>
                        </View>
                        <View style={styles.summaryMetric}>
                            <Text style={styles.summaryValue}>{memorySnapshot.topPatterns[0]?.label ?? t('people.summary.noPattern')}</Text>
                            <Text style={styles.summaryLabel}>{t('people.summary.topPattern')}</Text>
                        </View>
                    </GlassCard>
                </Animated.View>

                {relationshipProfiles.length > 0 ? (
                    <>
                        <Text style={styles.sectionLabel}>{t('people.section.saved')}</Text>
                        {relationshipProfiles.map((profile, index) => {
                            const profileReports = relationshipHistory.filter((report) => report.profileId === profile.id);
                            const snapshot = buildRelationshipMemorySnapshot(profileReports);
                            return (
                                <Animated.View key={profile.id} entering={FadeInUp.delay(index * 60).duration(480)}>
                                    <GlassCard style={styles.profileCard}>
                                        <View style={styles.profileHeader}>
                                            <View style={[styles.profileAvatar, { backgroundColor: `${profile.color ?? '#9FB8FF'}15` }]}>
                                                <Ionicons name={(profile.icon ?? 'person') as any} size={22} color={profile.color ?? '#9FB8FF'} />
                                            </View>
                                            <View style={styles.profileTextWrap}>
                                                <Text style={styles.profileName}>{profile.name}</Text>
                                                <Text style={styles.profileMeta}>
                                                    {formatDate(profile.lastAnalysis)} • {t('people.profile.analysisCount', { count: profile.analysisCount })}
                                                </Text>
                                            </View>
                                            <View style={styles.riskBadge}>
                                                <Text style={styles.riskBadgeValue}>{snapshot.latestRisk ?? '-'}</Text>
                                            </View>
                                        </View>

                                        <View style={styles.profileInsightRow}>
                                            <View style={styles.profileInsightChip}>
                                                <Ionicons name="pulse-outline" size={14} color="#9FB8FF" />
                                                <Text style={styles.profileInsightText}>
                                                    {snapshot.topReason ?? t('people.insight.noReason')}
                                                </Text>
                                            </View>
                                            <View style={styles.profileInsightChip}>
                                                <Ionicons
                                                    name={snapshot.riskDelta?.direction === 'up' ? 'trending-up' : snapshot.riskDelta?.direction === 'down' ? 'trending-down' : 'remove'}
                                                    size={14}
                                                    color={snapshot.riskDelta?.direction === 'up' ? '#FF9B85' : snapshot.riskDelta?.direction === 'down' ? '#69D2B0' : '#9FB8FF'}
                                                />
                                                <Text style={styles.profileInsightText}>
                                                    {snapshot.riskDelta?.summary ?? t('people.insight.noTrend')}
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={styles.profileActions}>
                                            <TouchableOpacity style={styles.actionButtonPrimary} onPress={() => handleStartAnalysis(profile.id)}>
                                                <Ionicons name="add-circle-outline" size={16} color="#F5FBFF" />
                                                <Text style={styles.actionButtonPrimaryText}>{t('people.action.newAnalysis')}</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={styles.actionButton} onPress={() => handleOpenMemory(profile.id)}>
                                                <Ionicons name="analytics-outline" size={16} color="#9FB8FF" />
                                                <Text style={styles.actionButtonText}>{t('people.action.openMemory')}</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity style={styles.actionButton} onPress={() => handleDeleteProfile(profile.id, profile.name)}>
                                                <Ionicons name="trash-outline" size={16} color="#FF9B85" />
                                                <Text style={[styles.actionButtonText, { color: '#FF9B85' }]}>{t('people.action.delete')}</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </GlassCard>
                                </Animated.View>
                            );
                        })}
                    </>
                ) : (
                    <Animated.View entering={FadeInUp.delay(100).duration(480)}>
                        <GlassCard style={styles.emptyCard}>
                            <Ionicons name="people-outline" size={26} color="#9FB8FF" />
                            <Text style={styles.emptyTitle}>{t('people.empty.title')}</Text>
                            <Text style={styles.emptyText}>
                                {t('people.empty.desc')}
                            </Text>
                        </GlassCard>
                    </Animated.View>
                )}

                <Text style={[styles.sectionLabel, relationshipProfiles.length > 0 && styles.sectionLabelSpaced]}>{t('people.section.add')}</Text>
                <View style={styles.presetsGrid}>
                    {relationshipPresets.map((preset, index) => {
                        const presetLabel = t(preset.labelKey);
                        const exists = relationshipProfiles.some((profile) => profile.name === presetLabel);
                        return (
                            <Animated.View key={preset.id} entering={FadeInUp.delay(220 + index * 60).duration(460)}>
                                <TouchableOpacity
                                    activeOpacity={exists ? 1 : 0.85}
                                    onPress={() => !exists && handleAddProfile(preset)}
                                >
                                    <GlassCard style={[styles.presetCard, exists && styles.presetCardDisabled]}>
                                        <View style={[styles.presetIconWrap, { backgroundColor: `${preset.color}15` }]}>
                                            <Ionicons name={preset.icon as any} size={20} color={exists ? '#7B93A5' : preset.color} />
                                        </View>
                                        <Text style={[styles.presetName, exists && styles.presetNameDisabled]}>{presetLabel}</Text>
                                        <Ionicons
                                            name={exists ? 'checkmark-circle' : 'add-circle-outline'}
                                            size={18}
                                            color={exists ? '#69D2B0' : preset.color}
                                        />
                                    </GlassCard>
                                </TouchableOpacity>
                            </Animated.View>
                        );
                    })}
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#090312',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingBottom: 16,
    },
    headerEyebrow: {
        color: '#C79DFF',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.5,
        marginBottom: 6,
    },
    headerTitle: {
        color: '#F5FBFF',
        fontSize: 28,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    countBadge: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(201, 143, 255, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.2)',
    },
    countText: {
        color: '#E6C7FF',
        fontSize: 12,
        fontWeight: '700',
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 120,
        gap: 14,
    },
    summaryCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.88)',
        borderColor: 'rgba(201, 143, 255, 0.16)',
        gap: 14,
    },
    summaryMetric: {
        gap: 4,
    },
    summaryValue: {
        color: '#F5FBFF',
        fontSize: 18,
        fontWeight: '800',
    },
    summaryLabel: {
        color: '#D1BCEB',
        fontSize: 13,
        lineHeight: 18,
    },
    sectionLabel: {
        color: '#C79DFF',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.5,
        marginTop: 8,
    },
    sectionLabelSpaced: {
        marginTop: 10,
    },
    profileCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.86)',
        borderColor: 'rgba(201, 143, 255, 0.14)',
        gap: 14,
    },
    profileHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    profileAvatar: {
        width: 48,
        height: 48,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    profileTextWrap: {
        flex: 1,
        gap: 4,
    },
    profileName: {
        color: '#F5FBFF',
        fontSize: 17,
        fontWeight: '800',
    },
    profileMeta: {
        color: '#C1AADF',
        fontSize: 12,
        lineHeight: 17,
    },
    riskBadge: {
        minWidth: 46,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 14,
        backgroundColor: 'rgba(201, 143, 255, 0.12)',
        alignItems: 'center',
    },
    riskBadgeValue: {
        color: '#F5FBFF',
        fontSize: 16,
        fontWeight: '800',
    },
    profileInsightRow: {
        gap: 8,
    },
    profileInsightChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.12)',
        paddingHorizontal: 12,
        paddingVertical: 11,
    },
    profileInsightText: {
        flex: 1,
        color: '#D6C7EC',
        fontSize: 12,
        lineHeight: 18,
    },
    profileActions: {
        flexDirection: 'row',
        gap: 10,
    },
    actionButtonPrimary: {
        flex: 1.25,
        borderRadius: 15,
        backgroundColor: '#7C3AED',
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
    },
    actionButtonPrimaryText: {
        color: '#F5FBFF',
        fontSize: 13,
        fontWeight: '800',
    },
    actionButton: {
        flex: 1,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.18)',
        backgroundColor: 'rgba(255,255,255,0.04)',
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
    },
    actionButtonText: {
        color: '#E3D2F6',
        fontSize: 13,
        fontWeight: '700',
    },
    emptyCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.86)',
        borderColor: 'rgba(201, 143, 255, 0.14)',
        alignItems: 'flex-start',
        gap: 12,
    },
    emptyTitle: {
        color: '#F5FBFF',
        fontSize: 18,
        fontWeight: '800',
    },
    emptyText: {
        color: '#D6C7EC',
        fontSize: 14,
        lineHeight: 20,
    },
    presetsGrid: {
        gap: 10,
    },
    presetCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.86)',
        borderColor: 'rgba(201, 143, 255, 0.14)',
        padding: 18,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    presetCardDisabled: {
        opacity: 0.6,
    },
    presetIconWrap: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    presetName: {
        flex: 1,
        color: '#F5FBFF',
        fontSize: 15,
        fontWeight: '700',
    },
    presetNameDisabled: {
        color: '#B49FCD',
    },
});
