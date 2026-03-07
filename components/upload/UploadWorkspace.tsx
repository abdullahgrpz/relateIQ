import { ConversationEditorModal } from '@/components/ui/ConversationEditorModal';
import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { QuotaModal } from '@/components/ui/QuotaModal';
import { ScanningOverlay } from '@/components/ui/ScanningOverlay';
import WhatsAppGuideModal from '@/components/upload/WhatsAppGuideModal';
import { useI18n } from '@/services/i18n';
import { hasPremiumAccess } from '@/services/monetization';
import { openPaywallForFeature } from '@/services/premiumFlow';
import { useRelateStore } from '@/store/useRelateStore';
import {
    getWorkingConversationWindow,
    inferConversationParticipants,
    parseConversationText,
    summarizeConversation,
    swapConversationSides,
} from '@/utils/conversation';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

type UploadWorkspaceMode = 'relationship' | 'business';
type PlatformType = 'whatsapp' | 'telegram' | 'sms' | 'email';

interface UploadWorkspaceProps {
    mode: UploadWorkspaceMode;
}

const platforms: { key: PlatformType; label: string; icon: string; color: string }[] = [
    { key: 'whatsapp', label: 'WhatsApp', icon: 'logo-whatsapp', color: '#25D366' },
    { key: 'telegram', label: 'Telegram', icon: 'paper-plane', color: '#0088cc' },
    { key: 'sms', label: 'SMS', icon: 'chatbubble', color: '#FF9900' },
    { key: 'email', label: 'E-posta', icon: 'mail', color: '#FF007F' },
];

const analysisTypeKeys = [
    { key: 'tarafsiz', labelKey: 'uploadWs.analysis.neutral', icon: 'scale-outline', descKey: 'uploadWs.analysis.neutral.desc' },
    { key: 'detailed', labelKey: 'uploadWs.analysis.detailed', icon: 'search-outline', descKey: 'uploadWs.analysis.detailed.desc' },
    { key: 'psychology', labelKey: 'uploadWs.analysis.psychology', icon: 'bulb-outline', descKey: 'uploadWs.analysis.psychology.desc' },
] as const;

const FREE_MAX_SCREENSHOTS = 1;
const PREMIUM_MAX_SCREENSHOTS = 5;
const MAX_TEXT_LENGTH = 30000;
const MAX_VISIBLE_PARTICIPANT_NAMES = 4;

const GENERIC_OTHER_PARTY_LABELS = new Set(['karşı taraf', 'karsi taraf', 'other', 'other party', 'partner']);

const detectOtherPartyNameFromOcrText = (ocrText: string): string | null => {
    const lines = ocrText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

    const candidates = lines
        .map((line) => {
            const match = line.match(/^([^:]{1,40})\s*:/);
            return match?.[1]?.trim() ?? '';
        })
        .filter((label) => {
            if (!label) return false;
            const normalized = label.toLocaleLowerCase('tr-TR');
            return normalized !== 'ben' && normalized !== 'me' && normalized !== 'user' && !GENERIC_OTHER_PARTY_LABELS.has(normalized);
        });

    const counts = new Map<string, number>();
    candidates.forEach((candidate) => {
        counts.set(candidate, (counts.get(candidate) ?? 0) + 1);
    });

    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
};

export const UploadWorkspace = ({ mode }: UploadWorkspaceProps) => {
    const { t } = useI18n();
    const router = useRouter();
    const [isAudioLoading, setIsAudioLoading] = useState(false);
    const [isOcrLoading, setIsOcrLoading] = useState(false);
    const [ocrProgressText, setOcrProgressText] = useState('');
    const [clipboardText, setClipboardText] = useState('');
    const [isEditorVisible, setIsEditorVisible] = useState(false);
    const [isWhatsAppModalVisible, setIsWhatsAppModalVisible] = useState(false);

    const {
        platform,
        setPlatform,
        analysisMode,
        setAnalysisMode,
        analysisDepth,
        setAnalysisDepth,
        conversationText,
        setConversationText,
        isPrivateMode,
        setIsPrivateMode,
        userName,
        setUserName,
        otherPartyName,
        setOtherPartyName,
        customerCompany,
        setCustomerCompany,
        businessGoal,
        setBusinessGoal,
        businessContext,
        setBusinessContext,
        clearWorkspaceDraft,
        resetAnalysis,
        checkQuota,
        resetQuotaIfNewDay,
        showQuotaModal,
        setShowQuotaModal,
        quota,
        selectedProfileId,
        profiles,
        premiumEntitlementStatus,
        isTestPremiumOverrideEnabled,
        sharedImportNotice,
        clearSharedImportNotice,
    } = useRelateStore();
    const autoAppliedParticipantsRef = useRef<string>('');
    const isPremiumActive = hasPremiumAccess({
        quotaIsPremium: quota.isPremium,
        entitlementStatus: premiumEntitlementStatus,
        testPremiumOverride: isTestPremiumOverrideEnabled,
    });
    const sourceRoute = mode === 'business' ? '/upload-business' : '/upload-relationship';

    const headerTitle = mode === 'relationship' ? t('uploadWs.title.relationship') : t('uploadWs.title.business');
    const introText = mode === 'relationship'
        ? t('uploadWs.intro.relationship')
        : t('uploadWs.intro.business');

    const workingConversation = useMemo(
        () => getWorkingConversationWindow(conversationText, userName, otherPartyName),
        [conversationText, otherPartyName, userName]
    );

    const parsedWorkingConversation = useMemo(() => {
        if (!workingConversation.text.trim()) return [];
        return parseConversationText(workingConversation.text, userName, otherPartyName);
    }, [otherPartyName, userName, workingConversation.text]);

    const conversationSummary = useMemo(() => {
        if (!parsedWorkingConversation.length) return null;
        return summarizeConversation(parsedWorkingConversation);
    }, [parsedWorkingConversation]);

    const selectedRelationshipProfile = useMemo(() => {
        if (mode !== 'relationship' || !selectedProfileId) return null;
        return profiles.find((p) => p.id === selectedProfileId && p.type === 'relationship') ?? null;
    }, [mode, profiles, selectedProfileId]);

    const participantInference = useMemo(() => {
        if (mode !== 'relationship' || platform !== 'whatsapp' || !workingConversation.text.trim()) return null;
        return inferConversationParticipants(workingConversation.text, {
            fileName: sharedImportNotice?.fileName,
            userNameHint: userName,
            otherPartyNameHint: otherPartyName || selectedRelationshipProfile?.name,
        });
    }, [mode, otherPartyName, platform, selectedRelationshipProfile?.name, sharedImportNotice?.fileName, userName, workingConversation.text]);

    const hasDraftContent = useMemo(() => (
        Boolean(conversationText.trim()) ||
        Boolean(sharedImportNotice) ||
        Boolean(userName.trim()) ||
        Boolean(otherPartyName.trim()) ||
        Boolean(customerCompany.trim()) ||
        Boolean(businessGoal.trim()) ||
        Boolean(businessContext.trim())
    ), [
        businessContext,
        businessGoal,
        conversationText,
        customerCompany,
        otherPartyName,
        sharedImportNotice,
        userName,
    ]);

    const selectedBusinessProfile = useMemo(() => {
        if (mode !== 'business' || !selectedProfileId) return null;
        return profiles.find((p) => p.id === selectedProfileId && p.type === 'business') ?? null;
    }, [mode, selectedProfileId, profiles]);
    const isShareImportProcessing =
        mode === 'relationship' && sharedImportNotice?.status === 'processing';

    useEffect(() => {
        if (analysisMode !== mode) {
            setAnalysisMode(mode);
        }
    }, [analysisMode, mode, setAnalysisMode]);

    useEffect(() => {
        if (!selectedBusinessProfile) return;
        if (!otherPartyName.trim()) setOtherPartyName(selectedBusinessProfile.name);
        if (!customerCompany.trim() && selectedBusinessProfile.businessType) {
            setCustomerCompany(selectedBusinessProfile.businessType);
        }
        if (!businessGoal.trim() && selectedBusinessProfile.nextAction) {
            setBusinessGoal(selectedBusinessProfile.nextAction);
        }
    }, [
        selectedBusinessProfile,
        otherPartyName,
        customerCompany,
        businessGoal,
        setOtherPartyName,
        setCustomerCompany,
        setBusinessGoal,
    ]);

    useEffect(() => {
        let cancelled = false;

        const detectClipboardText = async () => {
            try {
                const hasString = await Clipboard.hasStringAsync();
                if (!hasString) return;

                const text = (await Clipboard.getStringAsync()).trim();
                if (text.length < 20) return;
                if (cancelled) return;

                let textToInsert = text;
                if (textToInsert.length > MAX_TEXT_LENGTH) {
                    textToInsert = textToInsert.slice(0, MAX_TEXT_LENGTH);
                }

        setClipboardText(textToInsert);
            } catch {
                // clipboard not available
            }
        };

        detectClipboardText();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (sharedImportNotice?.source !== 'whatsapp_share') return;
        setIsWhatsAppModalVisible(false);
    }, [sharedImportNotice?.importedAt, sharedImportNotice?.source, sharedImportNotice?.status]);

    useEffect(() => {
        if (!participantInference || participantInference.confidence !== 'high') return;

        const signature = [
            participantInference.selfName,
            participantInference.primaryOtherName,
            participantInference.participants.map((participant) => participant.name).join('|'),
        ].join('::');

        if (autoAppliedParticipantsRef.current === signature) return;

        let didApply = false;
        if (participantInference.selfName && !userName.trim()) {
            setUserName(participantInference.selfName);
            didApply = true;
        }

        if (
            participantInference.primaryOtherName &&
            (
                participantInference.otherNames.length === 1 ||
                (
                    selectedRelationshipProfile?.name &&
                    selectedRelationshipProfile.name.trim().toLocaleLowerCase('tr-TR') ===
                        participantInference.primaryOtherName.trim().toLocaleLowerCase('tr-TR')
                )
            ) &&
            !otherPartyName.trim()
        ) {
            setOtherPartyName(participantInference.primaryOtherName);
            didApply = true;
        }

        if (didApply) {
            autoAppliedParticipantsRef.current = signature;
        }
    }, [otherPartyName, participantInference, selectedRelationshipProfile?.name, setOtherPartyName, setUserName, userName]);

    const handleSelectSelfParticipant = useCallback((name: string) => {
        setUserName(name);
        const others = participantInference?.participants
            .map((participant) => participant.name)
            .filter((participantName) => participantName !== name) ?? [];
        if (others.length === 1) {
            setOtherPartyName(others[0]);
        }
        Haptics.selectionAsync();
    }, [participantInference?.participants, setOtherPartyName, setUserName]);

    const handleSwapParticipants = useCallback(() => {
        if (!userName.trim() || !otherPartyName.trim()) return;
        const nextUser = otherPartyName.trim();
        const nextOther = userName.trim();
        setUserName(nextUser);
        setOtherPartyName(nextOther);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, [otherPartyName, setOtherPartyName, setUserName, userName]);

    const handleSelectPrimaryOther = useCallback((name: string) => {
        setOtherPartyName(name);
        Haptics.selectionAsync();
    }, [setOtherPartyName]);

    const pasteFromClipboard = async () => {
        const text = (await Clipboard.getStringAsync()).trim();
        if (!text) {
            Alert.alert('Panoda Metin Yok', 'Önce bir metin kopyalayın.');
            return;
        }

        let resultText = '';
        const current = conversationText.trim();
        const merged = current ? `${current}\n\n${text}` : text;

        if (merged.length > MAX_TEXT_LENGTH) {
            resultText = merged.slice(0, MAX_TEXT_LENGTH);
            Alert.alert(
                'Metin Çok Uzun ⚠️',
                `Maksimum sınır aşıldı. Performans ve stabilite için metninizin sadece ilk ${MAX_TEXT_LENGTH} karakteri alınmıştır.`
            );
        } else {
            resultText = merged;
        }

        setConversationText(resultText);
        setClipboardText(resultText);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const handleAnalyze = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        resetQuotaIfNewDay();
        if (!isPremiumActive && !checkQuota()) {
            openPaywallForFeature({
                feature: 'full_analysis',
                sourceRoute,
            });
            return;
        }
        resetAnalysis();
        router.push('/report' as any);
    };

    const handleClearDraft = useCallback(() => {
        Alert.alert(
            t('uploadWs.clearDraft.title'),
            t('uploadWs.clearDraft.desc'),
            [
                {
                    text: t('uploadWs.clearDraft.cancel'),
                    style: 'cancel',
                },
                {
                    text: t('uploadWs.clearDraft.confirm'),
                    style: 'destructive',
                    onPress: () => {
                        clearWorkspaceDraft(mode);
                        setClipboardText('');
                        setIsEditorVisible(false);
                        setIsWhatsAppModalVisible(false);
                        setIsAudioLoading(false);
                        setIsOcrLoading(false);
                        setOcrProgressText('');
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    },
                },
            ]
        );
    }, [clearWorkspaceDraft, mode, t]);

    const runAudioTranscription = useCallback(async (
        audio: { uri: string; name: string; mimeType: string; sizeBytes?: number; durationMillis?: number },
        languageHint?: string
    ) => {
        const previousText = conversationText;
        try {
            setIsAudioLoading(true);
            setConversationText('🎙️ ' + t('uploadWs.audio.loading'));
            const { transcribeAudioFile } = await import('@/services/audio');
            const text = await transcribeAudioFile(audio, languageHint);
            setConversationText(text);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch (e: any) {
            setConversationText(previousText);
            Alert.alert(t('uploadWs.audio.error'), e?.message ?? t('uploadWs.audio.errorDesc'));
        } finally {
            setIsAudioLoading(false);
        }
    }, [conversationText, setConversationText, t]);

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#0D0620', '#1A114A', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={28} color="#fff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{headerTitle}</Text>
                    <View style={{ width: 28 }} />
                </View>

                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    <Text style={styles.introText}>{introText}</Text>

                    {hasDraftContent && (
                        <Animated.View entering={FadeInDown.delay(40).duration(300)} style={styles.clearDraftRow}>
                            <TouchableOpacity style={styles.clearDraftButton} onPress={handleClearDraft}>
                                <Ionicons name="trash-outline" size={16} color="#FFD166" />
                                <Text style={styles.clearDraftButtonText}>{t('uploadWs.clearDraft.button')}</Text>
                            </TouchableOpacity>
                        </Animated.View>
                    )}

                    {mode === 'relationship' && sharedImportNotice && sharedImportNotice.status !== 'processing' && (
                        <Animated.View entering={FadeInDown.delay(60).duration(400)}>
                            <GlassCard style={styles.sharedImportCard}>
                                <View style={styles.sharedImportHeader}>
                                    <View style={styles.sharedImportIconWrap}>
                                        <Ionicons
                                            name={sharedImportNotice.status === 'ready' ? 'document-text-outline' : 'alert-circle-outline'}
                                            size={18}
                                            color={sharedImportNotice.status === 'ready' ? '#00F0FF' : '#FFD166'}
                                        />
                                    </View>
                                    <View style={styles.sharedImportBody}>
                                        <Text style={styles.sharedImportTitle}>
                                            {sharedImportNotice.status === 'ready'
                                                ? t('uploadWs.shareImport.readyTitle')
                                                : t('uploadWs.shareImport.unreadableTitle')}
                                        </Text>
                                        <Text style={styles.sharedImportDesc}>
                                            {(sharedImportNotice.status === 'ready'
                                                ? t('uploadWs.shareImport.readyDesc')
                                                : t('uploadWs.shareImport.unreadableDesc')
                                            ).replace('{{fileName}}', sharedImportNotice.fileName)}
                                        </Text>
                                        <Text style={styles.sharedImportFile}>{sharedImportNotice.fileName}</Text>
                                    </View>
                                    <TouchableOpacity onPress={clearSharedImportNotice} style={styles.sharedImportClose}>
                                        <Ionicons name="close" size={16} color="rgba(255,255,255,0.72)" />
                                    </TouchableOpacity>
                                </View>
                            </GlassCard>
                        </Animated.View>
                    )}

                    <Animated.View entering={FadeInDown.delay(100).duration(600)}>
                        <View style={styles.platformRow}>
                            {platforms.map((p) => (
                                <TouchableOpacity
                                    key={p.key}
                                    style={[styles.platformChip, platform === p.key && styles.platformChipActive]}
                                    onPress={() => setPlatform(p.key)}
                                >
                                    <Ionicons name={p.icon as any} size={16} color={platform === p.key ? p.color : '#B1A8D9'} />
                                    <Text style={[styles.platformChipText, platform === p.key && { color: '#fff' }]}>{p.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </Animated.View>

                    {clipboardText.length > 0 && (
                        <Animated.View entering={FadeInDown.delay(150).duration(500)}>
                            <TouchableOpacity
                                style={styles.clipboardCard}
                                onPress={pasteFromClipboard}
                                activeOpacity={0.8}
                            >
                                <View style={styles.clipboardIconBg}>
                                    <Ionicons name="clipboard-outline" size={18} color="#00F0FF" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.clipboardTitle}>{t('uploadWs.clipboard.title')}</Text>
                                    <Text style={styles.clipboardDesc} numberOfLines={1}>
                                        {clipboardText}
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={16} color="rgba(177, 168, 217, 0.5)" />
                            </TouchableOpacity>
                        </Animated.View>
                    )}

                    <Animated.View entering={FadeInDown.delay(200).duration(800)}>
                        <GlassCard style={styles.textInputCard}>
                            <View style={styles.inputHeader}>
                                <Ionicons name="document-text" size={20} color="#00F0FF" />
                                <Text style={styles.inputHeaderText}>{t('uploadWs.input.title')}</Text>
                            </View>
                            <TextInput
                                style={styles.textInput}
                                multiline
                                placeholder={mode === 'relationship'
                                    ? t('uploadWs.input.placeholder.rel')
                                    : t('uploadWs.input.placeholder.bus')}
                                placeholderTextColor="rgba(177, 168, 217, 0.6)"
                                value={conversationText}
                                onChangeText={(val) => {
                                    if (val.length > MAX_TEXT_LENGTH) {
                                        setConversationText(val.slice(0, MAX_TEXT_LENGTH));
                                    } else {
                                        setConversationText(val);
                                    }
                                }}
                                textAlignVertical="top"
                                maxLength={MAX_TEXT_LENGTH}
                            />
                            <View style={styles.inputFooter}>
                                <Text style={styles.charCount}>{t('uploadWs.input.chars').replace('{{count}}', String(conversationText.length))}</Text>
                                <View style={styles.inputFooterActions}>
                                    <TouchableOpacity
                                        style={[styles.swapBtn, !conversationText.trim() && styles.swapBtnDisabled]}
                                        onPress={() => {
                                            if (!conversationText.trim()) return;
                                            setConversationText(swapConversationSides(conversationText, userName, otherPartyName));
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        }}
                                        disabled={!conversationText.trim()}
                                    >
                                        <Ionicons name="swap-horizontal" size={16} color={conversationText.trim() ? '#FFD700' : 'rgba(177, 168, 217, 0.35)'} />
                                        <Text style={[styles.swapBtnText, !conversationText.trim() && styles.swapBtnTextDisabled]}>{t('uploadWs.input.swap')}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={styles.pasteBtn} onPress={pasteFromClipboard}>
                                        <Ionicons name="clipboard-outline" size={16} color="#00F0FF" />
                                        <Text style={styles.pasteBtnText}>{t('uploadWs.input.paste')}</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {conversationSummary && (
                                <View style={styles.validatorCard}>
                                    <View style={styles.validatorHeader}>
                                        <View style={styles.validatorTitleWrap}>
                                            <Ionicons name="checkmark-done-outline" size={16} color="#7CE3D1" />
                                            <Text style={styles.validatorTitle}>{t('uploadWs.validator.title')}</Text>
                                        </View>
                                        <TouchableOpacity
                                            style={styles.validatorAction}
                                            onPress={() => setIsEditorVisible(true)}
                                        >
                                            <Text style={styles.validatorActionText}>{t('uploadWs.validator.edit')}</Text>
                                        </TouchableOpacity>
                                    </View>
                                    <Text style={styles.validatorMeta}>
                                        {t('uploadWs.validator.meta').replace('{{you}}', String(conversationSummary.youCount)).replace('{{them}}', String(conversationSummary.themCount)).replace('{{unknown}}', String(conversationSummary.unknownCount))}
                                    </Text>
                                    <Text style={styles.validatorHint}>
                                        {t('uploadWs.validator.hint')}
                                    </Text>
                                    {workingConversation.trimmed && (
                                        <Text style={styles.validatorHint}>
                                            {t('uploadWs.longChat.info', {
                                                used: workingConversation.usedBlocks,
                                                total: workingConversation.totalBlocks,
                                            })}
                                        </Text>
                                    )}
                                </View>
                            )}

                            {participantInference && (
                                <View style={styles.participantCard}>
                                    {(() => {
                                        const resolvedPrimaryOther =
                                            otherPartyName.trim() || participantInference.primaryOtherName || '';
                                        const allOtherNames = participantInference.otherNames.filter(Boolean);
                                        const visibleOtherNames = allOtherNames.slice(0, MAX_VISIBLE_PARTICIPANT_NAMES);
                                        const hiddenOtherCount = Math.max(0, allOtherNames.length - visibleOtherNames.length);
                                        const visibleParticipants = participantInference.participants.slice(0, MAX_VISIBLE_PARTICIPANT_NAMES);
                                        const hiddenParticipantCount = Math.max(0, participantInference.participants.length - visibleParticipants.length);
                                        const hasResolvedSelf = Boolean(participantInference.selfName);
                                        const showGroupNames =
                                            participantInference.isGroupChat && hasResolvedSelf && visibleOtherNames.length > 0;
                                        const showPrimaryOtherPicker =
                                            participantInference.isGroupChat && hasResolvedSelf && visibleOtherNames.length > 1;

                                        return (
                                            <>
                                                <View style={styles.participantHeader}>
                                                    <View style={styles.participantTitleWrap}>
                                                        <Ionicons name="people-outline" size={16} color="#FFD166" />
                                                        <Text style={styles.participantTitle}>{t('uploadWs.participants.title')}</Text>
                                                    </View>
                                                    <View style={[
                                                        styles.participantConfidenceChip,
                                                        participantInference.confidence === 'high'
                                                            ? styles.participantConfidenceHigh
                                                            : participantInference.confidence === 'medium'
                                                                ? styles.participantConfidenceMedium
                                                                : styles.participantConfidenceLow,
                                                    ]}>
                                                        <Text style={styles.participantConfidenceText}>
                                                            {t(`uploadWs.participants.confidence.${participantInference.confidence}`)}
                                                        </Text>
                                                    </View>
                                                </View>

                                                <View style={styles.participantSummaryGrid}>
                                                    <View style={styles.participantSummaryItem}>
                                                        <Text style={styles.participantSummaryLabel}>{t('uploadWs.participants.you')}</Text>
                                                        <Text style={styles.participantSummaryValue}>
                                                            {participantInference.selfName || t('uploadWs.participants.unresolved')}
                                                        </Text>
                                                    </View>
                                                    <View style={styles.participantSummaryItem}>
                                                        <Text style={styles.participantSummaryLabel}>
                                                            {participantInference.isGroupChat
                                                                ? t('uploadWs.participants.others')
                                                                : t('uploadWs.participants.them')}
                                                        </Text>
                                                        <Text style={styles.participantSummaryValue}>
                                                            {participantInference.isGroupChat
                                                                ? (
                                                                    participantInference.selfName
                                                                        ? t('uploadWs.participants.groupCount', { count: participantInference.otherNames.length })
                                                                        : t('uploadWs.participants.unresolved')
                                                                )
                                                                : (participantInference.primaryOtherName || t('uploadWs.participants.unresolved'))}
                                                        </Text>
                                                    </View>
                                                </View>

                                                <Text style={styles.participantHint}>
                                                    {participantInference.confidence === 'high'
                                                        ? t('uploadWs.participants.hint.high')
                                                        : participantInference.confidence === 'medium'
                                                            ? t('uploadWs.participants.hint.medium')
                                                            : t('uploadWs.participants.hint.low')}
                                                </Text>

                                                {!participantInference.selfName && participantInference.participants.length > 1 && (
                                                    <View style={styles.participantPickerWrap}>
                                                        <Text style={styles.participantPickerLabel}>{t('uploadWs.participants.pickSelf')}</Text>
                                                        <View style={styles.participantPickerChips}>
                                                            {visibleParticipants.map((participant) => (
                                                                <TouchableOpacity
                                                                    key={participant.name}
                                                                    style={styles.participantChip}
                                                                    onPress={() => handleSelectSelfParticipant(participant.name)}
                                                                >
                                                                    <Text style={styles.participantChipText}>
                                                                        {participant.name}
                                                                    </Text>
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                        {hiddenParticipantCount > 0 && (
                                                            <Text style={styles.participantMoreText}>
                                                                {t('uploadWs.participants.moreCount', { count: hiddenParticipantCount })}
                                                            </Text>
                                                        )}
                                                    </View>
                                                )}

                                                {showGroupNames && (
                                                    <View style={styles.participantPickerWrap}>
                                                        <Text style={styles.participantPickerLabel}>
                                                            {t('uploadWs.participants.groupNamesLabel')}
                                                        </Text>
                                                        <View style={styles.participantPickerChips}>
                                                            {visibleOtherNames.map((name) => (
                                                                <View key={`name-${name}`} style={styles.participantNameChip}>
                                                                    <Text style={styles.participantNameChipText}>{name}</Text>
                                                                </View>
                                                            ))}
                                                        </View>
                                                        {hiddenOtherCount > 0 && (
                                                            <Text style={styles.participantMoreText}>
                                                                {t('uploadWs.participants.moreCount', { count: hiddenOtherCount })}
                                                            </Text>
                                                        )}
                                                    </View>
                                                )}

                                                {showPrimaryOtherPicker && (
                                                    <View style={styles.participantPickerWrap}>
                                                        <Text style={styles.participantPickerLabel}>
                                                            {t('uploadWs.participants.primaryOtherPick')}
                                                        </Text>
                                                        <View style={styles.participantPickerChips}>
                                                            {visibleOtherNames.map((name) => {
                                                                const isActive = resolvedPrimaryOther === name;
                                                                return (
                                                                    <TouchableOpacity
                                                                        key={`primary-${name}`}
                                                                        style={[
                                                                            styles.participantChip,
                                                                            isActive && styles.participantChipActive,
                                                                        ]}
                                                                        onPress={() => handleSelectPrimaryOther(name)}
                                                                    >
                                                                        <Text
                                                                            style={[
                                                                                styles.participantChipText,
                                                                                isActive && styles.participantChipTextActive,
                                                                            ]}
                                                                        >
                                                                            {name}
                                                                        </Text>
                                                                    </TouchableOpacity>
                                                                );
                                                            })}
                                                        </View>
                                                        {hiddenOtherCount > 0 && (
                                                            <Text style={styles.participantMoreText}>
                                                                {t('uploadWs.participants.moreCount', { count: hiddenOtherCount })}
                                                            </Text>
                                                        )}
                                                    </View>
                                                )}

                                                <View style={styles.participantActions}>
                                                    {participantInference.participants.length === 2 && Boolean(userName.trim() && otherPartyName.trim()) && (
                                                        <TouchableOpacity style={styles.participantActionBtn} onPress={handleSwapParticipants}>
                                                            <Ionicons name="swap-horizontal" size={14} color="#FFD700" />
                                                            <Text style={styles.participantActionText}>{t('uploadWs.participants.swap')}</Text>
                                                        </TouchableOpacity>
                                                    )}
                                                    <TouchableOpacity style={styles.participantActionBtn} onPress={() => setIsEditorVisible(true)}>
                                                        <Ionicons name="create-outline" size={14} color="#7CE3D1" />
                                                        <Text style={styles.participantActionText}>{t('uploadWs.participants.edit')}</Text>
                                                    </TouchableOpacity>
                                                </View>
                                            </>
                                        );
                                    })()}
                                </View>
                            )}
                        </GlassCard>
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(250).duration(600)}>
                        <TouchableOpacity
                            style={[styles.audioBtn, { backgroundColor: 'rgba(37, 211, 102, 0.1)', borderColor: 'rgba(37, 211, 102, 0.2)' }]}
                            activeOpacity={0.7}
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                setIsWhatsAppModalVisible(true);
                            }}
                        >
                            <View style={[styles.audioIconBg, { backgroundColor: 'rgba(37, 211, 102, 0.2)', borderWidth: 0 }]}>
                                <Ionicons name="logo-whatsapp" size={22} color="#25D366" />
                            </View>
                            <View style={styles.audioTexts}>
                                <Text style={styles.audioTitle}>{t('uploadWs.wa.title')}</Text>
                                <Text style={styles.audioDesc}>{t('uploadWs.wa.desc')}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color="rgba(177, 168, 217, 0.4)" />
                        </TouchableOpacity>
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(260).duration(600)}>
                        <TouchableOpacity
                            style={[styles.screenshotBtn, isOcrLoading && styles.screenshotBtnDisabled]}
                            activeOpacity={0.7}
                            onPress={async () => {
                                if (isOcrLoading) return;
                                const screenshotLimit = isPremiumActive ? PREMIUM_MAX_SCREENSHOTS : FREE_MAX_SCREENSHOTS;
                                const previousText = conversationText;
                                try {
                                    const { pickScreenshots, extractConversationsFromImages } = await import('@/services/ocr');
                                    const imageUris = await pickScreenshots(screenshotLimit);
                                    if (!imageUris?.length) return;

                                    setIsOcrLoading(true);
                                    setOcrProgressText(t('uploadWs.ocr.progress.loading').replace('{{count}}', String(imageUris.length)));
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

                                    const existingText = previousText.trim();

                                    const ocrResults = await extractConversationsFromImages(
                                        imageUris,
                                        mode === 'business'
                                            ? {
                                                platform,
                                                userName: userName.trim() || undefined,
                                                otherPartyName: otherPartyName.trim() || undefined,
                                            }
                                            : { platform },
                                        (current, total) => {
                                            setOcrProgressText(t('uploadWs.ocr.progress.context').replace('{{current}}', String(current)).replace('{{total}}', String(total)));
                                        }
                                    );

                                    const ocrText = ocrResults
                                        .map((result, index) => `--- Ekran ${index + 1} ---\n${result.text.trim()}`)
                                        .join('\n\n');

                                    const merged = existingText && ocrText
                                        ? `${existingText}\n\n${ocrText}`
                                        : (ocrText || existingText);
                                    setConversationText(merged);

                                    if (mode === 'relationship') {
                                        const detectedName = detectOtherPartyNameFromOcrText(ocrText);
                                        if (detectedName) {
                                            setOtherPartyName(detectedName);
                                        } else if (otherPartyName.trim()) {
                                            setOtherPartyName('');
                                        }
                                    }

                                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                } catch (e: any) {
                                    setConversationText(previousText);
                                    Alert.alert(t('uploadWs.ocr.error'), e?.message ?? t('uploadWs.ocr.errorDesc'));
                                } finally {
                                    setIsOcrLoading(false);
                                }
                            }}
                        >
                            <View style={styles.screenshotIconBg}>
                                <Ionicons name={isOcrLoading ? 'hourglass' : 'camera'} size={22} color="#FFD700" />
                            </View>
                            <View style={styles.screenshotTexts}>
                                <Text style={styles.screenshotTitle}>{t('uploadWs.ocr.title')}</Text>
                                <Text style={styles.screenshotDesc}>
                                    {isOcrLoading
                                        ? t('uploadWs.ocr.loading')
                                        : isPremiumActive
                                            ? t('uploadWs.ocr.premium').replace('{{max}}', String(PREMIUM_MAX_SCREENSHOTS))
                                            : t('uploadWs.ocr.free').replace('{{free}}', String(FREE_MAX_SCREENSHOTS)).replace('{{premium}}', String(PREMIUM_MAX_SCREENSHOTS))}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color="rgba(177, 168, 217, 0.4)" />
                        </TouchableOpacity>
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(270).duration(600)}>
                        <TouchableOpacity
                            style={styles.audioBtn}
                            activeOpacity={0.7}
                            onPress={async () => {
                                if (isAudioLoading) return;

                                if (!isPremiumActive) {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                    openPaywallForFeature({
                                        feature: 'audio_transcription',
                                        sourceRoute,
                                    });
                                    return;
                                }

                                const previousText = conversationText;
                                try {
                                    setIsAudioLoading(true);
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                    const { pickAudioFile } = await import('@/services/audio');
                                    const audio = await pickAudioFile();
                                    if (!audio) return;
                                    await runAudioTranscription(audio);
                                } catch (e: any) {
                                    setConversationText(previousText);
                                    Alert.alert(t('uploadWs.audio.error'), e?.message ?? t('uploadWs.audio.errorDesc'));
                                } finally {
                                    setIsAudioLoading(false);
                                }
                            }}
                        >
                            <View style={styles.audioIconBg}>
                                <Ionicons name={isAudioLoading ? 'hourglass' : 'mic'} size={22} color="#FF007F" />
                            </View>
                            <View style={styles.audioTexts}>
                                <Text style={styles.audioTitle}>{t('uploadWs.audio.title')}</Text>
                                <Text style={styles.audioDesc}>
                                    {isAudioLoading
                                        ? t('uploadWs.audio.loading')
                                        : isPremiumActive
                                            ? t('uploadWs.audio.premium')
                                            : t('uploadWs.audio.locked')}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color="rgba(177, 168, 217, 0.4)" />
                        </TouchableOpacity>
                    </Animated.View>

                    {mode === 'business' ? (
                        <>
                            <Animated.View entering={FadeInDown.delay(280).duration(600)}>
                                <Text style={styles.sectionTitle}>{t('uploadWs.bus.contact')}</Text>
                                <GlassCard style={{ padding: 16, gap: 12, marginBottom: 20 }}>
                                    <View style={styles.nameRow}>
                                        <View style={styles.nameField}>
                                            <Text style={styles.nameLabel}>{t('uploadWs.bus.rep')}</Text>
                                            <TextInput
                                                style={styles.nameInput}
                                                placeholder={t('uploadWs.bus.repPH')}
                                                placeholderTextColor="rgba(177, 168, 217, 0.6)"
                                                value={userName}
                                                onChangeText={setUserName}
                                            />
                                        </View>
                                        <View style={styles.nameField}>
                                            <Text style={styles.nameLabel}>{t('uploadWs.bus.cust')}</Text>
                                            <TextInput
                                                style={styles.nameInput}
                                                placeholder={t('uploadWs.bus.custPH')}
                                                placeholderTextColor="rgba(177, 168, 217, 0.6)"
                                                value={otherPartyName}
                                                onChangeText={setOtherPartyName}
                                            />
                                        </View>
                                    </View>
                                    <View style={styles.nameField}>
                                        <Text style={styles.nameLabel}>{t('uploadWs.bus.company')}</Text>
                                        <TextInput
                                            style={styles.nameInput}
                                            placeholder={t('uploadWs.bus.companyPH')}
                                            placeholderTextColor="rgba(177, 168, 217, 0.6)"
                                            value={customerCompany}
                                            onChangeText={setCustomerCompany}
                                        />
                                    </View>
                                </GlassCard>
                            </Animated.View>

                            <Animated.View entering={FadeInDown.delay(300).duration(600)}>
                                <Text style={styles.sectionTitle}>{t('uploadWs.bus.goal')}</Text>
                                <GlassCard style={{ padding: 16, gap: 12 }}>
                                    <View style={styles.nameField}>
                                        <Text style={styles.nameLabel}>{t('uploadWs.bus.target')}</Text>
                                        <TextInput
                                            style={styles.nameInput}
                                            placeholder={t('uploadWs.bus.targetPH')}
                                            placeholderTextColor="rgba(177, 168, 217, 0.6)"
                                            value={businessGoal}
                                            onChangeText={setBusinessGoal}
                                        />
                                    </View>
                                    <View style={styles.nameField}>
                                        <Text style={styles.nameLabel}>{t('uploadWs.bus.context')}</Text>
                                        <TextInput
                                            style={[styles.nameInput, styles.contextInput]}
                                            multiline
                                            textAlignVertical="top"
                                            placeholder={t('uploadWs.bus.contextPH')}
                                            placeholderTextColor="rgba(177, 168, 217, 0.6)"
                                            value={businessContext}
                                            onChangeText={setBusinessContext}
                                        />
                                    </View>
                                </GlassCard>
                            </Animated.View>
                        </>
                    ) : (
                        <Animated.View entering={FadeInDown.delay(280).duration(600)}>
                            <Text style={styles.sectionTitle}>{t('uploadWs.opt.title')}</Text>
                            <GlassCard style={{ padding: 16 }}>
                                <View style={styles.nameRow}>
                                    <View style={styles.nameField}>
                                        <Text style={styles.nameLabel}>{t('uploadWs.opt.you')}</Text>
                                        <TextInput
                                            style={styles.nameInput}
                                            placeholder={t('uploadWs.opt.youPH')}
                                            placeholderTextColor="rgba(177, 168, 217, 0.6)"
                                            value={userName}
                                            onChangeText={setUserName}
                                        />
                                    </View>
                                    <View style={styles.nameField}>
                                        <Text style={styles.nameLabel}>{t('uploadWs.opt.them')}</Text>
                                        <TextInput
                                            style={styles.nameInput}
                                            placeholder={t('uploadWs.opt.themPH')}
                                            placeholderTextColor="rgba(177, 168, 217, 0.6)"
                                            value={otherPartyName}
                                            onChangeText={setOtherPartyName}
                                        />
                                    </View>
                                </View>
                            </GlassCard>
                        </Animated.View>
                    )}

                    <Animated.View entering={FadeInDown.delay(400).duration(600)}>
                        <Text style={styles.sectionTitle}>{t('uploadWs.analysis.title')}</Text>
                        <View style={styles.depthRow}>
                            {analysisTypeKeys.map((typeObj) => (
                                <TouchableOpacity
                                    key={typeObj.key}
                                    style={[styles.depthCard, analysisDepth === typeObj.key && styles.depthCardActive]}
                                    onPress={() => setAnalysisDepth(typeObj.key)}
                                >
                                    <Ionicons name={typeObj.icon as any} size={28} color={analysisDepth === typeObj.key ? '#FF007F' : '#9D4EDD'} />
                                    <Text style={[styles.depthLabel, analysisDepth === typeObj.key && { color: '#fff' }]}>{t(typeObj.labelKey)}</Text>
                                    <Text style={styles.depthDesc}>{t(typeObj.descKey)}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </Animated.View>

                    <Animated.View entering={FadeIn.delay(500).duration(600)}>
                        <GlassCard style={styles.privacyCard}>
                            <View style={styles.privacyRow}>
                                <View style={styles.privacyInfo}>
                                    <View style={styles.privacyIconBg}>
                                        <Ionicons name="lock-closed" size={18} color="#9D4EDD" />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.privacyLabel}>{t('uploadWs.privacy.title')}</Text>
                                        <Text style={styles.privacyDesc}>{t('uploadWs.privacy.desc')}</Text>
                                    </View>
                                </View>
                                <Switch
                                    value={isPrivateMode}
                                    onValueChange={setIsPrivateMode}
                                    trackColor={{ false: 'rgba(157, 78, 221, 0.2)', true: 'rgba(157, 78, 221, 0.5)' }}
                                    thumbColor={isPrivateMode ? '#9D4EDD' : '#B1A8D9'}
                                />
                            </View>
                        </GlassCard>
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(600).duration(800).springify()} style={styles.ctaContainer}>
                        <NeonButton
                            title={t('uploadWs.btn.analyze') + ' 🚀'}
                            onPress={handleAnalyze}
                            fullWidth
                        />
                    </Animated.View>
                </ScrollView>
            </SafeAreaView>

            <QuotaModal
                visible={showQuotaModal}
                onClose={() => setShowQuotaModal(false)}
                onUpgrade={() => {
                    openPaywallForFeature({
                        feature: 'full_analysis',
                        sourceRoute,
                    });
                }}
                usedCount={quota.usedToday}
                maxCount={quota.dailyLimit}
            />

            <ConversationEditorModal
                visible={isEditorVisible}
                value={conversationText}
                userName={userName}
                otherPartyName={otherPartyName}
                onApply={setConversationText}
                onClose={() => setIsEditorVisible(false)}
            />

            <WhatsAppGuideModal
                visible={isWhatsAppModalVisible && !isShareImportProcessing}
                onClose={() => setIsWhatsAppModalVisible(false)}
                onTextExtracted={(text) => {
                    const existingText = conversationText.trim();
                    const mergedText = existingText ? `${existingText}\n\n${text}` : text;
                    const normalizedText = getWorkingConversationWindow(
                        mergedText,
                        userName,
                        otherPartyName
                    ).text;
                    setConversationText(normalizedText);
                }}
            />

            <ScanningOverlay
                isActive={isOcrLoading || isShareImportProcessing}
                text={isShareImportProcessing ? undefined : ocrProgressText}
                variant={isShareImportProcessing ? 'share_import' : 'ocr'}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#080414' },
    safeArea: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 6,
        paddingBottom: 14,
    },
    backButton: { padding: 4 },
    headerTitle: { color: '#fff', fontSize: 20, fontWeight: '600' },
    scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
    introText: {
        color: '#B1A8D9',
        fontSize: 12,
        lineHeight: 18,
        marginBottom: 12,
        opacity: 0.85,
    },
    clearDraftRow: {
        alignItems: 'flex-end',
        marginBottom: 12,
    },
    clearDraftButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(255, 209, 102, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 209, 102, 0.2)',
    },
    clearDraftButtonText: {
        color: '#FFD166',
        fontSize: 12,
        fontWeight: '700',
    },
    sharedImportCard: {
        marginBottom: 14,
        padding: 16,
        borderColor: 'rgba(0, 240, 255, 0.2)',
    },
    sharedImportHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
    },
    sharedImportIconWrap: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: 'rgba(255, 255, 255, 0.06)',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 2,
    },
    sharedImportBody: {
        flex: 1,
    },
    sharedImportTitle: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '700',
        marginBottom: 4,
    },
    sharedImportDesc: {
        color: '#B1A8D9',
        fontSize: 12,
        lineHeight: 18,
    },
    sharedImportFile: {
        color: '#7CE3D1',
        fontSize: 12,
        fontWeight: '600',
        marginTop: 8,
    },
    sharedImportClose: {
        padding: 4,
    },
    clipboardCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: 'rgba(0, 240, 255, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.2)',
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 10,
        marginBottom: 14,
    },
    clipboardIconBg: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: 'rgba(0, 240, 255, 0.16)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    clipboardTitle: {
        color: '#00F0FF',
        fontSize: 13,
        fontWeight: '700',
    },
    clipboardDesc: {
        color: '#B1A8D9',
        fontSize: 11,
        marginTop: 1,
    },
    platformRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 8,
        marginBottom: 20,
    },
    platformChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: 'rgba(26, 17, 74, 0.4)',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.15)',
    },
    platformChipActive: {
        backgroundColor: 'rgba(157, 78, 221, 0.25)',
        borderColor: 'rgba(157, 78, 221, 0.5)',
    },
    platformChipText: {
        color: '#B1A8D9',
        fontSize: 13,
        fontWeight: '500',
    },
    textInputCard: {
        padding: 16,
        marginBottom: 24,
        borderColor: 'rgba(0, 240, 255, 0.15)',
    },
    inputHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    inputHeaderText: {
        color: '#E0AAFF',
        fontSize: 15,
        fontWeight: '500',
    },
    textInput: {
        color: '#fff',
        fontSize: 14,
        lineHeight: 20,
        minHeight: 120,
        maxHeight: 220,
        backgroundColor: 'rgba(8, 4, 20, 0.5)',
        borderRadius: 12,
        padding: 14,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.1)',
    },
    inputFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 10,
    },
    inputFooterActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    charCount: {
        color: '#B1A8D9',
        fontSize: 12,
        opacity: 0.6,
    },
    swapBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: 'rgba(255, 215, 0, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.16)',
    },
    swapBtnDisabled: {
        backgroundColor: 'rgba(177, 168, 217, 0.05)',
        borderColor: 'rgba(177, 168, 217, 0.08)',
    },
    swapBtnText: {
        color: '#FFD700',
        fontSize: 12,
        fontWeight: '600',
    },
    swapBtnTextDisabled: {
        color: 'rgba(177, 168, 217, 0.35)',
    },
    pasteBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    pasteBtnText: {
        color: '#00F0FF',
        fontSize: 13,
        fontWeight: '500',
    },
    validatorCard: {
        marginTop: 14,
        borderRadius: 18,
        padding: 14,
        backgroundColor: 'rgba(7, 18, 28, 0.92)',
        borderWidth: 1,
        borderColor: 'rgba(124, 227, 209, 0.14)',
        gap: 6,
    },
    validatorHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    validatorTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    validatorTitle: {
        color: '#F4F7FB',
        fontSize: 13,
        fontWeight: '700',
    },
    validatorAction: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: 'rgba(124, 227, 209, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(124, 227, 209, 0.2)',
    },
    validatorActionText: {
        color: '#7CE3D1',
        fontSize: 12,
        fontWeight: '700',
    },
    validatorMeta: {
        color: '#D4E3EE',
        fontSize: 12,
        fontWeight: '600',
    },
    validatorHint: {
        color: '#8CA0BA',
        fontSize: 11,
        lineHeight: 16,
    },
    participantCard: {
        marginTop: 14,
        borderRadius: 18,
        padding: 14,
        backgroundColor: 'rgba(20, 13, 40, 0.92)',
        borderWidth: 1,
        borderColor: 'rgba(255, 209, 102, 0.16)',
        gap: 10,
    },
    participantHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    participantTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    participantTitle: {
        color: '#F4F7FB',
        fontSize: 13,
        fontWeight: '700',
    },
    participantConfidenceChip: {
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderWidth: 1,
    },
    participantConfidenceHigh: {
        backgroundColor: 'rgba(124, 227, 209, 0.14)',
        borderColor: 'rgba(124, 227, 209, 0.24)',
    },
    participantConfidenceMedium: {
        backgroundColor: 'rgba(255, 209, 102, 0.14)',
        borderColor: 'rgba(255, 209, 102, 0.22)',
    },
    participantConfidenceLow: {
        backgroundColor: 'rgba(255, 138, 101, 0.14)',
        borderColor: 'rgba(255, 138, 101, 0.22)',
    },
    participantConfidenceText: {
        color: '#F4F7FB',
        fontSize: 11,
        fontWeight: '700',
    },
    participantSummaryGrid: {
        flexDirection: 'row',
        gap: 10,
    },
    participantSummaryItem: {
        flex: 1,
        borderRadius: 14,
        padding: 12,
        backgroundColor: 'rgba(255, 255, 255, 0.035)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.06)',
    },
    participantSummaryLabel: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '600',
        marginBottom: 6,
    },
    participantSummaryValue: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '700',
        lineHeight: 20,
    },
    participantHint: {
        color: '#B1A8D9',
        fontSize: 12,
        lineHeight: 18,
    },
    participantPickerWrap: {
        gap: 8,
    },
    participantPickerLabel: {
        color: '#F4F7FB',
        fontSize: 12,
        fontWeight: '700',
    },
    participantPickerChips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    participantChip: {
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: 'rgba(0, 240, 255, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.18)',
    },
    participantChipActive: {
        backgroundColor: 'rgba(255, 209, 102, 0.16)',
        borderColor: 'rgba(255, 209, 102, 0.34)',
    },
    participantChipText: {
        color: '#DFFBFF',
        fontSize: 12,
        fontWeight: '700',
    },
    participantChipTextActive: {
        color: '#FFF3CA',
    },
    participantNameChip: {
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: 'rgba(255, 255, 255, 0.04)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
    },
    participantNameChipText: {
        color: '#F4F7FB',
        fontSize: 12,
        fontWeight: '600',
    },
    participantMoreText: {
        color: '#B1A8D9',
        fontSize: 11,
        lineHeight: 16,
    },
    participantActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    participantActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
    },
    participantActionText: {
        color: '#F4F7FB',
        fontSize: 12,
        fontWeight: '700',
    },
    sectionTitle: {
        color: '#E0AAFF',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 12,
        letterSpacing: 0.5,
    },
    depthRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 20,
    },
    depthCard: {
        flex: 1,
        backgroundColor: 'rgba(26, 17, 74, 0.4)',
        borderRadius: 18,
        paddingVertical: 18,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.15)',
        gap: 8,
    },
    depthCardActive: {
        backgroundColor: 'rgba(157, 78, 221, 0.2)',
        borderColor: '#FF007F',
    },
    depthLabel: {
        color: '#B1A8D9',
        fontSize: 13,
        fontWeight: '600',
    },
    depthDesc: {
        color: '#B1A8D9',
        fontSize: 10,
        opacity: 0.5,
        textAlign: 'center',
    },
    privacyCard: {
        padding: 16,
        marginBottom: 24,
    },
    privacyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    privacyInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1,
    },
    privacyIconBg: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: 'rgba(157, 78, 221, 0.15)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    privacyLabel: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '500',
    },
    privacyDesc: {
        color: '#B1A8D9',
        fontSize: 11,
        opacity: 0.6,
    },
    ctaContainer: {
        marginTop: 8,
    },
    screenshotBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: 'rgba(255, 215, 0, 0.08)',
        borderRadius: 16,
        padding: 16,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.2)',
    },
    screenshotBtnDisabled: {
        opacity: 0.7,
    },
    screenshotIconBg: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: 'rgba(255, 215, 0, 0.12)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    screenshotTexts: {
        flex: 1,
    },
    screenshotTitle: {
        color: '#FFD700',
        fontSize: 15,
        fontWeight: '600',
    },
    screenshotDesc: {
        color: '#B1A8D9',
        fontSize: 11,
        opacity: 0.85,
        marginTop: 2,
    },
    audioBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: 'rgba(255, 0, 127, 0.08)',
        borderRadius: 16,
        padding: 16,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 0, 127, 0.2)',
    },
    audioIconBg: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: 'rgba(255, 0, 127, 0.12)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    audioTexts: {
        flex: 1,
    },
    audioTitle: {
        color: '#FF7FB8',
        fontSize: 15,
        fontWeight: '600',
    },
    audioDesc: {
        color: '#B1A8D9',
        fontSize: 11,
        opacity: 0.85,
        marginTop: 2,
    },
    nameRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    nameField: {
        flex: 1,
        minWidth: '45%',
    },
    nameLabel: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '600',
        marginBottom: 6,
    },
    nameInput: {
        backgroundColor: 'rgba(26, 17, 74, 0.4)',
        borderRadius: 12,
        padding: 12,
        fontSize: 14,
        color: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.15)',
    },
    contextInput: {
        minHeight: 72,
    },
});
