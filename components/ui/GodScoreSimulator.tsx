import { useI18n } from '@/services/i18n';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated, { Easing, FadeInDown, interpolateColor, Layout, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

interface GodScoreSimulatorProps {
    initialText?: string;
    onClose: () => void;
    onApply: (refinedText: string) => void;
}

export function GodScoreSimulator({ initialText = '', onClose, onApply }: GodScoreSimulatorProps) {
    const { t } = useI18n();
    const [text, setText] = useState(initialText);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [showResults, setShowResults] = useState(false);

    // Fake results for now, will connect to backend later
    const [score, setScore] = useState(0);
    const [insights, setInsights] = useState<{ type: 'warn' | 'success' | 'info'; text: string }[]>([]);
    const [refinedSuggestion, setRefinedSuggestion] = useState('');

    const animatedScore = useSharedValue(0);

    const handleAnalyze = () => {
        if (!text.trim()) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setIsAnalyzing(true);
        setShowResults(false);
        animatedScore.value = 0;

        // Fake AI Processing Delay
        setTimeout(() => {
            setIsAnalyzing(false);
            setShowResults(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

            // Calculate a fake score based on length for demo purposes
            const lengthScore = Math.min(Math.max(text.length * 2, 35), 92);
            setScore(lengthScore);
            animatedScore.value = withTiming(lengthScore, { duration: 1500, easing: Easing.out(Easing.cubic) });

            if (lengthScore < 60) {
                setInsights([
                    { type: 'warn', text: t('godScore.demo.warn1') },
                    { type: 'info', text: t('godScore.demo.info1') }
                ]);
                setRefinedSuggestion(text + t('godScore.demo.append'));
            } else {
                setInsights([
                    { type: 'success', text: t('godScore.demo.success1') },
                    { type: 'info', text: t('godScore.demo.info2') }
                ]);
                setRefinedSuggestion(text);
            }
        }, 1500);
    };

    const handleApply = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onApply(refinedSuggestion || text);
    };

    const scoreColorStyle = useAnimatedStyle(() => {
        const color = interpolateColor(
            animatedScore.value,
            [0, 50, 75, 100],
            ['#FF4500', '#FFD700', '#00F0FF', '#9D4EDD']
        );
        return { color };
    });

    const scoreRingStyle = useAnimatedStyle(() => {
        const borderColor = interpolateColor(
            animatedScore.value,
            [0, 50, 75, 100],
            ['rgba(255, 69, 0, 0.5)', 'rgba(255, 215, 0, 0.5)', 'rgba(0, 240, 255, 0.5)', 'rgba(157, 78, 221, 0.5)']
        );
        return { borderColor };
    });

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <View style={styles.header}>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                    <Ionicons name="close" size={24} color="#B1A8D9" />
                </TouchableOpacity>
                <View style={styles.headerTitleWrap}>
                    <Ionicons name="flash" size={18} color="#00F0FF" />
                    <Text style={styles.headerTitle}>{t('godScore.title')}</Text>
                </View>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                <Text style={styles.sectionLabel}>{t('godScore.draftLabel')}</Text>
                <View style={styles.inputWrapper}>
                    <TextInput
                        style={styles.input}
                        placeholder={t('godScore.placeholder')}
                        placeholderTextColor="rgba(177, 168, 217, 0.5)"
                        multiline
                        maxLength={500}
                        value={text}
                        onChangeText={(val) => {
                            setText(val);
                            if (showResults) setShowResults(false);
                        }}
                    />
                    <Text style={styles.charCount}>{text.length}/500</Text>
                </View>

                {!showResults && (
                    <TouchableOpacity
                        style={[styles.analyzeBtn, !text.trim() && { opacity: 0.5 }]}
                        onPress={handleAnalyze}
                        disabled={!text.trim() || isAnalyzing}
                    >
                        <LinearGradient
                            colors={['#9D4EDD', '#7B2FBE']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={StyleSheet.absoluteFillObject}
                        />
                        {isAnalyzing ? (
                            <Text style={styles.analyzeBtnText}>{t('godScore.btn.simulating')}</Text>
                        ) : (
                            <>
                                <Ionicons name="scan" size={20} color="#fff" />
                                <Text style={styles.analyzeBtnText}>{t('godScore.btn.calc')}</Text>
                            </>
                        )}
                    </TouchableOpacity>
                )}

                {showResults && (
                    <Animated.View
                        entering={FadeInDown.duration(600).springify()}
                        layout={Layout.springify()}
                        style={styles.resultsContainer}
                    >
                        <View style={styles.scoreRow}>
                            <Animated.View style={[styles.scoreCircle, scoreRingStyle]}>
                                <Animated.Text style={[styles.scoreNumber, scoreColorStyle]}>
                                    {score}
                                </Animated.Text>
                                <Text style={styles.scoreLabel}>{t('godScore.scoreLabel')}</Text>
                            </Animated.View>

                            <View style={styles.insightsList}>
                                {insights.map((insight, idx) => (
                                    <View key={idx} style={styles.insightItem}>
                                        <Ionicons
                                            name={insight.type === 'warn' ? 'warning' : insight.type === 'success' ? 'checkmark-circle' : 'information-circle'}
                                            size={18}
                                            color={insight.type === 'warn' ? '#FF4500' : insight.type === 'success' ? '#00F0FF' : '#FFD700'}
                                        />
                                        <Text style={styles.insightText}>{insight.text}</Text>
                                    </View>
                                ))}
                            </View>
                        </View>

                        {refinedSuggestion !== text && (
                            <View style={styles.suggestionBox}>
                                <View style={styles.suggestionHeader}>
                                    <Ionicons name="sparkles" size={16} color="#9D4EDD" />
                                    <Text style={styles.suggestionTitle}>{t('godScore.suggestion.title')}</Text>
                                </View>
                                <Text style={styles.suggestionText}>{refinedSuggestion}</Text>
                            </View>
                        )}

                        <TouchableOpacity style={styles.applyBtn} onPress={handleApply}>
                            <LinearGradient
                                colors={['#00F0FF', '#00A3FF']}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={StyleSheet.absoluteFillObject}
                            />
                            <Text style={styles.applyBtnText}>{t('godScore.btn.apply')}</Text>
                            <Ionicons name="arrow-forward" size={20} color="#080414" />
                        </TouchableOpacity>
                    </Animated.View>
                )}
            </ScrollView>
        </KeyboardAvoidingView>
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
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(157, 78, 221, 0.1)',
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
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    sectionLabel: {
        color: '#B1A8D9',
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 10,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    inputWrapper: {
        backgroundColor: 'rgba(26, 17, 74, 0.4)',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.3)',
        borderRadius: 16,
        padding: 16,
        minHeight: 140,
        marginBottom: 20,
    },
    input: {
        flex: 1,
        color: '#fff',
        fontSize: 16,
        lineHeight: 24,
        textAlignVertical: 'top',
    },
    charCount: {
        color: 'rgba(177, 168, 217, 0.4)',
        fontSize: 12,
        alignSelf: 'flex-end',
        marginTop: 8,
    },
    analyzeBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        height: 56,
        borderRadius: 28,
        overflow: 'hidden',
    },
    analyzeBtnText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    resultsContainer: {
        marginTop: 10,
        gap: 20,
    },
    scoreRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 20,
    },
    scoreCircle: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 4,
        backgroundColor: 'rgba(26, 17, 74, 0.5)',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#9D4EDD',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
    },
    scoreNumber: {
        fontSize: 36,
        fontWeight: '900',
    },
    scoreLabel: {
        color: '#B1A8D9',
        fontSize: 12,
        fontWeight: '600',
        marginTop: -4,
    },
    insightsList: {
        flex: 1,
        gap: 12,
    },
    insightItem: {
        flexDirection: 'row',
        gap: 10,
        backgroundColor: 'rgba(26, 17, 74, 0.3)',
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.1)',
    },
    insightText: {
        flex: 1,
        color: '#E0AAFF',
        fontSize: 13,
        lineHeight: 18,
    },
    suggestionBox: {
        backgroundColor: 'rgba(157, 78, 221, 0.05)',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.3)',
        borderRadius: 16,
        padding: 16,
    },
    suggestionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 8,
    },
    suggestionTitle: {
        color: '#9D4EDD',
        fontSize: 14,
        fontWeight: '700',
    },
    suggestionText: {
        color: '#fff',
        fontSize: 15,
        lineHeight: 22,
        fontStyle: 'italic',
    },
    applyBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        height: 56,
        borderRadius: 28,
        overflow: 'hidden',
        marginTop: 10,
    },
    applyBtnText: {
        color: '#080414',
        fontSize: 16,
        fontWeight: '800',
    },
});
