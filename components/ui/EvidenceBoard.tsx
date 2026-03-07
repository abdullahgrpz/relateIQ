import { interpolate, TranslationKey, useI18n } from '@/services/i18n';
import { AnalysisReport } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { GlassCard } from './GlassCard';

interface EvidenceBoardProps {
    report: AnalysisReport;
}

const getConfidenceTone = (value: number, t: (key: TranslationKey) => string) => {
    if (value >= 85) return { label: t('evidence.tone.high'), color: '#7CE3D1' };
    if (value >= 65) return { label: t('evidence.tone.medium'), color: '#F2C879' };
    return { label: t('evidence.tone.low'), color: '#FF8F8F' };
};

const getSpeakerText = (speaker: 'you' | 'them' | 'unknown', t: (key: TranslationKey) => string) => {
    if (speaker === 'you') return t('evidence.speaker.you');
    if (speaker === 'them') return t('evidence.speaker.them');
    return t('evidence.speaker.unknown');
};

export function EvidenceBoard({ report }: EvidenceBoardProps) {
    const { t } = useI18n();
    const analysisConfidence = report.analysisConfidence ?? 72;
    const speakerConfidence = report.speakerConfidence ?? 65;
    const evidenceHighlights = Array.isArray(report.evidenceHighlights) ? report.evidenceHighlights : [];
    const analysisTone = getConfidenceTone(analysisConfidence, t);
    const speakerTone = getConfidenceTone(speakerConfidence, t);

    return (
        <GlassCard style={styles.card}>
            <View style={styles.header}>
                <View style={styles.headerTitleWrap}>
                    <Ionicons name="document-text-outline" size={18} color="#7CE3D1" />
                    <Text style={styles.title}>{t('evidence.title')}</Text>
                </View>
                <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>{evidenceHighlights.length}</Text>
                </View>
            </View>

            <View style={styles.metricsRow}>
                <View style={styles.metricCard}>
                    <Text style={styles.metricLabel}>{t('evidence.metric.analysis')}</Text>
                    <Text style={[styles.metricValue, { color: analysisTone.color }]}>{analysisConfidence}</Text>
                    <Text style={[styles.metricHint, { color: analysisTone.color }]}>{analysisTone.label}</Text>
                </View>
                <View style={styles.metricCard}>
                    <Text style={styles.metricLabel}>{t('evidence.metric.speaker')}</Text>
                    <Text style={[styles.metricValue, { color: speakerTone.color }]}>{speakerConfidence}</Text>
                    <Text style={[styles.metricHint, { color: speakerTone.color }]}>{speakerTone.label}</Text>
                </View>
            </View>

            <Text style={styles.explainer}>
                {t('evidence.explainer')}
            </Text>

            <View style={styles.evidenceList}>
                {evidenceHighlights.length > 0 ? (
                    evidenceHighlights.map((item) => (
                        <View key={item.id} style={styles.evidenceItem}>
                            <View style={styles.evidenceHeader}>
                                <Text style={styles.speakerTag}>{getSpeakerText(item.speaker, t)}</Text>
                                <Text style={styles.evidenceConfidence}>{interpolate(t('evidence.confidence'), { conf: item.confidence.toString() })}</Text>
                            </View>
                            <Text style={styles.evidenceQuote}>“{item.quote}”</Text>
                            <Text style={styles.evidenceInsight}>{item.insight}</Text>
                        </View>
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="chatbubbles-outline" size={16} color="#8CA0BA" />
                        <Text style={styles.emptyStateText}>
                            {t('evidence.empty')}
                        </Text>
                    </View>
                )}
            </View>
        </GlassCard>
    );
}

const styles = StyleSheet.create({
    card: {
        padding: 20,
        marginBottom: 16,
        backgroundColor: 'rgba(8, 19, 28, 0.94)',
        borderColor: 'rgba(124, 227, 209, 0.18)',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    headerTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    title: {
        color: '#F4F7FB',
        fontSize: 17,
        fontWeight: '700',
    },
    countBadge: {
        minWidth: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(124, 227, 209, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(124, 227, 209, 0.28)',
    },
    countBadgeText: {
        color: '#7CE3D1',
        fontSize: 12,
        fontWeight: '800',
    },
    metricsRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 14,
    },
    metricCard: {
        flex: 1,
        borderRadius: 18,
        backgroundColor: 'rgba(17, 34, 48, 0.94)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.12)',
        paddingHorizontal: 14,
        paddingVertical: 16,
        gap: 4,
    },
    metricLabel: {
        color: '#8CA0BA',
        fontSize: 12,
        fontWeight: '600',
    },
    metricValue: {
        fontSize: 24,
        fontWeight: '800',
    },
    metricHint: {
        fontSize: 12,
        fontWeight: '700',
    },
    explainer: {
        color: '#B9C6D6',
        fontSize: 12,
        lineHeight: 18,
        marginBottom: 14,
    },
    evidenceList: {
        gap: 12,
    },
    evidenceItem: {
        borderRadius: 18,
        padding: 16,
        backgroundColor: 'rgba(17, 34, 48, 0.9)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.1)',
        gap: 8,
    },
    evidenceHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    speakerTag: {
        color: '#7CE3D1',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    evidenceConfidence: {
        color: '#8CA0BA',
        fontSize: 11,
        fontWeight: '700',
    },
    evidenceQuote: {
        color: '#F4F7FB',
        fontSize: 14,
        lineHeight: 21,
        fontWeight: '600',
    },
    evidenceInsight: {
        color: '#B9C6D6',
        fontSize: 13,
        lineHeight: 20,
    },
    emptyState: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderRadius: 16,
        padding: 14,
        backgroundColor: 'rgba(17, 34, 48, 0.9)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.1)',
    },
    emptyStateText: {
        flex: 1,
        color: '#B9C6D6',
        fontSize: 13,
        lineHeight: 19,
    },
});
