import { GlassCard } from '@/components/ui/GlassCard';
import { useI18n } from '@/services/i18n';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const platformIcons: Record<string, string> = {
    whatsapp: 'logo-whatsapp',
    telegram: 'paper-plane',
    sms: 'chatbubble',
    email: 'mail',
};
const platformColors: Record<string, string> = {
    whatsapp: '#25D366',
    telegram: '#0088cc',
    sms: '#FF9900',
    email: '#FF007F',
};

export default function HistoryScreen() {
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const { locale, t } = useI18n();
    const { analysisHistory, setReport } = useRelateStore();
    const [searchText, setSearchText] = useState('');
    const [modeFilter, setModeFilter] = useState<'all' | 'relationship' | 'business'>('all');
    const [riskFilter, setRiskFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');

    const handleOpenReport = (report: any) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setReport(report);
        router.push('/report' as any);
    };

    const formatDate = (iso: string) => {
        const d = new Date(iso);
        return d.toLocaleDateString(locale === 'zh-Hans' ? 'zh-CN' : locale, { day: 'numeric', month: 'long', year: 'numeric' });
    };
    const formatTime = (iso: string) => {
        const d = new Date(iso);
        return d.toLocaleTimeString(locale === 'zh-Hans' ? 'zh-CN' : locale, { hour: '2-digit', minute: '2-digit' });
    };

    const filteredHistory = useMemo(() => {
        const query = searchText.trim().toLowerCase();
        return analysisHistory.filter((item) => {
            const modeOk = modeFilter === 'all' ? true : item.mode === modeFilter;
            const riskOk = riskFilter === 'all'
                ? true
                : riskFilter === 'high'
                    ? item.riskScore > 70
                    : riskFilter === 'medium'
                        ? item.riskScore > 40 && item.riskScore <= 70
                        : item.riskScore <= 40;
            if (!modeOk || !riskOk) return false;
            if (!query) return true;
            const haystack = `${item.summary} ${item.disputeReason} ${item.platform}`.toLowerCase();
            return haystack.includes(query);
        });
    }, [analysisHistory, searchText, modeFilter, riskFilter]);

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#0D0620', '#1A114A', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />
            <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
                <Text style={styles.headerTitle}>{t('history.title')}</Text>
                {analysisHistory.length > 0 && (
                    <View style={styles.countBadge}>
                        <Text style={styles.countText}>{filteredHistory.length}</Text>
                    </View>
                )}
            </View>

            {analysisHistory.length > 0 && (
                <View style={styles.filtersContainer}>
                    <View style={styles.searchRow}>
                        <Ionicons name="search" size={16} color="#B1A8D9" />
                        <TextInput
                            value={searchText}
                            onChangeText={setSearchText}
                            placeholder={t('history.searchPlaceholder')}
                            placeholderTextColor="rgba(177, 168, 217, 0.4)"
                            style={styles.searchInput}
                        />
                        {searchText.length > 0 && (
                            <TouchableOpacity onPress={() => setSearchText('')} style={styles.clearBtn}>
                                <Ionicons name="close-circle" size={16} color="#B1A8D9" />
                            </TouchableOpacity>
                        )}
                    </View>

                    <View style={styles.chipsRow}>
                        {[
                            { key: 'all', label: t('history.mode.all') },
                            { key: 'relationship', label: t('history.mode.relationship') },
                            { key: 'business', label: t('history.mode.business') },
                        ].map((chip) => (
                            <TouchableOpacity
                                key={chip.key}
                                style={[styles.chip, modeFilter === chip.key && styles.chipActive]}
                                onPress={() => setModeFilter(chip.key as 'all' | 'relationship' | 'business')}
                            >
                                <Text style={[styles.chipText, modeFilter === chip.key && styles.chipTextActive]}>{chip.label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <View style={styles.chipsRow}>
                        {[
                            { key: 'all', label: t('history.risk.all') },
                            { key: 'high', label: t('history.risk.high') },
                            { key: 'medium', label: t('history.risk.medium') },
                            { key: 'low', label: t('history.risk.low') },
                        ].map((chip) => (
                            <TouchableOpacity
                                key={chip.key}
                                style={[styles.chip, riskFilter === chip.key && styles.chipActive]}
                                onPress={() => setRiskFilter(chip.key as 'all' | 'high' | 'medium' | 'low')}
                            >
                                <Text style={[styles.chipText, riskFilter === chip.key && styles.chipTextActive]}>{chip.label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            )}

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {filteredHistory.length > 0 ? (
                    filteredHistory.map((item, i) => (
                        <Animated.View key={item.id} entering={FadeInDown.delay(i * 80).duration(600)}>
                            <TouchableOpacity onPress={() => handleOpenReport(item)} activeOpacity={0.7}>
                                <GlassCard style={styles.historyCard}>
                                    <View style={styles.cardHeader}>
                                        <View style={styles.dateRow}>
                                            <Ionicons name="time-outline" size={14} color="#B1A8D9" />
                                            <Text style={styles.dateText}>{formatDate(item.createdAt)} • {formatTime(item.createdAt)}</Text>
                                        </View>
                                        <View style={[styles.riskBadge, {
                                            backgroundColor: item.riskScore > 70 ? 'rgba(255, 69, 0, 0.15)' : item.riskScore > 40 ? 'rgba(255, 215, 0, 0.15)' : 'rgba(37, 211, 102, 0.15)',
                                        }]}>
                                            <Text style={[styles.riskText, {
                                                color: item.riskScore > 70 ? '#FF4500' : item.riskScore > 40 ? '#FFD700' : '#25D366',
                                            }]}>{item.riskScore}</Text>
                                        </View>
                                    </View>
                                    <Text style={styles.reasonText}>{item.disputeReason}</Text>
                                    <Text style={styles.summaryText} numberOfLines={2}>{item.summary}</Text>
                                    <View style={styles.cardFooter}>
                                        <View style={styles.modeTag}>
                                            <Ionicons
                                                name={item.mode === 'relationship' ? 'heart' : 'briefcase'}
                                                size={12}
                                                color="#9D4EDD"
                                            />
                                            <Text style={styles.tagText}>
                                                {item.mode === 'relationship' ? t('history.modeTag.relationship') : t('history.modeTag.business')}
                                            </Text>
                                        </View>
                                        <View style={[styles.platformTag, {
                                            backgroundColor: `${platformColors[item.platform] ?? '#B1A8D9'}10`,
                                        }]}>
                                            <Ionicons
                                                name={(platformIcons[item.platform] ?? 'chatbubble') as any}
                                                size={12}
                                                color={platformColors[item.platform] ?? '#B1A8D9'}
                                            />
                                            <Text style={styles.tagText}>{item.platform}</Text>
                                        </View>
                                        <View style={styles.flagsTag}>
                                            <Ionicons name="warning" size={12} color="#FF007F" />
                                            <Text style={styles.tagText}>{t('history.flagsCount', { count: item.manipulationFlags.length })}</Text>
                                        </View>
                                        <Ionicons name="chevron-forward" size={16} color="rgba(177, 168, 217, 0.3)" style={{ marginLeft: 'auto' }} />
                                    </View>
                                </GlassCard>
                            </TouchableOpacity>
                        </Animated.View>
                    ))
                ) : analysisHistory.length > 0 ? (
                    <Animated.View entering={FadeIn.duration(500)} style={styles.emptyState}>
                        <View style={styles.emptyIcon}>
                            <Ionicons name="funnel-outline" size={48} color="rgba(157, 78, 221, 0.3)" />
                        </View>
                        <Text style={styles.emptyTitle}>{t('history.empty.filteredTitle')}</Text>
                        <Text style={styles.emptyDesc}>{t('history.empty.filteredDesc')}</Text>
                        <TouchableOpacity
                            style={styles.emptyCta}
                            onPress={() => {
                                setSearchText('');
                                setModeFilter('all');
                                setRiskFilter('all');
                            }}
                        >
                            <Ionicons name="refresh" size={18} color="#00F0FF" />
                            <Text style={styles.emptyCtaText}>{t('history.empty.filteredCta')}</Text>
                        </TouchableOpacity>
                    </Animated.View>
                ) : (
                    <Animated.View entering={FadeIn.duration(800)} style={styles.emptyState}>
                        <View style={styles.emptyIcon}>
                            <Ionicons name="time-outline" size={56} color="rgba(157, 78, 221, 0.3)" />
                        </View>
                        <Text style={styles.emptyTitle}>{t('history.empty.noneTitle')}</Text>
                        <Text style={styles.emptyDesc}>{t('history.empty.noneDesc')}</Text>
                        <TouchableOpacity
                            style={styles.emptyCta}
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                router.push('/upload' as any);
                            }}
                        >
                            <Ionicons name="add-circle" size={18} color="#00F0FF" />
                            <Text style={styles.emptyCtaText}>{t('history.empty.noneCta')}</Text>
                        </TouchableOpacity>
                    </Animated.View>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#080414' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingBottom: 16,
    },
    headerTitle: { color: '#fff', fontSize: 24, fontWeight: '700' },
    countBadge: {
        backgroundColor: 'rgba(0, 240, 255, 0.1)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.2)',
    },
    countText: { color: '#00F0FF', fontSize: 13, fontWeight: '700' },
    filtersContainer: {
        paddingHorizontal: 20,
        gap: 10,
        marginBottom: 12,
    },
    searchRow: {
        height: 42,
        borderRadius: 12,
        backgroundColor: 'rgba(26, 17, 74, 0.55)',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.15)',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
    },
    searchInput: {
        flex: 1,
        color: '#fff',
        fontSize: 13,
        paddingVertical: 0,
    },
    clearBtn: { padding: 2 },
    chipsRow: {
        flexDirection: 'row',
        gap: 8,
        flexWrap: 'wrap',
    },
    chip: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.2)',
        backgroundColor: 'rgba(26, 17, 74, 0.35)',
    },
    chipActive: {
        backgroundColor: 'rgba(0, 240, 255, 0.22)',
        borderColor: 'rgba(0, 240, 255, 0.6)',
    },
    chipText: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '600',
    },
    chipTextActive: {
        color: '#00F0FF',
    },
    scrollContent: { paddingHorizontal: 20, paddingBottom: 100 },

    historyCard: { padding: 16, marginBottom: 12, gap: 8 },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    dateText: { color: '#B1A8D9', fontSize: 12 },
    riskBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    riskText: { fontSize: 14, fontWeight: '700' },
    reasonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
    summaryText: { color: '#B1A8D9', fontSize: 12, lineHeight: 17, opacity: 0.7 },
    cardFooter: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 },
    modeTag: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: 'rgba(157, 78, 221, 0.1)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6,
    },
    platformTag: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6,
    },
    flagsTag: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: 'rgba(255, 0, 127, 0.08)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6,
    },
    tagText: { color: '#B1A8D9', fontSize: 11 },

    emptyState: { flex: 1, alignItems: 'center', paddingTop: 80, gap: 12 },
    emptyIcon: {
        width: 96, height: 96, borderRadius: 48,
        backgroundColor: 'rgba(157, 78, 221, 0.08)',
        alignItems: 'center', justifyContent: 'center',
    },
    emptyTitle: { color: '#E0AAFF', fontSize: 20, fontWeight: '600' },
    emptyDesc: { color: '#B1A8D9', fontSize: 14, textAlign: 'center', opacity: 0.6 },
    emptyCta: {
        flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8,
        backgroundColor: 'rgba(0, 240, 255, 0.08)', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14,
        borderWidth: 1, borderColor: 'rgba(0, 240, 255, 0.15)',
    },
    emptyCtaText: { color: '#00F0FF', fontSize: 14, fontWeight: '600' },
});
