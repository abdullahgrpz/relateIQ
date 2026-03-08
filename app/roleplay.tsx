import { simulatePersonaChat, type ReportChatMessage } from '@/services/ai';
import { useI18n } from '@/services/i18n';
import { hasPremiumAccess } from '@/services/monetization';
import { openPaywallForFeature } from '@/services/premiumFlow';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    type ListRenderItem,
} from 'react-native';
import Animated, { FadeIn, FadeInUp, Layout } from 'react-native-reanimated';

type ChatMessage = {
    id: string;
    sender: 'user' | 'ai';
    text: string;
};

type ChatRow =
    | { id: string; type: 'message'; message: ChatMessage }
    | { id: string; type: 'typing' };

const toBackendMessages = (messages: ChatMessage[]): ReportChatMessage[] =>
    messages.map((message) => ({
        role: message.sender === 'ai' ? 'assistant' : 'user',
        content: message.text,
    }));

export default function RoleplayScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{
        reportId?: string | string[];
        avatar?: string | string[];
        topic?: string | string[];
        personaNotes?: string | string[];
        relationshipContext?: string | string[];
    }>();
    const { t } = useI18n();
    const listRef = useRef<FlatList<ChatRow>>(null);
    const inputTextRef = useRef('');
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);

    const {
        analysisHistory,
        currentReport,
        userName,
        otherPartyName,
        selectedProfileId,
        profiles,
        quota,
        premiumEntitlementStatus,
        isTestPremiumOverrideEnabled,
        appLocale,
    } = useRelateStore();

    const isPremiumActive = hasPremiumAccess({
        quotaIsPremium: quota.isPremium,
        entitlementStatus: premiumEntitlementStatus,
        testPremiumOverride: isTestPremiumOverrideEnabled,
    });

    const routeReportId = Array.isArray(params.reportId) ? params.reportId[0] : params.reportId;
    const avatar = Array.isArray(params.avatar) ? params.avatar[0] : params.avatar;
    const topic = Array.isArray(params.topic) ? params.topic[0] : params.topic;
    const personaNotes = Array.isArray(params.personaNotes) ? params.personaNotes[0] : params.personaNotes;
    const relationshipContext = Array.isArray(params.relationshipContext) ? params.relationshipContext[0] : params.relationshipContext;

    const selectedRelationshipProfile = useMemo(() => {
        if (!selectedProfileId) return null;
        return profiles.find((profile) => profile.id === selectedProfileId) ?? null;
    }, [profiles, selectedProfileId]);

    const referenceReport = useMemo(() => {
        if (routeReportId) {
            return analysisHistory.find((item) => item.id === routeReportId) ?? currentReport ?? null;
        }
        return currentReport ?? analysisHistory.find((item) => item.mode === 'relationship') ?? null;
    }, [analysisHistory, currentReport, routeReportId]);

    const selfName = useMemo(() => {
        return (
            referenceReport?.analysisContext?.userName?.trim() ||
            userName.trim() ||
            t('uploadWs.participants.you')
        );
    }, [referenceReport?.analysisContext?.userName, t, userName]);

    const counterpartyName = useMemo(() => {
        return (
            referenceReport?.analysisContext?.otherPartyName?.trim() ||
            otherPartyName.trim() ||
            selectedRelationshipProfile?.name?.trim() ||
            avatar?.trim() ||
            t('uploadWs.participants.them')
        );
    }, [
        avatar,
        otherPartyName,
        referenceReport?.analysisContext?.otherPartyName,
        selectedRelationshipProfile?.name,
        t,
    ]);

    const screenTitle = useMemo(
        () => referenceReport?.analysisContext?.otherPartyName?.trim() || counterpartyName,
        [counterpartyName, referenceReport?.analysisContext?.otherPartyName]
    );

    const screenSubtitle = useMemo(
        () =>
            topic?.trim() ||
            referenceReport?.disputeReason?.trim() ||
            t('roleplay.topicFallback'),
        [referenceReport?.disputeReason, t, topic]
    );

    useEffect(() => {
        const timer = setTimeout(() => {
            listRef.current?.scrollToEnd({ animated: true });
        }, 90);
        return () => clearTimeout(timer);
    }, [messages, isTyping]);

    const rows = useMemo<ChatRow[]>(
        () => [
            ...messages.map((message) => ({ id: message.id, type: 'message' as const, message })),
            ...(isTyping ? [{ id: 'typing-indicator', type: 'typing' as const }] : []),
        ],
        [isTyping, messages]
    );
    const userMessageCount = useMemo(
        () => messages.filter((message) => message.sender === 'user').length,
        [messages]
    );

    const handleSend = async () => {
        const fullMessage = inputTextRef.current.trim();
        if (!fullMessage || isTyping) return;

        if (!isPremiumActive && userMessageCount >= 1) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            openPaywallForFeature({
                feature: 'roleplay',
                sourceRoute: '/roleplay',
                reportId: routeReportId,
            });
            return;
        }

        const userMessage: ChatMessage = {
            id: `user-${Date.now()}`,
            sender: 'user',
            text: fullMessage,
        };
        const nextMessages = [...messages, userMessage];

        setMessages(nextMessages);
        inputTextRef.current = '';
        setInputText('');
        setIsTyping(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

        try {
            const response = await simulatePersonaChat({
                messages: toBackendMessages(nextMessages),
                appLocale,
                outputLanguage:
                    referenceReport?.outputLanguage ??
                    referenceReport?.detectedLanguage ??
                    appLocale,
                personaContext: {
                    summary: referenceReport?.summary,
                    disputeReason: referenceReport?.disputeReason,
                    theirsPerspective: referenceReport?.dualPerspective?.theirs,
                    yoursPerspective: referenceReport?.dualPerspective?.yours,
                    avatar,
                    topic: topic?.trim() || referenceReport?.disputeReason,
                    mode: referenceReport?.mode ?? 'relationship',
                    outputLanguage:
                        referenceReport?.outputLanguage ??
                        referenceReport?.detectedLanguage ??
                        appLocale,
                    personaNotes: personaNotes?.trim(),
                    relationshipContext:
                        relationshipContext?.trim() ||
                        referenceReport?.summary,
                    userName: referenceReport?.analysisContext?.userName || userName.trim() || undefined,
                    otherPartyName:
                        referenceReport?.analysisContext?.otherPartyName ||
                        otherPartyName.trim() ||
                        selectedRelationshipProfile?.name ||
                        undefined,
                    selfName,
                    counterpartyName,
                    selectedPrimaryOther: counterpartyName,
                    recentSummary: referenceReport?.summary,
                },
            });

            setMessages((prev) => [
                ...prev,
                {
                    id: `ai-${Date.now()}`,
                    sender: 'ai',
                    text: response.reply,
                },
            ]);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {
            setMessages((prev) => [
                ...prev,
                {
                    id: `ai-error-${Date.now()}`,
                    sender: 'ai',
                    text: t('roleplay.error'),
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
                    <View style={styles.typingRow}>
                        <ActivityIndicator size="small" color="#00F0FF" />
                        <Text style={styles.typingText}>{t('roleplay.status.typing')}</Text>
                    </View>
                </Animated.View>
            );
        }

        return (
            <Animated.View
                entering={FadeInUp.duration(260)}
                layout={Layout.springify()}
                style={[
                    styles.messageBubble,
                    item.message.sender === 'user' ? styles.userBubble : styles.aiBubble,
                ]}
            >
                <Text style={[styles.messageText, item.message.sender === 'user' ? styles.userText : styles.aiText]}>
                    {item.message.text}
                </Text>
            </Animated.View>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <LinearGradient
                colors={['#080414', '#110623', '#090312']}
                style={StyleSheet.absoluteFillObject}
            />

            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="chevron-back" size={24} color="#fff" />
                </TouchableOpacity>
                <View style={styles.headerTextWrap}>
                    <Text style={styles.headerTitle}>{screenTitle}</Text>
                    <Text style={styles.headerSubtitle}>{screenSubtitle}</Text>
                </View>
                <View style={styles.headerAvatar}>
                    <Ionicons name="person" size={18} color="#FFFFFF" />
                </View>
            </View>

            <Text style={styles.systemText}>
                {t('roleplay.system', {
                    you: selfName,
                    counterparty: counterpartyName,
                })}
            </Text>

            <KeyboardAvoidingView
                style={styles.chatShell}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
            >
                <FlatList
                    ref={listRef}
                    data={rows}
                    renderItem={renderItem}
                    keyExtractor={(item) => item.id}
                    style={styles.chatList}
                    contentContainerStyle={styles.chatContent}
                    keyboardShouldPersistTaps="handled"
                    nestedScrollEnabled
                    onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
                    showsVerticalScrollIndicator={false}
                />

                <View style={styles.inputRow}>
                    <TextInput
                        style={styles.input}
                        placeholder={t('roleplay.inputPlaceholder')}
                        placeholderTextColor="rgba(177, 168, 217, 0.42)"
                        value={inputText}
                        onChangeText={(value) => {
                            inputTextRef.current = value;
                            setInputText(value);
                        }}
                        multiline
                        textAlignVertical="top"
                        scrollEnabled
                        maxLength={420}
                    />
                    <TouchableOpacity
                        style={[styles.sendButton, (!inputText.trim() || isTyping) && styles.sendButtonDisabled]}
                        onPress={() => {
                            void handleSend();
                        }}
                        disabled={!inputText.trim() || isTyping}
                    >
                        <Ionicons name="send" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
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
        gap: 12,
        paddingHorizontal: 18,
        paddingTop: 8,
        paddingBottom: 14,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    headerTextWrap: {
        flex: 1,
    },
    headerTitle: {
        color: '#FFFFFF',
        fontSize: 22,
        fontWeight: '800',
    },
    headerSubtitle: {
        marginTop: 4,
        color: '#00F0FF',
        fontSize: 15,
        fontWeight: '700',
    },
    headerAvatar: {
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#C956F7',
    },
    systemText: {
        paddingHorizontal: 22,
        paddingBottom: 16,
        color: '#D7C9F8',
        fontSize: 15,
        lineHeight: 24,
        textAlign: 'center',
    },
    chatShell: {
        flex: 1,
    },
    chatList: {
        flex: 1,
    },
    chatContent: {
        paddingHorizontal: 18,
        paddingTop: 8,
        paddingBottom: 18,
        gap: 14,
    },
    messageBubble: {
        maxWidth: '82%',
        paddingHorizontal: 18,
        paddingVertical: 16,
        borderRadius: 24,
    },
    aiBubble: {
        alignSelf: 'flex-start',
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
    },
    userBubble: {
        alignSelf: 'flex-end',
        backgroundColor: 'rgba(157, 78, 221, 0.45)',
        borderWidth: 1,
        borderColor: 'rgba(224, 170, 255, 0.18)',
    },
    messageText: {
        fontSize: 16,
        lineHeight: 24,
        fontWeight: '600',
    },
    aiText: {
        color: '#F5F7FF',
    },
    userText: {
        color: '#FFFFFF',
    },
    typingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    typingText: {
        color: '#00F0FF',
        fontSize: 14,
        fontWeight: '700',
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 12,
        paddingHorizontal: 18,
        paddingTop: 12,
        paddingBottom: 18,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.06)',
        backgroundColor: 'rgba(7, 3, 16, 0.92)',
    },
    input: {
        flex: 1,
        minHeight: 58,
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
    sendButton: {
        width: 50,
        height: 50,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#7C3AED',
    },
    sendButtonDisabled: {
        opacity: 0.45,
    },
});
