import { useI18n } from '@/services/i18n';
import { ConversationLine, buildConversationText, getSpeakerLabel, parseConversationText, summarizeConversation } from '@/utils/conversation';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { GlassCard } from './GlassCard';

interface ConversationEditorModalProps {
    visible: boolean;
    value: string;
    userName?: string;
    otherPartyName?: string;
    onApply: (value: string) => void;
    onClose: () => void;
}

export function ConversationEditorModal({
    visible,
    value,
    userName,
    otherPartyName,
    onApply,
    onClose,
}: ConversationEditorModalProps) {
    const { t } = useI18n();
    const [lines, setLines] = useState<ConversationLine[]>([]);

    const speakerOptions: { key: ConversationLine['speaker']; label: string; icon: keyof typeof Ionicons.glyphMap }[] = useMemo(() => [
        { key: 'you', label: t('convEditor.speaker.you'), icon: 'person' as const },
        { key: 'them', label: t('convEditor.speaker.them'), icon: 'people' as const },
        { key: 'unknown', label: t('convEditor.speaker.unknown'), icon: 'help-circle' as const },
    ], [t]);

    useEffect(() => {
        if (!visible) return;
        setLines(parseConversationText(value, userName, otherPartyName));
    }, [otherPartyName, userName, value, visible]);

    const summary = useMemo(() => summarizeConversation(lines), [lines]);

    const handleSpeakerChange = (id: string, speaker: ConversationLine['speaker']) => {
        Haptics.selectionAsync();
        setLines((current) =>
            current.map((line) =>
                line.id === id
                    ? {
                        ...line,
                        speaker,
                        label: getSpeakerLabel(speaker, userName, otherPartyName, line.rawLabel),
                    }
                    : line
            )
        );
    };

    const handleTextChange = (id: string, text: string) => {
        setLines((current) =>
            current.map((line) => (line.id === id ? { ...line, text } : line))
        );
    };

    const handleAddLine = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setLines((current) => [
            ...current,
            {
                id: `${Date.now()}-${current.length}`,
                speaker: 'unknown',
                text: '',
                label: 'Not',
            },
        ]);
    };

    const handleApply = () => {
        const nextValue = buildConversationText(lines, userName, otherPartyName);
        onApply(nextValue);
        onClose();
    };

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
            <SafeAreaView style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity style={styles.headerBtn} onPress={onClose}>
                        <Text style={styles.headerBtnText}>{t('convEditor.btn.close')}</Text>
                    </TouchableOpacity>
                    <View style={styles.headerTitleWrap}>
                        <Text style={styles.headerTitle}>{t('convEditor.title')}</Text>
                        <Text style={styles.headerSubtitle}>{t('convEditor.subtitle')}</Text>
                    </View>
                    <TouchableOpacity style={[styles.headerBtn, styles.applyBtn]} onPress={handleApply}>
                        <Text style={styles.applyBtnText}>{t('convEditor.btn.apply')}</Text>
                    </TouchableOpacity>
                </View>

                <KeyboardAvoidingView
                    style={styles.keyboardContainer}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
                >
                    <ScrollView
                        contentContainerStyle={styles.content}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                    >
                        <GlassCard style={styles.summaryCard}>
                            <Text style={styles.sectionLabel}>{t('convEditor.label.view')}</Text>
                            <View style={styles.summaryStats}>
                                <View style={styles.summaryStat}>
                                    <Text style={styles.summaryValue}>{summary.youCount}</Text>
                                    <Text style={styles.summaryText}>{t('convEditor.speaker.you')}</Text>
                                </View>
                                <View style={styles.summaryDivider} />
                                <View style={styles.summaryStat}>
                                    <Text style={styles.summaryValue}>{summary.themCount}</Text>
                                    <Text style={styles.summaryText}>{t('convEditor.speaker.them')}</Text>
                                </View>
                                <View style={styles.summaryDivider} />
                                <View style={styles.summaryStat}>
                                    <Text style={[styles.summaryValue, styles.summaryValueMuted]}>{summary.unknownCount}</Text>
                                    <Text style={styles.summaryText}>{t('convEditor.speaker.unknown')}</Text>
                                </View>
                            </View>
                            <Text style={styles.summaryHint}>
                                {t('convEditor.hint')}
                            </Text>
                        </GlassCard>

                        {lines.map((line, index) => (
                            <GlassCard key={line.id} style={styles.lineCard}>
                                <View style={styles.lineHeader}>
                                    <Text style={styles.lineIndex}>#{index + 1}</Text>
                                    <View style={styles.speakerRow}>
                                        {speakerOptions.map((option) => {
                                            const isActive = line.speaker === option.key;
                                            return (
                                                <TouchableOpacity
                                                    key={option.key}
                                                    style={[styles.speakerChip, isActive && styles.speakerChipActive]}
                                                    onPress={() => handleSpeakerChange(line.id, option.key)}
                                                >
                                                    <Ionicons
                                                        name={option.icon}
                                                        size={14}
                                                        color={isActive ? '#08111B' : '#B1A8D9'}
                                                    />
                                                    <Text style={[styles.speakerChipText, isActive && styles.speakerChipTextActive]}>
                                                        {option.label}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>

                                <TextInput
                                    style={styles.lineInput}
                                    multiline
                                    textAlignVertical="top"
                                    value={line.text}
                                    onChangeText={(text) => handleTextChange(line.id, text)}
                                    placeholder={t('convEditor.placeholder')}
                                    placeholderTextColor="rgba(177, 168, 217, 0.35)"
                                />
                            </GlassCard>
                        ))}

                        <TouchableOpacity style={styles.addLineBtn} onPress={handleAddLine}>
                            <Ionicons name="add-circle-outline" size={18} color="#0A1A22" />
                            <Text style={styles.addLineText}>{t('convEditor.btn.add')}</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#071018',
    },
    keyboardContainer: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(177, 168, 217, 0.1)',
    },
    headerBtn: {
        minWidth: 56,
    },
    headerBtnText: {
        color: '#B1A8D9',
        fontSize: 14,
        fontWeight: '600',
    },
    headerTitleWrap: {
        alignItems: 'center',
        gap: 2,
    },
    headerTitle: {
        color: '#F4F7FB',
        fontSize: 18,
        fontWeight: '700',
    },
    headerSubtitle: {
        color: '#8CA0BA',
        fontSize: 12,
    },
    applyBtn: {
        alignItems: 'flex-end',
    },
    applyBtnText: {
        color: '#7CE3D1',
        fontSize: 14,
        fontWeight: '700',
    },
    content: {
        padding: 20,
        gap: 14,
        paddingBottom: 40,
    },
    summaryCard: {
        backgroundColor: 'rgba(11, 24, 36, 0.96)',
        borderColor: 'rgba(124, 227, 209, 0.18)',
        padding: 18,
    },
    sectionLabel: {
        color: '#8CA0BA',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.1,
        marginBottom: 12,
    },
    summaryStats: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    summaryStat: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
    },
    summaryDivider: {
        width: 1,
        height: 32,
        backgroundColor: 'rgba(177, 168, 217, 0.12)',
    },
    summaryValue: {
        color: '#F4F7FB',
        fontSize: 22,
        fontWeight: '800',
    },
    summaryValueMuted: {
        color: '#F2C879',
    },
    summaryText: {
        color: '#8CA0BA',
        fontSize: 12,
        fontWeight: '600',
    },
    summaryHint: {
        marginTop: 12,
        color: '#B9C6D6',
        fontSize: 12,
        lineHeight: 18,
    },
    lineCard: {
        backgroundColor: 'rgba(11, 24, 36, 0.92)',
        borderColor: 'rgba(177, 168, 217, 0.12)',
        padding: 16,
        gap: 12,
    },
    lineHeader: {
        gap: 10,
    },
    lineIndex: {
        color: '#8CA0BA',
        fontSize: 12,
        fontWeight: '700',
    },
    speakerRow: {
        flexDirection: 'row',
        gap: 8,
    },
    speakerChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(17, 34, 48, 0.9)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.14)',
    },
    speakerChipActive: {
        backgroundColor: '#7CE3D1',
        borderColor: '#7CE3D1',
    },
    speakerChipText: {
        color: '#B1A8D9',
        fontSize: 12,
        fontWeight: '700',
    },
    speakerChipTextActive: {
        color: '#08111B',
    },
    lineInput: {
        minHeight: 92,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.12)',
        backgroundColor: 'rgba(7, 16, 24, 0.92)',
        color: '#F4F7FB',
        fontSize: 14,
        lineHeight: 20,
        paddingHorizontal: 14,
        paddingVertical: 14,
    },
    addLineBtn: {
        marginTop: 4,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 50,
        borderRadius: 18,
        backgroundColor: '#7CE3D1',
    },
    addLineText: {
        color: '#0A1A22',
        fontSize: 14,
        fontWeight: '800',
    },
});
