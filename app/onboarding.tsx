import { DemoReportModal } from '@/components/ui/DemoReportModal';
import { useI18n } from '@/services/i18n';
import { hasLegalLink, openLegalLink } from '@/services/legal';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ImageBackground, Image as RNImage, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
    Easing,
    FadeIn,
    FadeInDown,
    FadeInRight,
    FadeInUp,
    FadeOut,
    interpolate,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withTiming
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function OnboardingScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const completeOnboarding = useRelateStore((s) => s.completeOnboarding);
    const { t } = useI18n();

    const slides = [
        {
            id: 'scan',
            icon: 'eye',
            title: t('onboarding.slide1.title'),
            description: t('onboarding.slide1.desc'),
            color: '#00F0FF',
        },
        {
            id: 'score',
            icon: 'flash',
            title: t('onboarding.slide2.title'),
            description: t('onboarding.slide2.desc'),
            color: '#9D4EDD',
        },
        {
            id: 'simulation',
            icon: 'people',
            title: t('onboarding.slide3.title'),
            description: t('onboarding.slide3.desc'),
            color: '#FF007F',
        },
    ];

    const [step, setStep] = useState(0);
    const [showDemo, setShowDemo] = useState(false);

    const pulse = useSharedValue(0);

    useEffect(() => {
        pulse.value = withRepeat(
            withSequence(
                withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
                withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.ease) })
            ),
            -1,
            true
        );
    }, [pulse]);

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.15]) }],
        opacity: interpolate(pulse.value, [0, 1], [0.6, 1]),
    }));

    const outerRingStyle = useAnimatedStyle(() => ({
        transform: [{ scale: interpolate(pulse.value, [0, 1], [1, 1.25]) }],
        opacity: interpolate(pulse.value, [0, 1], [0.3, 0.1]),
    }));

    const handleNext = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        if (step < slides.length - 1) {
            setStep(step + 1);
        } else {
            setStep(slides.length);
        }
    };

    // Simulate Fake Optimization Loading on last step
    const slideCount = slides.length;

    useEffect(() => {
        if (step === slideCount) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            const timer = setTimeout(() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                completeOnboarding();
                router.replace('/(tabs)' as any);
            }, 1200);
            return () => clearTimeout(timer);
        }
    }, [completeOnboarding, router, slideCount, step]);

    return (
        <View style={styles.container}>
            <ImageBackground
                source={require('@/assets/images/onboarding-bg.png')}
                style={StyleSheet.absoluteFillObject}
                imageStyle={{ opacity: 0.5 }}
            >
                <LinearGradient
                    colors={['rgba(8, 4, 20, 0.2)', 'rgba(13, 6, 32, 0.7)', '#080414']}
                    locations={[0, 0.5, 1]}
                    style={StyleSheet.absoluteFillObject}
                />
            </ImageBackground>

            {/* Decorative particles */}
            {Array.from({ length: 6 }).map((_, i) => (
                <Animated.View
                    key={i}
                    entering={FadeIn.delay(500 + i * 200).duration(1000)}
                    style={[
                        styles.particle,
                        {
                            top: `${15 + i * 12}%`,
                            left: `${10 + (i % 3) * 30}%`,
                            width: 3 + (i % 3) * 2,
                            height: 3 + (i % 3) * 2,
                            backgroundColor: i % 2 === 0 ? '#00F0FF' : '#FF007F',
                            opacity: 0.3,
                        },
                    ]}
                />
            ))}

            <View style={[styles.content, { paddingTop: insets.top + 40 }]}>
                {step < slides.length && (
                    <Animated.View key={`slide-${step}`} entering={FadeInRight.duration(400)} exiting={FadeOut.duration(400)} style={styles.stepContainer}>
                        <View style={{ flex: 1, justifyContent: 'center' }}>
                            <View style={styles.heroSection}>
                                <Animated.View style={[styles.outerRing, outerRingStyle, { borderColor: slides[step].color }]} />
                                <Animated.View style={[styles.logoCircle, pulseStyle, { borderColor: slides[step].color }]}>
                                    <LinearGradient
                                        colors={[`${slides[step].color}33`, `${slides[step].color}05`]}
                                        style={StyleSheet.absoluteFillObject}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                    />
                                    <Ionicons name={slides[step].icon as any} size={48} color={slides[step].color} />
                                </Animated.View>
                            </View>

                            <Animated.View entering={FadeInDown.delay(200).duration(800)} style={styles.titleContainer}>
                                <Text style={styles.title}>
                                    {slides[step].title}
                                </Text>
                                <Text style={styles.subtitle}>
                                    {slides[step].description}
                                </Text>
                            </Animated.View>
                        </View>

                        <View style={styles.bottomSection}>
                            <View style={styles.pagination}>
                                {slides.map((_, i) => (
                                    <View key={i} style={[styles.dot, step === i && { backgroundColor: slides[step].color, width: 28, opacity: 1 }]} />
                                ))}
                            </View>

                            <Animated.View entering={FadeInUp.delay(300).springify()} style={styles.ctaContainer}>
                                <LinearGradient
                                    colors={['transparent', 'rgba(8, 4, 20, 0.9)', '#080414']}
                                    style={styles.ctaGradientOverlay}
                                />
                                <TouchableOpacity style={styles.ctaButton} onPress={handleNext} activeOpacity={0.85}>
                                    <LinearGradient
                                        colors={step === slides.length - 1 ? ['#00F0FF', '#007AA3'] : ['#9D4EDD', '#7B2FBE']}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 1 }}
                                        style={[StyleSheet.absoluteFillObject, { borderRadius: 28 }]}
                                    />
                                    <Text style={styles.ctaText}>{step === slides.length - 1 ? t('onboarding.start') : t('onboarding.next')}</Text>
                                    <Ionicons name={step === slides.length - 1 ? "rocket" : "arrow-forward"} size={20} color="#fff" />
                                </TouchableOpacity>

                                {step === slides.length - 1 && (
                                    <Animated.View entering={FadeInUp.delay(500)}>
                                        <TouchableOpacity
                                            style={{ marginTop: 20, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8 }}
                                            onPress={() => {
                                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                                setShowDemo(true);
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons name="sparkles" size={18} color="#FFD700" />
                                            <Text style={{ color: '#FFD700', fontSize: 16, fontWeight: '700', textDecorationLine: 'underline' }}>
                                                {t('onboarding.demo')}
                                            </Text>
                                        </TouchableOpacity>
                                    </Animated.View>
                                )}
                            </Animated.View>

                            <Animated.View entering={FadeIn.delay(500).duration(600)} style={styles.footer}>
                                <Text style={styles.footerText}>{t('onboarding.privacy')}</Text>
                                {hasLegalLink('privacy') && (
                                    <TouchableOpacity
                                        onPress={() => {
                                            void openLegalLink('privacy');
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={styles.footerLink}>{t('onboarding.privacyLink')}</Text>
                                    </TouchableOpacity>
                                )}
                            </Animated.View>
                        </View>
                    </Animated.View>
                )}

                {/* ---------------- LOADING OPTIMIZATION ---------------- */}
                {step === slides.length && (
                    <Animated.View entering={FadeIn.duration(600)} style={styles.loadingContainer}>
                        <View style={styles.heroSection}>
                            <Animated.View style={[styles.outerRing, outerRingStyle, { borderColor: '#00F0FF' }]} />
                            <Animated.View style={[styles.logoCircle, pulseStyle, { borderColor: '#00F0FF' }]}>
                                <LinearGradient
                                    colors={['rgba(0, 240, 255, 0.2)', 'rgba(157, 78, 221, 0.2)']}
                                    style={StyleSheet.absoluteFillObject}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                />
                                <RNImage source={require('@/assets/images/relateiq-logo.png')} style={{ width: 72, height: 72, borderRadius: 36 }} />
                            </Animated.View>
                        </View>

                        <Animated.View entering={FadeInUp.delay(300)} style={styles.loadingTextContainer}>
                            <ActivityIndicator size="large" color="#00F0FF" />
                            <Text style={styles.loadingTitle}>{t('onboarding.loading.title')}</Text>
                            <Text style={styles.loadingSubtitle}>{t('onboarding.loading.subtitle')}</Text>
                        </Animated.View>
                    </Animated.View>
                )}
            </View>

            <DemoReportModal visible={showDemo} onClose={() => setShowDemo(false)} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#080414',
    },
    particle: {
        position: 'absolute',
        borderRadius: 10,
    },
    content: {
        flex: 1,
        paddingHorizontal: 28,
        paddingBottom: 40,
    },
    stepContainer: {
        flex: 1,
        justifyContent: 'space-between',
    },
    heroSection: {
        alignItems: 'center',
        marginBottom: 40,
    },
    outerRing: {
        position: 'absolute',
        width: 150,
        height: 150,
        borderRadius: 75,
        borderWidth: 1,
    },
    logoCircle: {
        width: 110,
        height: 110,
        borderRadius: 55,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        overflow: 'hidden',
    },

    titleContainer: {
        alignItems: 'center',
        gap: 16,
    },
    title: {
        color: '#fff',
        fontSize: 34,
        fontWeight: '800',
        letterSpacing: 0.5,
        textAlign: 'center',
        lineHeight: 42,
    },
    subtitle: {
        color: '#B1A8D9',
        fontSize: 16,
        textAlign: 'center',
        lineHeight: 26,
        paddingHorizontal: 10,
    },

    bottomSection: {
        paddingTop: 20,
    },
    pagination: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
        marginBottom: 24,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: 'rgba(177, 168, 217, 0.3)',
        opacity: 0.8,
    },

    ctaContainer: {
        alignItems: 'center',
    },
    ctaGradientOverlay: {
        position: 'absolute',
        bottom: -40,
        left: -40,
        right: -40,
        height: 140,
        pointerEvents: 'none',
    },
    ctaButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        width: '100%',
        height: 56,
        borderRadius: 28,
        overflow: 'hidden',
        shadowColor: '#9D4EDD',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
    },
    ctaText: {
        color: '#fff',
        fontSize: 19,
        fontWeight: '700',
        letterSpacing: 0.5,
    },

    footer: {
        alignItems: 'center',
        marginTop: 20,
    },
    footerText: {
        color: '#B1A8D9',
        fontSize: 12,
        textAlign: 'center',
        lineHeight: 18,
        opacity: 0.5,
    },
    footerLink: {
        textDecorationLine: 'underline',
    },

    // Step 2: Loading Styles
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: -60,
    },
    loadingTextContainer: {
        alignItems: 'center',
        gap: 16,
        marginTop: 40,
    },
    loadingTitle: {
        color: '#00F0FF',
        fontSize: 22,
        fontWeight: '700',
    },
    loadingSubtitle: {
        color: '#B1A8D9',
        fontSize: 14,
        textAlign: 'center',
        paddingHorizontal: 20,
        lineHeight: 22,
        opacity: 0.8,
    },
});
