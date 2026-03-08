import { GlassCard } from '@/components/ui/GlassCard';
import { isFirebaseConfigured } from '@/services/firebase';
import { useI18n } from '@/services/i18n';
import { buildLocalPrivacyExport, clearCloudMetadata } from '@/services/privacy';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import {
    Alert,
    SafeAreaView,
    ScrollView,
    Share,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

export default function PrivacyScreen() {
    const router = useRouter();
    const { t } = useI18n();
    const {
        analysisHistory,
        profiles,
        currentReport,
        isPrivateMode,
        setIsPrivateMode,
        isCloudSyncEnabled,
        setCloudSyncEnabled,
        resetAppState,
    } = useRelateStore();

    const deviceSummary = useMemo(() => ({
        analysisCount: analysisHistory.length,
        profileCount: profiles.length,
        hasCurrentReport: Boolean(currentReport),
    }), [analysisHistory.length, currentReport, profiles.length]);

    const dataPillars = useMemo(
        () => [
            {
                icon: 'phone-portrait-outline',
                title: t('privacy.pillar.local.title'),
                lines: [
                    t('privacy.pillar.local.line1'),
                    t('privacy.pillar.local.line2'),
                    t('privacy.pillar.local.line3'),
                    t('privacy.pillar.local.line4'),
                ],
                accent: '#7CE3D1',
            },
            {
                icon: 'server-outline',
                title: t('privacy.pillar.processing.title'),
                lines: [
                    t('privacy.pillar.processing.line1'),
                    t('privacy.pillar.processing.line2'),
                    t('privacy.pillar.processing.line3'),
                ],
                accent: '#F78FB3',
            },
            {
                icon: 'cloud-outline',
                title: t('privacy.pillar.firebase.title'),
                lines: [
                    t('privacy.pillar.firebase.line1'),
                    t('privacy.pillar.firebase.line2'),
                    t('privacy.pillar.firebase.line3'),
                    t('privacy.pillar.firebase.line4'),
                ],
                accent: '#F2C879',
            },
        ],
        [t]
    );

    const handleExport = async () => {
        try {
            Haptics.selectionAsync();
            const payload = buildLocalPrivacyExport();
            await Share.share({
                title: t('privacy.export.shareTitle'),
                message: JSON.stringify(payload, null, 2),
            });
        } catch (error: any) {
            Alert.alert(t('privacy.export.errorTitle'), error?.message ?? t('privacy.export.errorDesc'));
        }
    };

    const handleClearCloud = () => {
        Alert.alert(
            t('privacy.clearCloud.confirmTitle'),
            t('privacy.clearCloud.confirmDesc'),
            [
                { text: t('common.cancel'), style: 'cancel' },
                {
                    text: t('privacy.clearCloud.confirmCta'),
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await clearCloudMetadata();
                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                            Alert.alert(
                                t('privacy.clearCloud.successTitle'),
                                t('privacy.clearCloud.successDesc')
                            );
                        } catch (error: any) {
                            Alert.alert(t('privacy.clearCloud.errorTitle'), error?.message ?? t('privacy.clearCloud.errorDesc'));
                        }
                    },
                },
            ]
        );
    };

    const handleDeleteAll = () => {
        Alert.alert(
            t('privacy.deleteAll.confirmTitle'),
            t('privacy.deleteAll.confirmDesc'),
            [
                { text: t('common.cancel'), style: 'cancel' },
                {
                    text: t('common.delete'),
                    style: 'destructive',
                    onPress: async () => {
                        await resetAppState();
                        router.replace('/onboarding' as any);
                    },
                },
            ]
        );
    };

    return (
        <View style={styles.container}>
            <LinearGradient colors={['#071018', '#0D1622', '#060B12']} style={StyleSheet.absoluteFillObject} />
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
                        <Ionicons name="chevron-back" size={24} color="#F4F7FB" />
                    </TouchableOpacity>
                    <View style={styles.headerTextWrap}>
                        <Text style={styles.headerTitle}>{t('privacy.title')}</Text>
                        <Text style={styles.headerSubtitle}>{t('privacy.subtitle')}</Text>
                    </View>
                    <View style={styles.headerSpacer} />
                </View>

                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <GlassCard style={styles.heroCard}>
                        <Text style={styles.heroEyebrow}>{t('privacy.hero.eyebrow')}</Text>
                        <Text style={styles.heroTitle}>{t('privacy.hero.title')}</Text>
                        <Text style={styles.heroText}>
                            {t('privacy.hero.text')}
                        </Text>
                    </GlassCard>

                    <View style={styles.pillarGrid}>
                        {dataPillars.map((pillar, index) => (
                            <GlassCard key={pillar.title} style={[styles.pillarCard, index === dataPillars.length - 1 && styles.pillarCardWide]}>
                                <View style={[styles.pillarIcon, { backgroundColor: `${pillar.accent}18` }]}>
                                    <Ionicons name={pillar.icon as any} size={20} color={pillar.accent} />
                                </View>
                                <Text style={styles.pillarTitle}>{pillar.title}</Text>
                                {pillar.lines.map((line) => (
                                    <Text key={line} style={styles.pillarLine}>• {line}</Text>
                                ))}
                            </GlassCard>
                        ))}
                    </View>

                    <GlassCard style={styles.statusCard}>
                        <Text style={styles.sectionLabel}>{t('privacy.section.status')}</Text>
                        <View style={styles.statusGrid}>
                            <View style={styles.statusItem}>
                                <Text style={styles.statusValue}>{deviceSummary.analysisCount}</Text>
                                <Text style={styles.statusText}>{t('privacy.status.localAnalyses')}</Text>
                            </View>
                            <View style={styles.statusItem}>
                                <Text style={styles.statusValue}>{deviceSummary.profileCount}</Text>
                                <Text style={styles.statusText}>{t('privacy.status.localProfiles')}</Text>
                            </View>
                            <View style={styles.statusItem}>
                                <Text style={styles.statusValue}>
                                    {deviceSummary.hasCurrentReport
                                        ? t('privacy.status.openReport.present')
                                        : t('privacy.status.openReport.absent')}
                                </Text>
                                <Text style={styles.statusText}>{t('privacy.status.openReport')}</Text>
                            </View>
                        </View>
                        <View style={styles.cloudBadge}>
                            <Ionicons
                                name={isFirebaseConfigured() && isCloudSyncEnabled ? 'cloud-done-outline' : 'cloud-offline-outline'}
                                size={16}
                                color={isFirebaseConfigured() && isCloudSyncEnabled ? '#7CE3D1' : '#F2C879'}
                            />
                            <Text style={styles.cloudBadgeText}>
                                {isFirebaseConfigured()
                                    ? isCloudSyncEnabled
                                        ? t('privacy.cloud.syncOn')
                                        : t('privacy.cloud.syncOff')
                                    : t('privacy.cloud.disabled')}
                            </Text>
                        </View>
                    </GlassCard>

                    <GlassCard style={styles.toggleCard}>
                        <Text style={styles.sectionLabel}>{t('privacy.section.controls')}</Text>

                        <View style={styles.toggleRow}>
                            <View style={styles.toggleCopy}>
                                <Text style={styles.toggleTitle}>{t('privacy.control.privateMode.title')}</Text>
                                <Text style={styles.toggleDesc}>{t('privacy.control.privateMode.desc')}</Text>
                            </View>
                            <Switch
                                value={isPrivateMode}
                                onValueChange={setIsPrivateMode}
                                trackColor={{ false: 'rgba(177, 168, 217, 0.15)', true: 'rgba(124, 227, 209, 0.38)' }}
                                thumbColor={isPrivateMode ? '#7CE3D1' : '#D9E4EF'}
                            />
                        </View>

                        <View style={styles.toggleDivider} />

                        <View style={styles.toggleRow}>
                            <View style={styles.toggleCopy}>
                                <Text style={styles.toggleTitle}>{t('privacy.control.metadataSync.title')}</Text>
                                <Text style={styles.toggleDesc}>{t('privacy.control.metadataSync.desc')}</Text>
                            </View>
                            <Switch
                                value={isCloudSyncEnabled}
                                onValueChange={setCloudSyncEnabled}
                                trackColor={{ false: 'rgba(177, 168, 217, 0.15)', true: 'rgba(124, 227, 209, 0.38)' }}
                                thumbColor={isCloudSyncEnabled ? '#7CE3D1' : '#D9E4EF'}
                            />
                        </View>
                    </GlassCard>

                    <View style={styles.actions}>
                        <TouchableOpacity style={styles.primaryAction} onPress={handleExport}>
                            <Ionicons name="download-outline" size={18} color="#08111B" />
                            <Text style={styles.primaryActionText}>{t('privacy.action.export')}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.secondaryAction} onPress={handleClearCloud}>
                            <Ionicons name="cloud-offline-outline" size={18} color="#F2C879" />
                            <Text style={styles.secondaryActionText}>{t('privacy.action.clearCloud')}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.dangerAction} onPress={handleDeleteAll}>
                            <Ionicons name="trash-outline" size={18} color="#FF8F8F" />
                            <Text style={styles.dangerActionText}>{t('privacy.action.deleteAll')}</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#060B12',
    },
    safeArea: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 8,
        paddingBottom: 14,
        gap: 14,
    },
    headerBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    headerTextWrap: {
        flex: 1,
        gap: 2,
    },
    headerTitle: {
        color: '#F4F7FB',
        fontSize: 20,
        fontWeight: '700',
    },
    headerSubtitle: {
        color: '#8CA0BA',
        fontSize: 12,
        lineHeight: 17,
    },
    headerSpacer: {
        width: 36,
    },
    content: {
        paddingHorizontal: 20,
        paddingBottom: 28,
        gap: 12,
    },
    heroCard: {
        backgroundColor: 'rgba(8, 19, 28, 0.96)',
        borderColor: 'rgba(124, 227, 209, 0.18)',
        padding: 16,
        gap: 6,
    },
    heroEyebrow: {
        color: '#7CE3D1',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.1,
    },
    heroTitle: {
        color: '#F4F7FB',
        fontSize: 19,
        lineHeight: 26,
        fontWeight: '800',
    },
    heroText: {
        color: '#B9C6D6',
        fontSize: 12,
        lineHeight: 18,
    },
    pillarGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    pillarCard: {
        width: '48.5%',
        backgroundColor: 'rgba(10, 20, 30, 0.95)',
        borderColor: 'rgba(177, 168, 217, 0.12)',
        padding: 14,
        gap: 4,
    },
    pillarCardWide: {
        width: '100%',
    },
    pillarIcon: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
    },
    pillarTitle: {
        color: '#F4F7FB',
        fontSize: 15,
        fontWeight: '700',
    },
    pillarLine: {
        color: '#B9C6D6',
        fontSize: 12,
        lineHeight: 17,
    },
    statusCard: {
        backgroundColor: 'rgba(10, 20, 30, 0.95)',
        borderColor: 'rgba(177, 168, 217, 0.12)',
        padding: 14,
        gap: 10,
    },
    sectionLabel: {
        color: '#8CA0BA',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.1,
    },
    statusGrid: {
        flexDirection: 'row',
        gap: 10,
    },
    statusItem: {
        flex: 1,
        borderRadius: 16,
        paddingVertical: 12,
        paddingHorizontal: 10,
        backgroundColor: 'rgba(17, 34, 48, 0.94)',
        alignItems: 'center',
        gap: 4,
    },
    statusValue: {
        color: '#F4F7FB',
        fontSize: 20,
        fontWeight: '800',
    },
    statusText: {
        color: '#8CA0BA',
        fontSize: 11,
        textAlign: 'center',
    },
    cloudBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 14,
        backgroundColor: 'rgba(17, 34, 48, 0.94)',
    },
    cloudBadgeText: {
        color: '#D4E3EE',
        fontSize: 12,
        fontWeight: '600',
    },
    toggleCard: {
        backgroundColor: 'rgba(10, 20, 30, 0.95)',
        borderColor: 'rgba(177, 168, 217, 0.12)',
        padding: 14,
        gap: 10,
    },
    toggleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    toggleCopy: {
        flex: 1,
        gap: 4,
    },
    toggleTitle: {
        color: '#F4F7FB',
        fontSize: 15,
        fontWeight: '700',
    },
    toggleDesc: {
        color: '#8CA0BA',
        fontSize: 11,
        lineHeight: 16,
    },
    toggleDivider: {
        height: 1,
        backgroundColor: 'rgba(177, 168, 217, 0.08)',
    },
    actions: {
        gap: 10,
        paddingBottom: 8,
    },
    primaryAction: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 48,
        borderRadius: 16,
        backgroundColor: '#7CE3D1',
    },
    primaryActionText: {
        color: '#08111B',
        fontSize: 14,
        fontWeight: '800',
    },
    secondaryAction: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 46,
        borderRadius: 16,
        backgroundColor: 'rgba(17, 34, 48, 0.94)',
        borderWidth: 1,
        borderColor: 'rgba(242, 200, 121, 0.2)',
    },
    secondaryActionText: {
        color: '#F2C879',
        fontSize: 14,
        fontWeight: '700',
    },
    dangerAction: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 46,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 143, 143, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 143, 143, 0.18)',
    },
    dangerActionText: {
        color: '#FF8F8F',
        fontSize: 14,
        fontWeight: '700',
    },
});
