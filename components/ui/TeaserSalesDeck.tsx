import { GlassCard } from '@/components/ui/GlassCard';
import { useI18n } from '@/services/i18n';
import { openPaywallForFeature } from '@/services/premiumFlow';
import type { AnalysisReport } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface TeaserSalesDeckProps {
    report: AnalysisReport;
}

export function TeaserSalesDeck({ report }: TeaserSalesDeckProps) {
    const { t } = useI18n();

    const previewSignals = useMemo(
        () => [
            {
                icon: 'flame-outline',
                label: t('report.reason'),
                value: report.disputeReason,
                accent: '#FF7A59',
            },
            {
                icon: 'flash-outline',
                label: t('report.triggerPoints'),
                value: report.triggerPoints[0] || report.keyInsights[0] || report.summary,
                accent: '#FFD166',
            },
            {
                icon: 'paper-plane-outline',
                label: t('premium.feature.replySuggestions'),
                value: report.replies[0]?.label || t('report.replyFallback'),
                accent: '#7CE3D1',
            },
        ],
        [report.disputeReason, report.keyInsights, report.replies, report.summary, report.triggerPoints, t]
    );

    const previewCards = useMemo(
        () => [
            {
                icon: 'document-text-outline',
                title: t('premium.feature.evidenceBoard'),
                body: t('report.teaser.preview.evidence'),
                feature: 'evidence_board' as const,
                accent: '#00F0FF',
            },
            {
                icon: 'chatbubble-ellipses-outline',
                title: t('premium.feature.replySuggestions'),
                body: t('report.teaser.preview.reply'),
                feature: 'reply_suggestions' as const,
                accent: '#E0AAFF',
            },
            {
                icon: 'repeat-outline',
                title: t('premium.feature.patternMemory'),
                body: t('report.teaser.preview.pattern'),
                feature: 'pattern_memory' as const,
                accent: '#FFD166',
            },
            {
                icon: 'sparkles-outline',
                title: t('premium.feature.guidedRepair'),
                body: t('report.teaser.preview.plan'),
                feature: 'guided_repair' as const,
                accent: '#7CE3D1',
            },
        ],
        [t]
    );

    const openMainPaywall = () => {
        openPaywallForFeature({
            feature: 'full_analysis',
            sourceRoute: '/report',
            reportId: report.id,
        });
    };

    return (
        <View style={styles.container}>
            <GlassCard style={styles.heroCard}>
                <LinearGradient
                    colors={['rgba(157, 78, 221, 0.18)', 'rgba(255, 0, 127, 0.08)', 'rgba(0, 240, 255, 0.06)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFillObject}
                />
                <View style={styles.badgeRow}>
                    <View style={styles.badge}>
                        <Ionicons name="diamond-outline" size={14} color="#FFD166" />
                        <Text style={styles.badgeText}>{t('report.teaser.badge')}</Text>
                    </View>
                </View>

                <Text style={styles.heroTitle}>{t('report.teaser.heroTitle')}</Text>
                <Text style={styles.heroSummary}>{report.summary}</Text>

                <View style={styles.statRow}>
                    <View style={styles.statCard}>
                        <Text style={styles.statValue}>{report.youPercent}%</Text>
                        <Text style={styles.statLabel}>{t('report.teaser.stat.yourTurns')}</Text>
                    </View>
                    <View style={styles.statCard}>
                        <Text style={styles.statValue}>{report.themPercent}%</Text>
                        <Text style={styles.statLabel}>{t('report.teaser.stat.theirTurns')}</Text>
                    </View>
                    <View style={styles.statCard}>
                        <Text style={styles.statValue}>{t('report.teaser.stat.previewValue')}</Text>
                        <Text style={styles.statLabel}>{t('report.teaser.stat.preview')}</Text>
                    </View>
                </View>

                <View style={styles.signalList}>
                    {previewSignals.map((signal) => (
                        <View key={signal.label} style={styles.signalRow}>
                            <View style={[styles.signalIconWrap, { backgroundColor: `${signal.accent}1F` }]}>
                                <Ionicons name={signal.icon as any} size={16} color={signal.accent} />
                            </View>
                            <View style={styles.signalTextWrap}>
                                <Text style={styles.signalLabel}>{signal.label}</Text>
                                <Text style={styles.signalValue} numberOfLines={2}>
                                    {signal.value}
                                </Text>
                            </View>
                        </View>
                    ))}
                </View>

                <TouchableOpacity style={styles.primaryButton} onPress={openMainPaywall} activeOpacity={0.9}>
                    <Text style={styles.primaryButtonText}>{t('premium.unlock_now')}</Text>
                </TouchableOpacity>
                <Text style={styles.heroFootnote}>{t('report.teaser.heroFootnote')}</Text>
            </GlassCard>

            <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t('report.teaser.sectionTitle')}</Text>
                <Text style={styles.sectionBody}>{t('report.teaser.sectionBody')}</Text>
            </View>

            {previewCards.map((card) => (
                <TouchableOpacity
                    key={card.feature}
                    activeOpacity={0.92}
                    onPress={() =>
                        openPaywallForFeature({
                            feature: card.feature,
                            sourceRoute: '/report',
                            reportId: report.id,
                        })
                    }
                >
                    <GlassCard style={styles.previewCard}>
                        <View style={[styles.previewIconWrap, { backgroundColor: `${card.accent}22` }]}>
                            <Ionicons name={card.icon as any} size={18} color={card.accent} />
                        </View>
                        <View style={styles.previewTextWrap}>
                            <Text style={styles.previewEyebrow}>{t('report.teaser.badge')}</Text>
                            <Text style={styles.previewTitle}>{card.title}</Text>
                            <Text style={styles.previewBody}>{card.body}</Text>
                            <View style={styles.previewFooter}>
                                <Text style={styles.previewFooterText}>{t('premium.unlock_now')}</Text>
                                <Ionicons name="arrow-forward" size={14} color="#FFD166" />
                            </View>
                        </View>
                    </GlassCard>
                </TouchableOpacity>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        gap: 16,
    },
    heroCard: {
        padding: 22,
        overflow: 'hidden',
    },
    badgeRow: {
        flexDirection: 'row',
        marginBottom: 14,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 7,
        backgroundColor: 'rgba(255, 209, 102, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 209, 102, 0.18)',
    },
    badgeText: {
        color: '#FFD166',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    heroTitle: {
        color: '#FFFFFF',
        fontSize: 26,
        fontWeight: '800',
        lineHeight: 32,
    },
    heroSummary: {
        marginTop: 12,
        color: '#E7DCF9',
        fontSize: 15,
        lineHeight: 24,
    },
    statRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 20,
    },
    statCard: {
        flex: 1,
        borderRadius: 18,
        paddingVertical: 14,
        paddingHorizontal: 12,
        backgroundColor: 'rgba(255, 255, 255, 0.04)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.06)',
    },
    statValue: {
        color: '#FFFFFF',
        fontSize: 22,
        fontWeight: '800',
    },
    statLabel: {
        marginTop: 6,
        color: '#B1A8D9',
        fontSize: 12,
        lineHeight: 18,
    },
    primaryButton: {
        marginTop: 22,
        borderRadius: 18,
        paddingVertical: 16,
        alignItems: 'center',
        backgroundColor: '#9D4EDD',
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '800',
    },
    heroFootnote: {
        marginTop: 12,
        color: '#B1A8D9',
        fontSize: 12,
        lineHeight: 19,
        textAlign: 'center',
    },
    sectionHeader: {
        marginTop: 4,
    },
    signalList: {
        marginTop: 18,
        gap: 10,
    },
    signalRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        padding: 14,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.035)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.06)',
    },
    signalIconWrap: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    signalTextWrap: {
        flex: 1,
    },
    signalLabel: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.8,
    },
    signalValue: {
        marginTop: 4,
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '600',
        lineHeight: 20,
    },
    sectionTitle: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '700',
    },
    sectionBody: {
        marginTop: 6,
        color: '#B1A8D9',
        fontSize: 14,
        lineHeight: 22,
    },
    previewCard: {
        flexDirection: 'row',
        gap: 14,
        padding: 18,
        alignItems: 'flex-start',
    },
    previewIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    previewTextWrap: {
        flex: 1,
    },
    previewEyebrow: {
        color: '#FFD166',
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    previewTitle: {
        marginTop: 6,
        color: '#FFFFFF',
        fontSize: 17,
        fontWeight: '700',
    },
    previewBody: {
        marginTop: 6,
        color: '#D9CDF3',
        fontSize: 14,
        lineHeight: 22,
    },
    previewFooter: {
        marginTop: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    previewFooterText: {
        color: '#FFD166',
        fontSize: 12,
        fontWeight: '700',
    },
});
