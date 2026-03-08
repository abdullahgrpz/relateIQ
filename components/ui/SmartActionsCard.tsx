import { ExtractedAction } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useI18n } from '@/services/i18n';
import { GlassCard } from './GlassCard';

interface SmartActionsCardProps {
    actions: ExtractedAction[];
    onAddAction: (action: ExtractedAction) => void;
    onDismissAction: (actionId: string) => void;
}

export function SmartActionsCard({ actions, onAddAction, onDismissAction }: SmartActionsCardProps) {
    const { t } = useI18n();

    if (!actions || actions.length === 0) return null;

    const getIconInfo = (type: ExtractedAction['type']) => {
        switch (type) {
            case 'meeting': return { name: 'calendar', color: '#00F0FF' };
            case 'deadline': return { name: 'alarm', color: '#FF007F' };
            case 'promise': return { name: 'shield-checkmark', color: '#FFD700' };
            case 'todo':
            default: return { name: 'checkbox', color: '#25D366' };
        }
    };

    const getTypeLabel = (type: ExtractedAction['type']) => {
        switch (type) {
            case 'meeting': return t('smartActions.type.meeting');
            case 'deadline': return t('smartActions.type.deadline');
            case 'promise': return t('smartActions.type.promise');
            case 'todo':
            default: return t('smartActions.type.todo');
        }
    };

    return (
        <Animated.View entering={FadeInDown.duration(600).springify()}>
            <GlassCard style={styles.card}>
                <View style={styles.header}>
                    <View style={styles.headerTitleWrap}>
                        <Ionicons name="flash" size={18} color="#00F0FF" />
                        <Text style={styles.headerTitle}>{t('smartActions.title')}</Text>
                    </View>
                    <View style={styles.badge}>
                        <Text style={styles.badgeText}>{actions.length}</Text>
                    </View>
                </View>
                <Text style={styles.subtitle}>{t('smartActions.subtitle')}</Text>

                <View style={styles.actionsList}>
                    {actions.map((action, index) => {
                        const iconInfo = getIconInfo(action.type);

                        return (
                            <Animated.View key={action.id} entering={FadeInDown.delay(index * 100).duration(400)}>
                                <View style={styles.actionItem}>
                                    <View style={[styles.iconWrapper, { borderColor: `${iconInfo.color}30`, backgroundColor: `${iconInfo.color}15` }]}>
                                        <Ionicons name={iconInfo.name as any} size={20} color={iconInfo.color} />
                                    </View>

                                    <View style={styles.actionContent}>
                                        <Text style={styles.actionTitle}>{action.title}</Text>
                                        <View style={styles.metaRow}>
                                            <Text style={[styles.actionType, { color: iconInfo.color }]}>{getTypeLabel(action.type)}</Text>
                                            {action.date && (
                                                <>
                                                    <Text style={styles.metaDot}>•</Text>
                                                    <Text style={styles.actionDate}>{action.date}</Text>
                                                </>
                                            )}
                                        </View>
                                        {action.description && (
                                            <Text style={styles.actionDesc} numberOfLines={2}>{action.description}</Text>
                                        )}
                                    </View>
                                </View>

                                <View style={styles.btnRow}>
                                    <TouchableOpacity
                                        style={styles.dismissBtn}
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            onDismissAction(action.id);
                                        }}
                                    >
                                        <Text style={styles.dismissText}>{t('smartActions.dismiss')}</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={styles.addBtn}
                                        onPress={() => {
                                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                            onAddAction(action);
                                        }}
                                    >
                                        <Ionicons name="add" size={16} color="#080414" />
                                        <Text style={styles.addText}>{t('smartActions.add')}</Text>
                                    </TouchableOpacity>
                                </View>

                                {index < actions.length - 1 && <View style={styles.divider} />}
                            </Animated.View>
                        );
                    })}
                </View>
            </GlassCard>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    card: {
        marginBottom: 20,
        padding: 20,
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.25)',
        backgroundColor: 'rgba(26, 17, 74, 0.35)',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    headerTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    headerTitle: {
        color: '#00F0FF',
        fontSize: 16,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    badge: {
        backgroundColor: 'rgba(0, 240, 255, 0.15)',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.3)',
    },
    badgeText: {
        color: '#00F0FF',
        fontSize: 12,
        fontWeight: '800',
    },
    subtitle: {
        color: '#E0AAFF',
        fontSize: 12,
        marginBottom: 16,
        opacity: 0.8,
    },
    actionsList: {
        gap: 16,
    },
    actionItem: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 12,
    },
    iconWrapper: {
        width: 40,
        height: 40,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    actionContent: {
        flex: 1,
        justifyContent: 'center',
    },
    actionTitle: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 2,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 4,
    },
    actionType: {
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    metaDot: {
        color: '#B1A8D9',
        fontSize: 11,
        opacity: 0.5,
    },
    actionDate: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '600',
    },
    actionDesc: {
        color: 'rgba(177, 168, 217, 0.7)',
        fontSize: 12,
        lineHeight: 18,
    },
    btnRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 12,
    },
    dismissBtn: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: 'rgba(26, 17, 74, 0.5)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.2)',
    },
    dismissText: {
        color: '#B1A8D9',
        fontSize: 13,
        fontWeight: '600',
    },
    addBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: '#00F0FF',
    },
    addText: {
        color: '#080414',
        fontSize: 13,
        fontWeight: '800',
    },
    divider: {
        height: 1,
        backgroundColor: 'rgba(157, 78, 221, 0.15)',
        marginTop: 16,
    }
});
