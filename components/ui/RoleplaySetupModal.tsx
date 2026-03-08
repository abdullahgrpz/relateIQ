import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { useI18n } from '@/services/i18n';
import { getClientFeatureAccessState, hasPremiumAccess } from '@/services/monetization';
import { openPaywallForFeature } from '@/services/premiumFlow';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';

interface RoleplaySetupModalProps {
    visible: boolean;
    onClose: () => void;
}

const AVATARS = [
    { id: 'sevgili', labelKey: 'roleplay.avatar.ex', icon: 'heart-half' },
    { id: 'flort', labelKey: 'roleplay.avatar.flirt', icon: 'flame' },
    { id: 'partner', labelKey: 'roleplay.avatar.friend', icon: 'chatbubble-ellipses' },
    { id: 'arkadas', labelKey: 'roleplay.avatar.friend', icon: 'people' },
];

export function RoleplaySetupModal({ visible, onClose }: RoleplaySetupModalProps) {
    const router = useRouter();
    const { t } = useI18n();
    const { premiumEntitlementStatus, isTestPremiumOverrideEnabled, quota, checkQuota } = useRelateStore();
    const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null);
    const [topic, setTopic] = useState('');
    const [personaNotes, setPersonaNotes] = useState('');
    const [relationshipContext, setRelationshipContext] = useState('');

    const handleStart = () => {
        if (!selectedAvatar || !topic.trim()) return;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        onClose();

        const accessState = getClientFeatureAccessState('roleplay', {
            isPremium: hasPremiumAccess({
                quotaIsPremium: quota.isPremium,
                entitlementStatus: premiumEntitlementStatus,
                testPremiumOverride: isTestPremiumOverrideEnabled,
            }),
            hasTrialQuota: checkQuota(),
        });

        if (accessState !== 'allowed') {
            setTimeout(() => {
                openPaywallForFeature({ feature: 'roleplay', sourceRoute: '/' });
            }, 180);
            return;
        }

        // Let the modal close animation finish before routing
        setTimeout(() => {
            const avatarLabel = AVATARS.find(a => a.id === selectedAvatar)?.labelKey
                ? t(AVATARS.find(a => a.id === selectedAvatar)!.labelKey)
                : t('roleplay.avatar.friend');
            router.push(
                `/roleplay?avatar=${encodeURIComponent(avatarLabel)}&topic=${encodeURIComponent(topic.trim())}&personaNotes=${encodeURIComponent(personaNotes.trim())}&relationshipContext=${encodeURIComponent(relationshipContext.trim())}` as any
            );
        }, 300);
    };

    return (
        <Modal
            visible={visible}
            animationType="fade"
            transparent
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />

                <KeyboardAvoidingView
                    style={styles.keyboardContainer}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
                >
                    <ScrollView
                        contentContainerStyle={styles.modalScrollContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                    >
                        <Animated.View entering={SlideInDown.duration(400).springify()} style={styles.modalContainer}>
                            <GlassCard style={styles.card}>
                                <View style={styles.header}>
                                    <View style={styles.iconWrap}>
                                        <Ionicons name="chatbubbles" size={24} color="#00F0FF" />
                                    </View>
                                    <Text style={styles.title}>{t('roleplay.setup.title')}</Text>
                                    <Text style={styles.subtitle}>{t('roleplay.setup.subtitle')}</Text>
                                </View>

                                <Text style={styles.sectionLabel}>{t('roleplay.setup.who')}</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.avatarScroll}>
                                    {AVATARS.map((avatar) => {
                                        const isSelected = selectedAvatar === avatar.id;
                                        return (
                                            <TouchableOpacity
                                                key={avatar.id}
                                                style={[styles.avatarBtn, isSelected && styles.avatarBtnActive]}
                                                onPress={() => {
                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    setSelectedAvatar(avatar.id);
                                                }}
                                                activeOpacity={0.8}
                                            >
                                                <LinearGradient
                                                    colors={isSelected ? ['#7C3AED', '#EC4899'] : ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.02)']}
                                                    style={StyleSheet.absoluteFillObject}
                                                />
                                                <Ionicons name={avatar.icon as any} size={24} color={isSelected ? '#fff' : '#B1A8D9'} />
                                                <Text style={[styles.avatarLabel, isSelected && styles.avatarLabelActive]}>
                                                    {t(avatar.labelKey)}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </ScrollView>

                                <Text style={[styles.sectionLabel, { marginTop: 24 }]}>{t('roleplay.setup.topic')}</Text>
                                <View style={styles.inputContainer}>
                                    <TextInput
                                        style={styles.input}
                                        placeholder={t('roleplay.setup.topicPlaceholder')}
                                        placeholderTextColor="rgba(177, 168, 217, 0.4)"
                                        value={topic}
                                        onChangeText={setTopic}
                                        multiline
                                        textAlignVertical="top"
                                        maxLength={100}
                                    />
                                </View>

                                <Text style={[styles.sectionLabel, { marginTop: -8 }]}>{t('roleplay.setup.style')}</Text>
                                <View style={styles.inputContainer}>
                                    <TextInput
                                        style={styles.input}
                                        placeholder={t('roleplay.setup.stylePlaceholder')}
                                        placeholderTextColor="rgba(177, 168, 217, 0.4)"
                                        value={personaNotes}
                                        onChangeText={setPersonaNotes}
                                        multiline
                                        textAlignVertical="top"
                                        maxLength={180}
                                    />
                                </View>

                                <Text style={[styles.sectionLabel, { marginTop: -8 }]}>{t('roleplay.setup.context')}</Text>
                                <View style={styles.inputContainer}>
                                    <TextInput
                                        style={styles.input}
                                        placeholder={t('roleplay.setup.contextPlaceholder')}
                                        placeholderTextColor="rgba(177, 168, 217, 0.4)"
                                        value={relationshipContext}
                                        onChangeText={setRelationshipContext}
                                        multiline
                                        textAlignVertical="top"
                                        maxLength={180}
                                    />
                                </View>

                                <View style={styles.actionRow}>
                                    <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                                        <Text style={styles.cancelText}>{t('roleplay.setup.cancel')}</Text>
                                    </TouchableOpacity>
                                    <View style={{ flex: 1 }}>
                                        <NeonButton
                                            title={t('roleplay.setup.start')}
                                            icon="play"
                                            disabled={!selectedAvatar || !topic.trim()}
                                            onPress={handleStart}
                                            fullWidth
                                        />
                                    </View>
                                </View>
                            </GlassCard>
                        </Animated.View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(5, 2, 10, 0.8)',
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
    },
    keyboardContainer: {
        flex: 1,
    },
    modalScrollContent: {
        flexGrow: 1,
        justifyContent: 'flex-end',
    },
    modalContainer: {
        width: '100%',
        paddingHorizontal: 16,
        paddingBottom: 32,
    },
    card: {
        padding: 24,
        paddingBottom: 32,
    },
    header: {
        alignItems: 'center',
        marginBottom: 32,
    },
    iconWrap: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: 'rgba(0, 240, 255, 0.1)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.3)',
    },
    title: {
        fontSize: 22,
        fontWeight: '700',
        color: '#fff',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 14,
        color: '#B1A8D9',
        textAlign: 'center',
        lineHeight: 20,
        paddingHorizontal: 20,
    },
    sectionLabel: {
        color: 'rgba(177, 168, 217, 0.7)',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 1.2,
        marginBottom: 12,
        paddingHorizontal: 4,
    },
    avatarScroll: {
        paddingHorizontal: 4,
        paddingBottom: 8,
        gap: 12,
    },
    avatarBtn: {
        width: 100,
        height: 110,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.1)',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        padding: 12,
    },
    avatarBtnActive: {
        borderColor: '#EC4899',
    },
    avatarLabel: {
        color: '#B1A8D9',
        fontSize: 13,
        fontWeight: '600',
        textAlign: 'center',
        marginTop: 12,
    },
    avatarLabelActive: {
        color: '#fff',
    },
    inputContainer: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.15)',
        padding: 16,
        marginBottom: 32,
    },
    input: {
        color: '#fff',
        fontSize: 15,
        minHeight: 60,
        textAlignVertical: 'top',
    },
    actionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    cancelBtn: {
        paddingVertical: 14,
        paddingHorizontal: 20,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    cancelText: {
        color: '#B1A8D9',
        fontSize: 15,
        fontWeight: '600',
    },
});
