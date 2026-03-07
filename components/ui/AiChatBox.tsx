import { chatAboutReport, type ReportChatMessage } from '@/services/ai';
import { useI18n } from '@/services/i18n';
import { type AnalysisReport, useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    type ListRenderItem,
} from 'react-native';
import Animated, { FadeIn, FadeInUp, Layout } from 'react-native-reanimated';

import { GodScoreSimulator } from './GodScoreSimulator';

interface Message {
    id: string;
    text: string;
    sender: 'user' | 'ai';
}

interface AiChatBoxProps {
    report: AnalysisReport;
}

type ChatRow =
    | { id: string; type: 'message'; message: Message }
    | { id: string; type: 'typing' };

const toBackendMessages = (messages: Message[]): ReportChatMessage[] =>
    messages.map((message) => ({
        role: message.sender === 'ai' ? 'assistant' : 'user',
        content: message.text,
    }));

export function AiChatBox({ report }: AiChatBoxProps) {
    const { appLocale } = useRelateStore();
    const { t } = useI18n();
    const [messages, setMessages] = useState<Message[]>([
        {
            id: 'seed',
            text: t('assistant.seed'),
            sender: 'ai',
        },
    ]);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [showGodScore, setShowGodScore] = useState(false);
    const listRef = useRef<FlatList<ChatRow>>(null);

    const rows = useMemo<ChatRow[]>(
        () => [
            ...messages.map((message) => ({ id: message.id, type: 'message' as const, message })),
            ...(isTyping ? [{ id: 'typing-indicator', type: 'typing' as const }] : []),
        ],
        [isTyping, messages]
    );

    useEffect(() => {
        setMessages([
            {
                id: 'seed',
                text: t('assistant.seed'),
                sender: 'ai',
            },
        ]);
        setInputText('');
        setIsTyping(false);
    }, [report.id, t]);

    useEffect(() => {
        const timer = setTimeout(() => {
            listRef.current?.scrollToEnd({ animated: true });
        }, 90);

        return () => clearTimeout(timer);
    }, [rows]);

    const handleSend = async () => {
        const question = inputText.trim();
        if (!question || isTyping) return;

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const userMessage: Message = { id: Date.now().toString(), text: question, sender: 'user' };
        const nextMessages = [...messages, userMessage];

        setMessages(nextMessages);
        setInputText('');
        setIsTyping(true);

        try {
            const response = await chatAboutReport({
                report,
                messages: toBackendMessages(nextMessages),
                appLocale,
                targetLanguageMode: 'custom',
                customLanguage: report.outputLanguage ?? report.detectedLanguage,
            });

            const aiMessage: Message = {
                id: `${Date.now()}-ai`,
                text: response.reply,
                sender: 'ai',
            };
            setMessages((prev) => [...prev, aiMessage]);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {
            setMessages((prev) => [
                ...prev,
                {
                    id: `${Date.now()}-error`,
                    text: t('assistant.error'),
                    sender: 'ai',
                },
            ]);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } finally {
            setIsTyping(false);
        }
    };

    const renderItem: ListRenderItem<ChatRow> = ({ item }) => {
        if (item.type === 'typing') {
            return (
                <Animated.View entering={FadeIn.duration(220)} style={[styles.messageBubble, styles.aiBubble]}>
                    <View style={styles.typingIndicator}>
                        <ActivityIndicator size="small" color="#00F0FF" />
                        <Text style={styles.typingText}>{t('assistant.typing')}</Text>
                    </View>
                </Animated.View>
            );
        }

        const msg = item.message;
        return (
            <Animated.View
                entering={FadeInUp.duration(260)}
                layout={Layout.springify()}
                style={[
                    styles.messageBubble,
                    msg.sender === 'user' ? styles.userBubble : styles.aiBubble,
                ]}
            >
                {msg.sender === 'ai' && (
                    <View style={styles.aiIconContainer}>
                        <Ionicons name="sparkles" size={12} color="#00F0FF" />
                    </View>
                )}
                <Text style={[styles.messageText, msg.sender === 'user' ? styles.userText : styles.aiText]}>
                    {msg.text}
                </Text>
            </Animated.View>
        );
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['rgba(26, 17, 74, 0.42)', 'rgba(26, 17, 74, 0.68)']}
                style={StyleSheet.absoluteFillObject}
            />
            <KeyboardAvoidingView
                style={styles.contentShell}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
            >
                <View style={styles.header}>
                    <Ionicons name="chatbubbles" size={18} color="#00F0FF" />
                    <Text style={styles.headerTitle}>{t('assistant.title')}</Text>
                </View>

                <FlatList
                    ref={listRef}
                    data={rows}
                    renderItem={renderItem}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.chatContent}
                    style={styles.chatArea}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    nestedScrollEnabled
                    onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
                />

                <View style={styles.inputArea}>
                    <TextInput
                        style={styles.input}
                        placeholder={t('assistant.placeholder')}
                        placeholderTextColor="rgba(177, 168, 217, 0.42)"
                        value={inputText}
                        onChangeText={setInputText}
                        multiline
                        scrollEnabled
                        textAlignVertical="top"
                        maxLength={420}
                        onFocus={() => setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 140)}
                    />
                    <TouchableOpacity
                        style={styles.godScoreBtn}
                        onPress={() => setShowGodScore(true)}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="flash" size={18} color="#00F0FF" />
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.sendButton, (!inputText.trim() || isTyping) && styles.sendButtonDisabled]}
                        onPress={() => {
                            void handleSend();
                        }}
                        disabled={!inputText.trim() || isTyping}
                    >
                        <Ionicons name="send" size={16} color="#fff" />
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>

            <Modal visible={showGodScore} animationType="slide" presentationStyle="pageSheet">
                <GodScoreSimulator
                    initialText={inputText}
                    onClose={() => setShowGodScore(false)}
                    onApply={(refined) => {
                        setInputText(refined);
                        setShowGodScore(false);
                    }}
                />
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        width: '100%',
        minHeight: 420,
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(124, 58, 237, 0.24)',
    },
    contentShell: {
        flex: 1,
        minHeight: 420,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    headerTitle: {
        color: '#00F0FF',
        fontSize: 18,
        fontWeight: '700',
    },
    chatArea: {
        flex: 1,
    },
    chatContent: {
        paddingHorizontal: 16,
        paddingTop: 14,
        paddingBottom: 18,
        gap: 12,
    },
    messageBubble: {
        maxWidth: '86%',
        borderRadius: 22,
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    userBubble: {
        alignSelf: 'flex-end',
        backgroundColor: 'rgba(157, 78, 221, 0.42)',
        borderWidth: 1,
        borderColor: 'rgba(224, 170, 255, 0.18)',
    },
    aiBubble: {
        alignSelf: 'flex-start',
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.12)',
    },
    aiIconContainer: {
        width: 22,
        height: 22,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 240, 255, 0.08)',
        marginBottom: 8,
    },
    messageText: {
        fontSize: 16,
        lineHeight: 24,
        fontWeight: '600',
    },
    userText: {
        color: '#FFFFFF',
    },
    aiText: {
        color: '#F3F7FF',
    },
    typingIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    typingText: {
        color: '#00F0FF',
        fontSize: 14,
        fontWeight: '700',
    },
    inputArea: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 10,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 16,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.05)',
        backgroundColor: 'rgba(6, 3, 14, 0.86)',
    },
    input: {
        flex: 1,
        minHeight: 56,
        maxHeight: 132,
        borderRadius: 18,
        paddingHorizontal: 16,
        paddingVertical: 14,
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.12)',
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    godScoreBtn: {
        width: 48,
        height: 48,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0, 240, 255, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.12)',
    },
    sendButton: {
        width: 48,
        height: 48,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#7C3AED',
    },
    sendButtonDisabled: {
        opacity: 0.45,
    },
});
