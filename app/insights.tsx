import { AnimatedWave } from '@/components/ui/AnimatedWave';
import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useI18n } from '@/services/i18n';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';

export default function InsightsScreen() {
    const { t } = useI18n();
    const router = useRouter();
    const { currentReport } = useRelateStore();
    const report = currentReport;

    const stressLevel = report?.stressLevel ?? 78;
    const frustrationLevel = report?.frustrationLevel ?? 64;

    const steps = [
        {
            title: t('insights.step.1.title'),
            desc: t('insights.step.1.desc'),
            icon: 'shield-checkmark' as const,
            color: '#25D366',
        },
        {
            title: t('insights.step.2.title'),
            desc: t('insights.step.2.desc'),
            icon: 'chatbubbles' as const,
            color: '#FFD700',
        },
        {
            title: t('insights.step.3.title'),
            desc: t('insights.step.3.desc'),
            icon: 'calendar' as const,
            color: '#9D4EDD',
        },
    ];

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#0D0620', '#1A114A', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={28} color="#fff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{t('insights.title')}</Text>
                    <View style={styles.aiAvatar}>
                        <Ionicons name="sparkles" size={18} color="#9D4EDD" />
                    </View>
                </View>

                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

                    {/* Emotion Header */}
                    <Animated.Text entering={FadeIn.delay(100)} style={styles.sectionLabel}>
                        {t('insights.section.emotion')}
                    </Animated.Text>

                    {/* Stress Meter */}
                    <Animated.View entering={FadeInUp.delay(200).duration(800)}>
                        <GlassCard style={styles.meterCard}>
                            <View style={styles.meterHeader}>
                                <View style={styles.meterTitleRow}>
                                    <View style={[styles.meterIconBg, { backgroundColor: 'rgba(255, 69, 0, 0.12)' }]}>
                                        <Ionicons name="pulse" size={20} color="#FF4500" />
                                    </View>
                                    <Text style={styles.meterTitle}>{t('insights.meter.stress.title')}</Text>
                                </View>
                                <Text style={[styles.meterValue, { color: '#FF4500' }]}>%{stressLevel}</Text>
                            </View>
                            <AnimatedWave color="#FF4500" height={50} intensity={stressLevel} />
                            <View style={styles.meterFooter}>
                                <Text style={styles.meterFooterText}>
                                    {stressLevel > 70 ? t('insights.meter.stress.high') : t('insights.meter.stress.normal')}
                                </Text>
                            </View>
                        </GlassCard>
                    </Animated.View>

                    {/* Frustration Meter */}
                    <Animated.View entering={FadeInUp.delay(350).duration(800)}>
                        <GlassCard style={styles.meterCard}>
                            <View style={styles.meterHeader}>
                                <View style={styles.meterTitleRow}>
                                    <View style={[styles.meterIconBg, { backgroundColor: 'rgba(0, 136, 204, 0.12)' }]}>
                                        <Ionicons name="water" size={20} color="#0088cc" />
                                    </View>
                                    <Text style={styles.meterTitle}>{t('insights.meter.frustration.title')}</Text>
                                </View>
                                <Text style={[styles.meterValue, { color: '#0088cc' }]}>%{frustrationLevel}</Text>
                            </View>
                            <AnimatedWave color="#0088cc" height={50} intensity={frustrationLevel} />
                        </GlassCard>
                    </Animated.View>

                    {/* Emotion Signals Progress Bars */}
                    {report && (
                        <Animated.View entering={FadeInUp.delay(500).duration(800)}>
                            <GlassCard style={styles.emotionBarsCard}>
                                <Text style={styles.cardTitle}>{t('insights.signals.title')}</Text>
                                {report.emotionSignals.map((signal, index) => (
                                    <View key={signal.label} style={index > 0 ? { marginTop: 14 } : undefined}>
                                        <ProgressBar
                                            label={signal.label}
                                            value={signal.value}
                                            color={signal.color}
                                            icon={signal.icon as any}
                                        />
                                    </View>
                                ))}
                            </GlassCard>
                        </Animated.View>
                    )}

                    {/* Recommended Steps */}
                    <Animated.Text entering={FadeIn.delay(600)} style={[styles.sectionLabel, { marginTop: 8 }]}>
                        {t('insights.section.steps')}
                    </Animated.Text>

                    <View style={styles.stepsContainer}>
                        {steps.map((step, i) => (
                            <Animated.View key={i} entering={FadeInUp.delay(700 + i * 120).springify()}>
                                <GlassCard style={styles.stepCard}>
                                    <View style={[styles.stepIcon, { borderColor: step.color, backgroundColor: `${step.color}12` }]}>
                                        <Ionicons name={step.icon} size={28} color={step.color} />
                                    </View>
                                    <View style={styles.stepContent}>
                                        <Text style={styles.stepTitle}>{i + 1}. {step.title}</Text>
                                        <Text style={styles.stepDesc}>{step.desc}</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={20} color="#B1A8D9" />
                                </GlassCard>
                            </Animated.View>
                        ))}
                    </View>

                    {/* CTA */}
                    <Animated.View entering={FadeInDown.delay(1000).springify()} style={styles.ctaContainer}>
                        <NeonButton
                            title={t('insights.btn.plan')}
                            onPress={() => router.push('/plan' as any)}
                            fullWidth
                        />
                    </Animated.View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#080414' },
    safeArea: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 16,
    },
    backButton: { padding: 4 },
    headerTitle: { color: '#fff', fontSize: 20, fontWeight: '600' },
    aiAvatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(157, 78, 221, 0.15)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.3)',
    },
    scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },

    sectionLabel: {
        color: '#B1A8D9',
        fontSize: 13,
        fontWeight: '600',
        letterSpacing: 1.5,
        marginBottom: 16,
        textAlign: 'center',
    },

    // Meter
    meterCard: {
        paddingVertical: 20,
        paddingHorizontal: 20,
        marginBottom: 14,
        gap: 12,
    },
    meterHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    meterTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    meterIconBg: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    meterTitle: {
        color: '#fff',
        fontSize: 20,
        fontWeight: '500',
    },
    meterValue: {
        fontSize: 32,
        fontWeight: '800',
    },
    meterFooter: {
        backgroundColor: 'rgba(255, 69, 0, 0.08)',
        borderRadius: 8,
        paddingVertical: 6,
        paddingHorizontal: 10,
    },
    meterFooterText: {
        color: '#FF4500',
        fontSize: 12,
        fontWeight: '500',
        textAlign: 'center',
    },

    // Emotion bars
    emotionBarsCard: {
        paddingVertical: 20,
        marginBottom: 16,
    },
    cardTitle: {
        color: '#E0AAFF',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 16,
    },

    // Steps
    stepsContainer: {
        gap: 12,
    },
    stepCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        gap: 14,
    },
    stepIcon: {
        width: 52,
        height: 52,
        borderRadius: 16,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepContent: {
        flex: 1,
        gap: 2,
    },
    stepTitle: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '600',
    },
    stepDesc: {
        color: '#B1A8D9',
        fontSize: 12,
        opacity: 0.7,
    },

    ctaContainer: {
        marginTop: 28,
        marginBottom: 20,
    },
});
