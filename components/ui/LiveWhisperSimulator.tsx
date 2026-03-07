import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
    Easing,
    FadeIn,
    FadeInDown,
    FadeOut,
    interpolate,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withTiming
} from 'react-native-reanimated';

interface LiveWhisperSimulatorProps {
    onClose: () => void;
}

export function LiveWhisperSimulator({ onClose }: LiveWhisperSimulatorProps) {
    const [isListening, setIsListening] = useState(false);
    const [isAiSpeaking, setIsAiSpeaking] = useState(false);
    const [transcript, setTranscript] = useState('...');

    // Animation values for the audio visualizer
    const pulse1 = useSharedValue(0.5);
    const pulse2 = useSharedValue(0.5);
    const pulse3 = useSharedValue(0.5);

    useEffect(() => {
        const startAnimation = (sv: SharedValue<number>, delay: number) => {
            setTimeout(() => {
                sv.value = withRepeat(
                    withSequence(
                        withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) }),
                        withTiming(0.3, { duration: 600, easing: Easing.inOut(Easing.ease) })
                    ),
                    -1,
                    true
                );
            }, delay);
        };

        if (isListening || isAiSpeaking) {
            startAnimation(pulse1, 0);
            startAnimation(pulse2, 200);
            startAnimation(pulse3, 400);
        } else {
            pulse1.value = withTiming(0.1);
            pulse2.value = withTiming(0.1);
            pulse3.value = withTiming(0.1);
        }
    }, [isAiSpeaking, isListening, pulse1, pulse2, pulse3]);

    const animatedStyle1 = useAnimatedStyle(() => ({
        transform: [{ scaleY: interpolate(pulse1.value, [0, 1], [0.5, 2]) }],
        backgroundColor: isAiSpeaking ? '#00F0FF' : isListening ? '#FF007F' : '#B1A8D9',
    }));
    const animatedStyle2 = useAnimatedStyle(() => ({
        transform: [{ scaleY: interpolate(pulse2.value, [0, 1], [0.5, 2.5]) }],
        backgroundColor: isAiSpeaking ? '#00F0FF' : isListening ? '#FF007F' : '#B1A8D9',
    }));
    const animatedStyle3 = useAnimatedStyle(() => ({
        transform: [{ scaleY: interpolate(pulse3.value, [0, 1], [0.5, 1.8]) }],
        backgroundColor: isAiSpeaking ? '#00F0FF' : isListening ? '#FF007F' : '#B1A8D9',
    }));

    const toggleListening = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

        if (isAiSpeaking) {
            setIsAiSpeaking(false);
            setTranscript('...');
            return;
        }

        if (isListening) {
            setIsListening(false);
            setTranscript('Analiz ediliyor...');

            // Mock AI Response
            setTimeout(() => {
                setIsAiSpeaking(true);
                setTranscript('"Seninle bu konuyu konuşmak gerçekten zor. Anlayışlı olmanı beklerdim..."');
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }, 1500);
        } else {
            setIsListening(true);
            setTranscript('Seni dinliyorum, lütfen konuş...');
        }
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#1A114A', '#0D0620', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />

            <View style={styles.header}>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                    <Ionicons name="chevron-down" size={24} color="#B1A8D9" />
                </TouchableOpacity>
                <View style={styles.headerTitleWrap}>
                    <Ionicons name="mic" size={18} color="#FF007F" />
                    <Text style={styles.headerTitle}>Live Whisper</Text>
                </View>
                <View style={{ width: 40 }} />
            </View>

            <View style={styles.content}>
                <Animated.View entering={FadeInDown.duration(800)} style={styles.personaCard}>
                    <Text style={styles.personaTitle}>Partner Simülasyonu</Text>
                    <Text style={styles.personaDesc}>Sensörü aktive ettiğinde, yapay zeka seninle analiz edilen partnerin tonunda sesli rol yapacak.</Text>
                </Animated.View>

                <View style={styles.visualizerContainer}>
                    <View style={styles.barsWrapper}>
                        {Array.from({ length: 9 }).map((_, i) => (
                            <Animated.View
                                key={i}
                                style={[styles.audioBar, i % 3 === 0 ? animatedStyle1 : i % 3 === 1 ? animatedStyle2 : animatedStyle3]}
                            />
                        ))}
                    </View>
                </View>

                <Animated.Text
                    key={transcript}
                    entering={FadeIn.duration(400)}
                    exiting={FadeOut.duration(400)}
                    style={[styles.transcript, isAiSpeaking && { color: '#00F0FF', fontStyle: 'italic' }]}
                >
                    {transcript}
                </Animated.Text>
            </View>

            <Animated.View entering={FadeInDown.delay(300).springify()} style={styles.controls}>
                <TouchableOpacity
                    style={[styles.micButton, isListening && styles.micButtonListening, isAiSpeaking && styles.micButtonAi]}
                    onPress={toggleListening}
                    activeOpacity={0.8}
                >
                    {isListening && <View style={styles.rippleEffect} />}
                    <Ionicons
                        name={isAiSpeaking ? "stop" : isListening ? "pause" : "mic"}
                        size={32}
                        color="#fff"
                    />
                </TouchableOpacity>
                <Text style={styles.micHint}>
                    {isAiSpeaking ? 'Sustur' : isListening ? 'Bitir / Dinlet' : 'Konuşmaya Başla'}
                </Text>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#080414',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 16,
    },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(26, 17, 74, 0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    headerTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
    },
    content: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 30,
        gap: 40,
        marginTop: -40,
    },
    personaCard: {
        backgroundColor: 'rgba(255, 0, 127, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(255, 0, 127, 0.3)',
        padding: 20,
        borderRadius: 20,
        alignItems: 'center',
        gap: 8,
    },
    personaTitle: {
        color: '#FF007F',
        fontSize: 18,
        fontWeight: '800',
    },
    personaDesc: {
        color: '#B1A8D9',
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 20,
    },
    visualizerContainer: {
        height: 100,
        justifyContent: 'center',
        alignItems: 'center',
    },
    barsWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    audioBar: {
        width: 8,
        height: 40,
        borderRadius: 4,
    },
    transcript: {
        color: '#fff',
        fontSize: 22,
        fontWeight: '500',
        textAlign: 'center',
        lineHeight: 32,
        minHeight: 100,
    },
    controls: {
        alignItems: 'center',
        paddingBottom: 60,
        gap: 16,
    },
    micButton: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(157, 78, 221, 0.6)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#9D4EDD',
    },
    micButtonListening: {
        backgroundColor: '#FF007F',
        borderColor: '#FF007F',
        shadowColor: '#FF007F',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 20,
    },
    micButtonAi: {
        backgroundColor: '#00F0FF',
        borderColor: '#00F0FF',
        shadowColor: '#00F0FF',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 20,
    },
    rippleEffect: {
        position: 'absolute',
        width: 120,
        height: 120,
        borderRadius: 60,
        borderWidth: 2,
        borderColor: '#FF007F',
        opacity: 0.3,
    },
    micHint: {
        color: '#B1A8D9',
        fontSize: 14,
        fontWeight: '600',
    },
});
