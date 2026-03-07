import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import Animated, {
    Easing,
    FadeIn,
    FadeOut,
    interpolate,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming
} from 'react-native-reanimated';

import { useI18n } from '@/services/i18n';

interface ScanningOverlayProps {
    isActive: boolean;
    text?: string;
    variant?: 'ocr' | 'share_import';
}

const { width } = Dimensions.get('window');

export function ScanningOverlay({ isActive, text, variant = 'ocr' }: ScanningOverlayProps) {
    const { t } = useI18n();
    const pulse = useSharedValue(0);
    const progressGlow = useSharedValue(0);
    const [tipIndex, setTipIndex] = useState(0);
    const featureTips = useMemo(() => {
        const prefix = variant === 'share_import' ? 'uploadWs.shareImport.processing' : 'scanning.ocr';
        return [
            {
                icon: 'scan-outline',
                title: t(`${prefix}.tip1.title`),
                body: t(`${prefix}.tip1.body`),
            },
            {
                icon: 'language-outline',
                title: t(`${prefix}.tip2.title`),
                body: t(`${prefix}.tip2.body`),
            },
            {
                icon: 'document-text-outline',
                title: t(`${prefix}.tip3.title`),
                body: t(`${prefix}.tip3.body`),
            },
        ];
    }, [t, variant]);

    useEffect(() => {
        if (!isActive) {
            pulse.value = 0;
            progressGlow.value = 0;
            setTipIndex(0);
            return;
        }

        pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }), -1, true);
        progressGlow.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.ease) }), -1, true);

        const interval = setInterval(() => {
            setTipIndex((prev) => (prev + 1) % featureTips.length);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }, 2200);

        return () => {
            clearInterval(interval);
        };
    }, [featureTips.length, isActive, progressGlow, pulse]);

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: interpolate(pulse.value, [0, 1], [0.96, 1.05]) }],
        opacity: interpolate(pulse.value, [0, 1], [0.72, 1]),
    }));

    const glowStyle = useAnimatedStyle(() => ({
        opacity: interpolate(progressGlow.value, [0, 1], [0.18, 0.42]),
    }));

    if (!isActive) return null;

    const activeTip = featureTips[tipIndex];
    const heroTitle =
        variant === 'share_import' ? t('uploadWs.shareImport.processingTitle') : t('scanning.ocr.title');
    const heroSubtitle =
        text ||
        (variant === 'share_import'
            ? t('uploadWs.shareImport.processingDesc')
            : t('scanning.ocr.subtitle'));

    return (
        <Animated.View entering={FadeIn.duration(350)} exiting={FadeOut.duration(250)} style={styles.container}>
            <LinearGradient
                colors={['rgba(8, 4, 20, 0.92)', 'rgba(13, 6, 32, 0.98)', '#05020A']}
                style={StyleSheet.absoluteFillObject}
            />

            <Animated.View style={[styles.glowOrb, glowStyle]} />

            <View style={styles.content}>
                <Animated.View style={[styles.heroCard, pulseStyle]}>
                    <LinearGradient
                        colors={['rgba(124, 58, 237, 0.22)', 'rgba(236, 72, 153, 0.14)', 'rgba(0, 240, 255, 0.12)']}
                        style={StyleSheet.absoluteFillObject}
                    />
                    <View style={styles.heroIconWrap}>
                        <Ionicons name="scan-circle-outline" size={52} color="#00F0FF" />
                    </View>
                    <Text style={styles.heroTitle}>{heroTitle}</Text>
                    <Text style={styles.heroSubtitle}>{heroSubtitle}</Text>
                </Animated.View>

                <Animated.View key={tipIndex} entering={FadeIn.duration(260)} style={styles.tipCard}>
                    <View style={styles.tipIconWrap}>
                        <Ionicons name={activeTip.icon as any} size={22} color="#FFD700" />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.tipTitle}>{activeTip.title}</Text>
                        <Text style={styles.tipBody}>{activeTip.body}</Text>
                    </View>
                </Animated.View>

                <View style={styles.dotsRow}>
                    {featureTips.map((_, index) => (
                        <View
                            key={`dot-${index}`}
                            style={[
                                styles.dot,
                                index === tipIndex && styles.dotActive,
                            ]}
                        />
                    ))}
                </View>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 9999,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
    },
    glowOrb: {
        position: 'absolute',
        width: width * 0.9,
        height: width * 0.9,
        borderRadius: width * 0.45,
        backgroundColor: 'rgba(157, 78, 221, 0.24)',
        shadowColor: '#9D4EDD',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 40,
    },
    content: {
        width: '100%',
        maxWidth: 380,
        alignItems: 'center',
    },
    heroCard: {
        width: '100%',
        borderRadius: 28,
        paddingHorizontal: 24,
        paddingVertical: 28,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.22)',
        backgroundColor: 'rgba(11, 5, 22, 0.88)',
        overflow: 'hidden',
    },
    heroIconWrap: {
        width: 92,
        height: 92,
        borderRadius: 46,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 240, 255, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.2)',
        marginBottom: 18,
    },
    heroTitle: {
        color: '#FFFFFF',
        fontSize: 26,
        fontWeight: '800',
        textAlign: 'center',
    },
    heroSubtitle: {
        marginTop: 10,
        color: '#D9CDF3',
        fontSize: 14,
        lineHeight: 22,
        textAlign: 'center',
    },
    tipCard: {
        width: '100%',
        marginTop: 18,
        borderRadius: 22,
        paddingHorizontal: 18,
        paddingVertical: 16,
        flexDirection: 'row',
        gap: 14,
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.18)',
        backgroundColor: 'rgba(255, 255, 255, 0.04)',
    },
    tipIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 215, 0, 0.12)',
    },
    tipTitle: {
        color: '#FFF4D4',
        fontSize: 15,
        fontWeight: '800',
    },
    tipBody: {
        marginTop: 4,
        color: '#CDB7ED',
        fontSize: 13,
        lineHeight: 20,
    },
    dotsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 14,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: 'rgba(177, 168, 217, 0.26)',
    },
    dotActive: {
        width: 22,
        backgroundColor: '#00F0FF',
    },
});
