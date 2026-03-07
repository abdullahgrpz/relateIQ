import { GlassCard } from '@/components/ui/GlassCard';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useI18n } from '@/services/i18n';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Modal, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, SlideInDown } from 'react-native-reanimated';

interface DemoReportModalProps {
    visible: boolean;
    onClose: () => void;
    isTeaserPaywall?: boolean;
    onUpgrade?: () => void;
}

export const DemoReportModal = ({ visible, onClose, isTeaserPaywall, onUpgrade }: DemoReportModalProps) => {
    const { t } = useI18n();
    if (!visible) return null;

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
            <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill}>
                <LinearGradient
                    colors={['rgba(13, 6, 32, 0.8)', 'rgba(8, 4, 20, 0.95)', '#080414']}
                    style={StyleSheet.absoluteFillObject}
                />

                <SafeAreaView style={styles.safeArea}>
                    <View style={styles.header}>
                        {!isTeaserPaywall && (
                            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                                <Ionicons name="close" size={28} color="#fff" />
                            </TouchableOpacity>
                        )}
                        {!isTeaserPaywall ? (
                            <View style={styles.demoBadge}>
                                <Ionicons name="star" size={14} color="#FFD700" />
                                <Text style={styles.demoBadgeText}>{t('demo.badge')}</Text>
                            </View>
                        ) : <View style={{ flex: 1 }} />}
                        {!isTeaserPaywall && <View style={{ width: 40 }} />}
                    </View>

                    <View style={{ flex: 1, overflow: 'hidden' }}>
                        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} scrollEnabled={!isTeaserPaywall}>
                            <Animated.View entering={FadeInDown.delay(100).duration(600)}>
                                <View style={styles.scoreContainer}>
                                    <ProgressRing
                                        percentage={85}
                                        radius={90}
                                        strokeWidth={16}
                                        color="#00F0FF"
                                    />
                                    <View style={styles.scoreCenter}>
                                        <Text style={styles.scoreValue}>85</Text>
                                        <Text style={styles.scoreLabel}>{t('demo.score')}</Text>
                                    </View>
                                </View>
                            </Animated.View>

                            <Animated.View entering={FadeInDown.delay(200).duration(600)}>
                                <GlassCard style={styles.card}>
                                    <View style={styles.cardHeader}>
                                        <Ionicons name="bulb" size={20} color="#FFD700" />
                                        <Text style={styles.cardTitle}>{t('demo.insight.title')}</Text>
                                    </View>
                                    <Text style={styles.cardText}>
                                        {t('demo.insight.text')}
                                    </Text>
                                </GlassCard>
                            </Animated.View>

                            <Animated.View entering={FadeInDown.delay(300).duration(600)}>
                                <Text style={styles.sectionTitle}>{t('demo.emotion.title')}</Text>
                                <View style={styles.emotionRow}>
                                    <View style={styles.emotionPill}>
                                        <Text style={styles.emotionEmoji}>😠</Text>
                                        <View>
                                            <Text style={styles.emotionLabel}>{t('demo.emotion.anger')}</Text>
                                            <Text style={styles.emotionValue}>%20</Text>
                                        </View>
                                    </View>
                                    <View style={[styles.emotionPill, { borderColor: 'rgba(157, 78, 221, 0.3)' }]}>
                                        <Text style={styles.emotionEmoji}>🥺</Text>
                                        <View>
                                            <Text style={[styles.emotionLabel, { color: '#9D4EDD' }]}>{t('demo.emotion.attention')}</Text>
                                            <Text style={[styles.emotionValue, { color: '#9D4EDD' }]}>%65</Text>
                                        </View>
                                    </View>
                                    <View style={[styles.emotionPill, { borderColor: 'rgba(0, 240, 255, 0.3)' }]}>
                                        <Text style={styles.emotionEmoji}>🤔</Text>
                                        <View>
                                            <Text style={[styles.emotionLabel, { color: '#00F0FF' }]}>{t('demo.emotion.doubt')}</Text>
                                            <Text style={[styles.emotionValue, { color: '#00F0FF' }]}>%15</Text>
                                        </View>
                                    </View>
                                </View>
                            </Animated.View>

                            <Animated.View entering={FadeInDown.delay(400).duration(600)}>
                                <GlassCard style={[styles.card, { borderColor: 'rgba(255, 0, 127, 0.3)' }]}>
                                    <View style={styles.cardHeader}>
                                        <Ionicons name="warning" size={20} color="#FF007F" />
                                        <Text style={[styles.cardTitle, { color: '#FF007F' }]}>{t('demo.manipulation.title')}</Text>
                                    </View>
                                    <Text style={styles.cardText}>
                                        {t('demo.manipulation.text1')}<Text style={{ color: '#FF007F', fontWeight: 'bold' }}>{t('demo.manipulation.highlight')}</Text>{t('demo.manipulation.text2')}
                                    </Text>
                                </GlassCard>
                            </Animated.View>

                            <Animated.View entering={FadeInUp.delay(500).springify()}>
                                <LinearGradient
                                    colors={['#9D4EDD', '#7B2FBE']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={styles.actionCard}
                                >
                                    <View style={styles.actionHeader}>
                                        <Ionicons name="flash" size={24} color="#fff" />
                                        <Text style={styles.actionTitle}>{t('demo.action.title')}</Text>
                                    </View>
                                    <View style={styles.actionBody}>
                                        <Text style={styles.actionMessage}>
                                            {t('demo.action.message')}
                                        </Text>
                                    </View>
                                    <TouchableOpacity style={styles.copyBtn}>
                                        <Ionicons name="copy-outline" size={16} color="#fff" />
                                        <Text style={styles.copyBtnText}>{t('demo.action.copy')}</Text>
                                    </TouchableOpacity>
                                </LinearGradient>
                            </Animated.View>

                            <View style={{ height: 100 }} />
                        </ScrollView>

                        {isTeaserPaywall && (
                            <Animated.View entering={FadeInUp.delay(800).springify()} style={[StyleSheet.absoluteFill, { zIndex: 10 }]}>
                                <BlurView intensity={30} tint="dark" style={styles.teaserOverlay}>
                                    <View style={styles.teaserCard}>
                                        <View style={styles.iconCircle}>
                                            <Ionicons name="lock-closed" size={36} color="#080414" />
                                        </View>
                                        <Text style={styles.teaserTitle}>{t('demo.teaser.title')}</Text>
                                        <Text style={styles.teaserSub}>
                                            {t('demo.teaser.sub')}
                                        </Text>
                                        <TouchableOpacity style={styles.upgradeBtn} onPress={onUpgrade} activeOpacity={0.85}>
                                            <LinearGradient
                                                colors={['#FFD700', '#FFA500']}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 1 }}
                                                style={[StyleSheet.absoluteFillObject, { borderRadius: 28 }]}
                                            />
                                            <Ionicons name="diamond" size={18} color="#080414" />
                                            <Text style={styles.upgradeText}>{t('demo.teaser.upgrade')}</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={{ marginTop: 16 }} onPress={onClose}>
                                            <Text style={{ color: '#B1A8D9', fontSize: 13, textDecorationLine: 'underline' }}>{t('demo.teaser.later')}</Text>
                                        </TouchableOpacity>
                                    </View>
                                </BlurView>
                            </Animated.View>
                        )}
                    </View>

                    {!isTeaserPaywall && (
                        <Animated.View entering={SlideInDown.delay(600)} style={styles.footer}>
                            <LinearGradient
                                colors={['transparent', 'rgba(8, 4, 20, 0.95)', '#080414']}
                                style={StyleSheet.absoluteFillObject}
                            />
                            <TouchableOpacity style={styles.ctaButton} onPress={onClose} activeOpacity={0.8}>
                                <LinearGradient
                                    colors={['#00F0FF', '#007AA3']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={StyleSheet.absoluteFillObject}
                                />
                                <Text style={styles.ctaText}>{t('demo.cta')}</Text>
                                <Ionicons name="rocket" size={20} color="#fff" />
                            </TouchableOpacity>
                        </Animated.View>
                    )}
                </SafeAreaView>
            </BlurView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 10,
    },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    demoBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 215, 0, 0.15)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.3)',
        gap: 6,
    },
    demoBadgeText: {
        color: '#FFD700',
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 1,
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingTop: 20,
        gap: 20,
    },
    scoreContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    scoreCenter: {
        position: 'absolute',
        alignItems: 'center',
        justifyContent: 'center',
    },
    scoreValue: {
        fontSize: 54,
        fontWeight: '900',
        color: '#00F0FF',
        includeFontPadding: false,
    },
    scoreLabel: {
        fontSize: 14,
        color: '#B1A8D9',
        fontWeight: '600',
        letterSpacing: 1,
        marginTop: -4,
    },
    card: {
        padding: 20,
        gap: 12,
        backgroundColor: 'rgba(20, 15, 40, 0.6)',
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    cardTitle: {
        color: '#FFD700',
        fontSize: 16,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
    cardText: {
        color: '#E0D8FF',
        fontSize: 15,
        lineHeight: 24,
        opacity: 0.9,
    },
    sectionTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 4,
        marginTop: 10,
    },
    emotionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 10,
    },
    emotionPill: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(20, 15, 40, 0.6)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        padding: 12,
        borderRadius: 16,
        gap: 8,
    },
    emotionEmoji: {
        fontSize: 22,
    },
    emotionLabel: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '600',
        marginBottom: 2,
    },
    emotionValue: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '800',
    },
    actionCard: {
        borderRadius: 24,
        padding: 24,
        gap: 16,
        marginTop: 10,
        shadowColor: '#9D4EDD',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
        elevation: 10,
    },
    actionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    actionTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    actionBody: {
        backgroundColor: 'rgba(0,0,0,0.2)',
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    actionMessage: {
        color: '#E0D8FF',
        fontSize: 16,
        lineHeight: 24,
        fontStyle: 'italic',
    },
    copyBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        gap: 6,
    },
    copyBtnText: {
        color: '#fff',
        fontSize: 13,
        fontWeight: '600',
    },
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: 24,
        paddingBottom: 40,
    },
    ctaButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 60,
        borderRadius: 30,
        overflow: 'hidden',
        gap: 10,
        shadowColor: '#00F0FF',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
    },
    ctaText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    teaserOverlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 24,
    },
    teaserCard: {
        backgroundColor: 'rgba(20, 15, 40, 0.9)',
        padding: 32,
        borderRadius: 32,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.3)',
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 24,
        elevation: 10,
    },
    iconCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: '#FFD700',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 10,
    },
    teaserTitle: {
        color: '#fff',
        fontSize: 22,
        fontWeight: '800',
        marginBottom: 12,
        textAlign: 'center',
    },
    teaserSub: {
        color: '#E0D8FF',
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 28,
        opacity: 0.9,
    },
    upgradeBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        width: '100%',
        height: 56,
        borderRadius: 28,
    },
    upgradeText: {
        color: '#080414',
        fontSize: 17,
        fontWeight: '800',
    },
});
