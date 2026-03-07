import { useI18n } from '@/services/i18n';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

interface QuotaModalProps {
    visible: boolean;
    onClose: () => void;
    onUpgrade: () => void;
    usedCount: number;
    maxCount: number;
}

export const QuotaModal = ({ visible, onClose, onUpgrade, usedCount, maxCount }: QuotaModalProps) => {
    const { t } = useI18n();
    const handleUpgrade = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onUpgrade();
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={styles.overlay}>
                <Animated.View entering={FadeInUp.duration(400).springify()} style={styles.card}>
                    <LinearGradient
                        colors={['#1A114A', '#12082E']}
                        style={StyleSheet.absoluteFillObject}
                    />

                    {/* Close */}
                    <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                        <Ionicons name="close" size={24} color="#B1A8D9" />
                    </TouchableOpacity>

                    {/* Icon */}
                    <View style={styles.iconCircle}>
                        <Ionicons name="lock-closed" size={32} color="#FF007F" />
                    </View>

                    {/* Title */}
                    <Text style={styles.title}>{t('quota.title')}</Text>
                    <Text style={styles.subtitle}>
                        {t('quota.subtitle1', { usedCount, maxCount })}{'\n'}
                        {t('quota.subtitle2')}
                    </Text>

                    {/* What you get */}
                    <View style={styles.benefitsContainer}>
                        {[t('quota.benefit1'), t('quota.benefit2'), t('quota.benefit3')].map((benefit, i) => (
                            <View key={i} style={styles.benefitRow}>
                                <Ionicons name="checkmark-circle" size={16} color="#25D366" />
                                <Text style={styles.benefitText}>{benefit}</Text>
                            </View>
                        ))}
                    </View>

                    {/* CTA */}
                    <TouchableOpacity style={styles.upgradeBtn} onPress={handleUpgrade} activeOpacity={0.85}>
                        <LinearGradient
                            colors={['#FFD700', '#FFA500']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={[StyleSheet.absoluteFillObject, { borderRadius: 24 }]}
                        />
                        <Ionicons name="diamond" size={18} color="#080414" />
                        <Text style={styles.upgradeText}>{t('quota.upgrade')}</Text>
                    </TouchableOpacity>

                    {/* Timer */}
                    <Text style={styles.timerText}>
                        {t('quota.timer')}
                    </Text>
                </Animated.View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 28,
    },
    card: {
        width: '100%',
        borderRadius: 28,
        padding: 28,
        alignItems: 'center',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.2)',
    },
    closeBtn: {
        position: 'absolute',
        top: 16,
        right: 16,
    },

    iconCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: 'rgba(255, 0, 127, 0.12)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: 'rgba(255, 0, 127, 0.25)',
        marginBottom: 16,
    },

    title: {
        color: '#fff',
        fontSize: 22,
        fontWeight: '700',
        marginBottom: 8,
    },
    subtitle: {
        color: '#B1A8D9',
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 20,
    },

    benefitsContainer: {
        width: '100%',
        gap: 10,
        marginBottom: 20,
    },
    benefitRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    benefitText: {
        color: '#E0AAFF',
        fontSize: 14,
    },

    upgradeBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        width: '100%',
        height: 48,
        borderRadius: 24,
        overflow: 'hidden',
        marginBottom: 12,
    },
    upgradeText: {
        color: '#080414',
        fontSize: 16,
        fontWeight: '700',
    },

    timerText: {
        color: '#B1A8D9',
        fontSize: 12,
        opacity: 0.6,
    },
});
