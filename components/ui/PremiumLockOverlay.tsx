import { useI18n } from '@/services/i18n';
import { getFeaturePolicy, type MonetizationFeature } from '@/services/monetization';
import { openPaywallForFeature } from '@/services/premiumFlow';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';

interface PremiumLockOverlayProps {
    featureName?: string;
    feature?: MonetizationFeature;
    sourceRoute?: string;
    reportId?: string;
    style?: ViewStyle;
}

export const PremiumLockOverlay: React.FC<PremiumLockOverlayProps> = ({
    featureName,
    feature = 'full_analysis',
    sourceRoute,
    reportId,
    style,
}) => {
    const { t } = useI18n();
    const resolvedTitle = featureName || t(getFeaturePolicy(feature).titleKey as any);

    return (
        <View style={[styles.container, style]}>
            <BlurView intensity={72} tint="dark" style={StyleSheet.absoluteFill} />
            <View style={styles.scrim} />
            <View style={styles.content}>
                <View style={styles.iconContainer}>
                    <Ionicons name="lock-closed" size={24} color="#9D4EDD" />
                </View>
                <Text style={styles.title}>{resolvedTitle}</Text>
                <TouchableOpacity
                    style={styles.button}
                    onPress={() => openPaywallForFeature({ feature, sourceRoute, reportId })}
                >
                    <Text style={styles.buttonText}>{t('premium.unlock_now')}</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        ...StyleSheet.absoluteFillObject,
        overflow: 'hidden',
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10,
    },
    scrim: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(8, 4, 20, 0.94)',
    },
    content: {
        width: '78%',
        minWidth: 210,
        maxWidth: 280,
        paddingHorizontal: 18,
        paddingVertical: 20,
        alignItems: 'center',
        backgroundColor: 'rgba(9, 5, 24, 0.99)',
        borderRadius: 22,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.55)',
        shadowColor: '#000',
        shadowOpacity: 0.48,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 12 },
        elevation: 12,
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(157, 78, 221, 0.15)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    title: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 12,
        textAlign: 'center',
    },
    button: {
        backgroundColor: '#9D4EDD',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 10,
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: 'bold',
    },
});
