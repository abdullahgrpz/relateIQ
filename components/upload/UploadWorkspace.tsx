import { GlassCard } from '@/components/ui/GlassCard';
import { NeonButton } from '@/components/ui/NeonButton';
import { QuotaModal } from '@/components/ui/QuotaModal';
import { ScanningOverlay } from '@/components/ui/ScanningOverlay';
import WhatsAppGuideModal from '@/components/upload/WhatsAppGuideModal';
import { useI18n } from '@/services/i18n';
import { hasPremiumAccess } from '@/services/monetization';
import { openPaywallForFeature } from '@/services/premiumFlow';
import { trackEvent } from '@/services/telemetry';
import { RelationshipType, useRelateStore } from '@/store/useRelateStore';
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
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

type PlatformType = 'whatsapp' | 'telegram' | 'sms';

const platforms: { key: PlatformType; labelKey: string; icon: string; color: string }[] = [
    { key: 'whatsapp', labelKey: 'uploadWs.platform.whatsapp', icon: 'logo-whatsapp', color: '#25D366' },
    { key: 'telegram', labelKey: 'uploadWs.platform.telegram', icon: 'paper-plane', color: '#0088cc' },
    { key: 'sms', labelKey: 'uploadWs.platform.sms', icon: 'chatbubble', color: '#FF9900' },
];

const relationshipTypeKeys: { key: RelationshipType; labelKey: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'es_sevgili', labelKey: 'relationshipType.es_sevgili', icon: 'heart' },
    { key: 'arkadas', labelKey: 'relationshipType.arkadas', icon: 'chatbubbles' },
    { key: 'aile', labelKey: 'relationshipType.aile', icon: 'home' },
    { key: 'is', labelKey: 'relationshipType.is', icon: 'briefcase' },
    { key: 'diger', labelKey: 'relationshipType.diger', icon: 'ellipsis-horizontal-circle' },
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

const normalizeParticipant = (value?: string | null): string =>
    String(value ?? '').trim().toLocaleLowerCase('tr-TR');

export const UploadWorkspace = () => {
    const { t } = useI18n();
    const router = useRouter();
    const [isOcrLoading, setIsOcrLoading] = useState(false);
    const [ocrProgressText, setOcrProgressText] = useState('');
    const [clipboardText, setClipboardText] = useState('');
    const [isWhatsAppModalVisible, setIsWhatsAppModalVisible] = useState(false);
    const [isLaunchingAnalysis, setIsLaunchingAnalysis] = useState(false);
    const [allowShareImportOverlay, setAllowShareImportOverlay] = useState(true);
    const [quickProfileName, setQuickProfileName] = useState('');

    const {
        platform,
        setPlatform,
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
        selectedRelationshipType,
        setSelectedRelationshipType,
        clearWorkspaceDraft,
        startAnalysis,
        resetAnalysis,
        resetQuotaIfNewDay,
        showQuotaModal,
        setShowQuotaModal,
        quota,
        selectedProfileId,
        setSelectedProfile,
        profiles,
        addProfile,
        premiumEntitlementStatus,
        isTestPremiumOverrideEnabled,
        sharedImportNotice,
        clearSharedImportNotice,
    } = useRelateStore();
    const autoAppliedParticipantsRef = useRef<string>('');
    const analyzeLaunchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isPremiumActive = hasPremiumAccess({
        quotaIsPremium: quota.isPremium,
        entitlementStatus: premiumEntitlementStatus,
        testPremiumOverride: isTestPremiumOverrideEnabled,
    });
    const sourceRoute = '/upload-relationship';
    const headerTitle = t('uploadWs.title.relationship');
    const introText = t('uploadWs.intro.relationship');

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
        if (!selectedProfileId) return null;
        return profiles.find((p) => p.id === selectedProfileId) ?? null;
    }, [profiles, selectedProfileId]);
    const activeRelationshipType = selectedRelationshipType;
    const sortedProfiles = useMemo(
        () => [...profiles].sort((left, right) => (right.lastAnalysis ?? '').localeCompare(left.lastAnalysis ?? '')),
        [profiles]
    );
    const typeScopedProfiles = useMemo(
        () => sortedProfiles.filter((profile) => profile.relationshipType === selectedRelationshipType),
        [selectedRelationshipType, sortedProfiles]
    );

    const participantInference = useMemo(() => {
        if (platform !== 'whatsapp' || !workingConversation.sourceText.trim()) return null;
        return inferConversationParticipants(workingConversation.sourceText, {
            fileName: sharedImportNotice?.fileName,
            userNameHint: userName,
            otherPartyNameHint: otherPartyName || selectedRelationshipProfile?.name,
        });
    }, [
        otherPartyName,
        platform,
        selectedRelationshipProfile?.name,
        sharedImportNotice?.fileName,
        userName,
        workingConversation.sourceText,
    ]);

    const hasDraftContent = useMemo(() => (
        Boolean(conversationText.trim()) ||
        Boolean(sharedImportNotice) ||
        Boolean(userName.trim()) ||
        Boolean(otherPartyName.trim())
    ), [
        conversationText,
        otherPartyName,
        sharedImportNotice,
        userName,
    ]);
    const isShareImportProcessing = sharedImportNotice?.status === 'processing';
    const showShareImportOverlay = isShareImportProcessing && allowShareImportOverlay;
    const hasLockedCounterparty = Boolean(selectedRelationshipProfile);
    const showConversationValidator = Boolean(
        !hasLockedCounterparty &&
        conversationSummary &&
        participantInference &&
        participantInference.confidence !== 'high' &&
        (conversationSummary.unknownCount > 0 || conversationSummary.labeledLineRatio < 0.9)
    );
    const showParticipantCard = Boolean(
        !hasLockedCounterparty &&
        participantInference &&
        participantInference.confidence !== 'high'
    );
    const canAnalyze = Boolean(
        conversationText.trim().length > 20 &&
        selectedProfileId &&
        activeRelationshipType &&
        !isLaunchingAnalysis
    );

    useEffect(() => {
        return () => {
            if (analyzeLaunchTimerRef.current) {
                clearTimeout(analyzeLaunchTimerRef.current);
                analyzeLaunchTimerRef.current = null;
            }
        };
    }, []);

    useFocusEffect(
        useCallback(() => {
            return () => {
                if (analyzeLaunchTimerRef.current) {
                    clearTimeout(analyzeLaunchTimerRef.current);
                    analyzeLaunchTimerRef.current = null;
                }
                setIsLaunchingAnalysis(false);
                setIsOcrLoading(false);
                setOcrProgressText('');
                setIsWhatsAppModalVisible(false);
                setAllowShareImportOverlay(false);
                setShowQuotaModal(false);
            };
        }, [setShowQuotaModal])
    );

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
        if (sharedImportNotice?.status === 'processing') {
            setAllowShareImportOverlay(true);
        }
    }, [sharedImportNotice?.importedAt, sharedImportNotice?.status]);

    useEffect(() => {
        if (platform === 'email') {
            setPlatform('whatsapp');
        }
    }, [platform, setPlatform]);

    useEffect(() => {
        if (selectedRelationshipProfile) return;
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
            participantInference.otherNames.length === 1 &&
            !otherPartyName.trim()
        ) {
            setOtherPartyName(participantInference.primaryOtherName);
            didApply = true;
        }

        if (didApply) {
            autoAppliedParticipantsRef.current = signature;
        }
    }, [otherPartyName, participantInference, selectedRelationshipProfile, setOtherPartyName, setUserName, userName]);

    useEffect(() => {
        if (!selectedRelationshipProfile) return;
        const selectedName = selectedRelationshipProfile.name.trim();
        if (!selectedName) return;

        const normalizedSelected = normalizeParticipant(selectedName);
        if (normalizeParticipant(otherPartyName) !== normalizedSelected) {
            setOtherPartyName(selectedName);
        }

        if (participantInference?.participants.length === 2) {
            const participants = participantInference.participants.map((participant) => participant.name.trim()).filter(Boolean);
            const matchedCounterparty = participants.find((name) => normalizeParticipant(name) === normalizedSelected);
            if (matchedCounterparty) {
                const inferredSelf = participants.find((name) => normalizeParticipant(name) !== normalizedSelected);
                if (inferredSelf && normalizeParticipant(userName) !== normalizeParticipant(inferredSelf)) {
                    setUserName(inferredSelf);
                    return;
                }
            }
        }

        if (!userName.trim()) {
            setUserName(t('profile.userLabel'));
        }
    }, [
        otherPartyName,
        participantInference?.participants,
        selectedRelationshipProfile,
        setOtherPartyName,
        setUserName,
        t,
        userName,
    ]);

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
            Alert.alert(t('uploadWs.clipboard.noText'), t('uploadWs.clipboard.empty'));
            return;
        }

        let resultText = '';
        const current = conversationText.trim();
        const merged = current ? `${current}\n\n${text}` : text;

        if (merged.length > MAX_TEXT_LENGTH) {
            resultText = merged.slice(0, MAX_TEXT_LENGTH);
            Alert.alert(
                t('uploadWs.clipboard.tooLongTitle'),
                t('uploadWs.clipboard.tooLongDesc')
            );
        } else {
            resultText = merged;
        }

        setConversationText(resultText);
        setClipboardText(resultText);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const handleCreateQuickProfile = useCallback(() => {
        const candidateName = quickProfileName.trim();
        if (!candidateName) return;
        const existing = profiles.find(
            (profile) => profile.name.trim().toLocaleLowerCase('tr-TR') === candidateName.toLocaleLowerCase('tr-TR')
        );
        if (existing) {
            setSelectedProfile(existing.id);
            setSelectedRelationshipType(existing.relationshipType);
            void trackEvent('profile_selected_or_created', {
                action: 'selected',
                profileId: existing.id,
                relationshipType: existing.relationshipType,
            });
            setQuickProfileName('');
            Haptics.selectionAsync();
            return;
        }

        const nextProfile = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: candidateName,
            relationshipType: activeRelationshipType,
            icon: activeRelationshipType === 'es_sevgili'
                ? 'heart'
                : activeRelationshipType === 'arkadas'
                    ? 'chatbubble-ellipses'
                    : activeRelationshipType === 'aile'
                        ? 'home'
                        : activeRelationshipType === 'is'
                            ? 'briefcase'
                            : 'person',
            color: activeRelationshipType === 'es_sevgili'
                ? '#FF7DE1'
                : activeRelationshipType === 'arkadas'
                    ? '#69D2B0'
                    : activeRelationshipType === 'aile'
                        ? '#E5C97A'
                        : activeRelationshipType === 'is'
                            ? '#9FB8FF'
                            : '#C79DFF',
            analysisCount: 0,
            createdAt: new Date().toISOString(),
        };

        addProfile(nextProfile);
        setSelectedProfile(nextProfile.id);
        void trackEvent('profile_selected_or_created', {
            action: 'created',
            profileId: nextProfile.id,
            relationshipType: nextProfile.relationshipType,
        });
        setQuickProfileName('');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, [activeRelationshipType, addProfile, profiles, quickProfileName, setSelectedProfile, setSelectedRelationshipType]);

    const handleAnalyze = () => {
        if (!canAnalyze) {
            Alert.alert(t('uploadWs.requirements.title'), t('uploadWs.requirements.desc'));
            return;
        }
        if (isLaunchingAnalysis) return;
        void trackEvent('analysis_start_click', {
            platform,
            relationshipType: activeRelationshipType,
            profileId: selectedProfileId,
            textLength: conversationText.trim().length,
        });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setIsLaunchingAnalysis(true);

        analyzeLaunchTimerRef.current = setTimeout(() => {
            resetQuotaIfNewDay();
            resetAnalysis();
            startAnalysis();
            setIsLaunchingAnalysis(false);
            analyzeLaunchTimerRef.current = null;
            router.push('/report' as any);
        }, 140);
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
                        clearWorkspaceDraft();
                        setClipboardText('');
                        setIsWhatsAppModalVisible(false);
                        setIsOcrLoading(false);
                        setOcrProgressText('');
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    },
                },
            ]
        );
    }, [clearWorkspaceDraft, t]);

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

                    {sharedImportNotice && sharedImportNotice.status !== 'processing' && (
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
                                            {t(
                                                sharedImportNotice.status === 'ready'
                                                    ? 'uploadWs.shareImport.readyDesc'
                                                    : 'uploadWs.shareImport.unreadableDesc',
                                                { fileName: sharedImportNotice.fileName }
                                            )}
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
                                    <Text
                                        style={[styles.platformChipText, platform === p.key && { color: '#fff' }]}
                                        numberOfLines={1}
                                    >
                                        {t(p.labelKey)}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(120).duration(580)}>
                        <GlassCard style={styles.relationshipTypeCard}>
                            <Text style={styles.sectionTitle}>{t('uploadWs.relationship.title')}</Text>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.relationshipTypeRow}
                            >
                                {relationshipTypeKeys.map((item) => {
                                    const isActive = activeRelationshipType === item.key;
                                    return (
                                        <TouchableOpacity
                                            key={item.key}
                                            style={[styles.relationshipChip, isActive && styles.relationshipChipActive]}
                                            onPress={() => {
                                                if (
                                                    selectedRelationshipProfile &&
                                                    selectedRelationshipProfile.relationshipType !== item.key
                                                ) {
                                                    setSelectedProfile(null);
                                                }
                                                setSelectedRelationshipType(item.key);
                                                void trackEvent('relationship_type_selected', {
                                                    relationshipType: item.key,
                                                });
                                            }}
                                        >
                                            <Ionicons name={item.icon} size={15} color={isActive ? '#FFB4E8' : '#B1A8D9'} />
                                            <Text style={[styles.relationshipChipText, isActive && styles.relationshipChipTextActive]}>
                                                {t(item.labelKey)}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                        </GlassCard>
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(140).duration(600)}>
                        <GlassCard style={styles.profilePickerCard}>
                            <Text style={styles.sectionTitle}>{t('uploadWs.profile.title')}</Text>
                            {typeScopedProfiles.length ? (
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.profilePickerRow}
                                >
                                    {typeScopedProfiles.slice(0, 6).map((profile) => {
                                        const isActive = profile.id === selectedProfileId;
                                        return (
                                            <TouchableOpacity
                                                key={profile.id}
                                                style={[styles.profileChip, isActive && styles.profileChipActive]}
                                                onPress={() => {
                                                    setSelectedProfile(profile.id);
                                                    setSelectedRelationshipType(profile.relationshipType);
                                                    void trackEvent('profile_selected_or_created', {
                                                        action: 'selected',
                                                        profileId: profile.id,
                                                        relationshipType: profile.relationshipType,
                                                    });
                                                }}
                                            >
                                                <Text style={[styles.profileChipText, isActive && styles.profileChipTextActive]} numberOfLines={1}>
                                                    {profile.name}
                                                </Text>
                                                <Text style={styles.profileChipType}>{t(`relationshipType.${profile.relationshipType}`)}</Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </ScrollView>
                            ) : (
                                <Text style={styles.profileEmptyText}>{t('uploadWs.profile.empty')}</Text>
                            )}

                            <View style={styles.quickProfileRow}>
                                <TextInput
                                    style={styles.quickProfileInput}
                                    placeholder={t('uploadWs.profile.quickPlaceholder')}
                                    placeholderTextColor="rgba(177, 168, 217, 0.6)"
                                    value={quickProfileName}
                                    onChangeText={setQuickProfileName}
                                    maxLength={36}
                                />
                                <TouchableOpacity style={styles.quickProfileButton} onPress={handleCreateQuickProfile}>
                                    <Ionicons name="add" size={16} color="#FFB4E8" />
                                    <Text style={styles.quickProfileButtonText}>{t('uploadWs.profile.quickAdd')}</Text>
                                </TouchableOpacity>
                            </View>
                        </GlassCard>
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
                                placeholder={t('uploadWs.input.placeholder.rel')}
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
                                <Text style={styles.charCount}>{t('uploadWs.input.chars', { count: conversationText.length })}</Text>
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

                            {showConversationValidator && conversationSummary && (
                                <View style={styles.validatorCard}>
                                    <View style={styles.validatorHeader}>
                                        <View style={styles.validatorTitleWrap}>
                                            <Ionicons name="checkmark-done-outline" size={16} color="#7CE3D1" />
                                            <Text style={styles.validatorTitle}>{t('uploadWs.validator.title')}</Text>
                                        </View>
                                    </View>
                                    <Text style={styles.validatorMeta}>
                                        {t('uploadWs.validator.meta', {
                                            you: conversationSummary.youCount,
                                            them: conversationSummary.themCount,
                                            unknown: conversationSummary.unknownCount,
                                        })}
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

                            {showParticipantCard && participantInference && (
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
                                    setOcrProgressText(t('uploadWs.ocr.progress.loading', { count: imageUris.length }));
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

                                    const existingText = previousText.trim();

                                    const ocrResults = await extractConversationsFromImages(
                                        imageUris,
                                        {
                                            platform,
                                            userName: userName.trim() || undefined,
                                            otherPartyName: otherPartyName.trim() || undefined,
                                        },
                                        (current, total) => {
                                            setOcrProgressText(t('uploadWs.ocr.progress.context', { current, total }));
                                        }
                                    );

                                    const ocrText = ocrResults
                                        .map((result, index) => `--- Ekran ${index + 1} ---\n${result.text.trim()}`)
                                        .join('\n\n');

                                    const merged = existingText && ocrText
                                        ? `${existingText}\n\n${ocrText}`
                                        : (ocrText || existingText);
                                    setConversationText(merged);

                                    const detectedName = detectOtherPartyNameFromOcrText(ocrText);
                                    if (detectedName) {
                                        setOtherPartyName(detectedName);
                                    } else if (otherPartyName.trim()) {
                                        setOtherPartyName('');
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
                                            ? t('uploadWs.ocr.premium', { max: PREMIUM_MAX_SCREENSHOTS })
                                            : t('uploadWs.ocr.free', { free: FREE_MAX_SCREENSHOTS, premium: PREMIUM_MAX_SCREENSHOTS })}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color="rgba(177, 168, 217, 0.4)" />
                        </TouchableOpacity>
                    </Animated.View>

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
                            loading={isLaunchingAnalysis}
                            loadingLabel={t('uploadWs.btn.preparing')}
                            onPress={handleAnalyze}
                            disabled={!canAnalyze}
                            fullWidth
                        />
                        {!canAnalyze && (
                            <Text style={styles.requirementText}>{t('uploadWs.requirements.short')}</Text>
                        )}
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

            <WhatsAppGuideModal
                visible={isWhatsAppModalVisible && !showShareImportOverlay}
                onClose={() => setIsWhatsAppModalVisible(false)}
                onTextExtracted={(text) => {
                    const existingText = conversationText.trim();
                    const mergedText = existingText ? `${existingText}\n\n${text}` : text;
                    setConversationText(mergedText.trim());
                }}
            />

            <ScanningOverlay
                isActive={isOcrLoading || showShareImportOverlay || isLaunchingAnalysis}
                text={
                    showShareImportOverlay
                        ? undefined
                        : isLaunchingAnalysis
                            ? t('uploadWs.btn.preparing')
                            : ocrProgressText
                }
                variant={showShareImportOverlay ? 'share_import' : isLaunchingAnalysis ? 'analysis' : 'ocr'}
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
        flexWrap: 'nowrap',
        justifyContent: 'space-between',
        gap: 8,
        marginBottom: 20,
    },
    platformChip: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 10,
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
        fontSize: 12,
        fontWeight: '500',
        textAlign: 'center',
    },
    relationshipTypeCard: {
        marginBottom: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderColor: 'rgba(255, 111, 199, 0.18)',
        gap: 8,
    },
    relationshipTypeRow: {
        flexDirection: 'row',
        flexWrap: 'nowrap',
        gap: 8,
        paddingRight: 4,
    },
    relationshipChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 11,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.2)',
        backgroundColor: 'rgba(26, 17, 74, 0.35)',
    },
    relationshipChipActive: {
        borderColor: 'rgba(255, 111, 199, 0.5)',
        backgroundColor: 'rgba(255, 111, 199, 0.16)',
    },
    relationshipChipText: {
        color: '#B1A8D9',
        fontSize: 12,
        fontWeight: '700',
    },
    relationshipChipTextActive: {
        color: '#FFE6F6',
    },
    profilePickerCard: {
        marginBottom: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderColor: 'rgba(201, 157, 255, 0.2)',
        gap: 8,
    },
    profilePickerRow: {
        flexDirection: 'row',
        flexWrap: 'nowrap',
        gap: 8,
        paddingRight: 4,
    },
    profileChip: {
        width: 130,
        paddingHorizontal: 11,
        paddingVertical: 9,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.2)',
        backgroundColor: 'rgba(26, 17, 74, 0.3)',
        gap: 2,
    },
    profileChipActive: {
        borderColor: 'rgba(0, 240, 255, 0.45)',
        backgroundColor: 'rgba(0, 240, 255, 0.14)',
    },
    profileChipText: {
        color: '#EDE7FF',
        fontSize: 13,
        fontWeight: '700',
    },
    profileChipTextActive: {
        color: '#D8FAFF',
    },
    profileChipType: {
        color: '#B1A8D9',
        fontSize: 10,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    profileEmptyText: {
        color: '#8CA0BA',
        fontSize: 12,
        lineHeight: 18,
    },
    quickProfileRow: {
        marginTop: 2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    quickProfileInput: {
        flex: 1,
        height: 38,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.18)',
        backgroundColor: 'rgba(8, 4, 20, 0.46)',
        color: '#FFFFFF',
        paddingHorizontal: 12,
        fontSize: 13,
    },
    quickProfileButton: {
        height: 38,
        paddingHorizontal: 11,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 111, 199, 0.3)',
        backgroundColor: 'rgba(255, 111, 199, 0.12)',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    quickProfileButtonText: {
        color: '#FFD4EF',
        fontSize: 12,
        fontWeight: '700',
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
    requirementText: {
        marginTop: 10,
        color: '#FFD166',
        fontSize: 12,
        textAlign: 'center',
        opacity: 0.92,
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
