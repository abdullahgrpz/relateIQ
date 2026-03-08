import { useI18n } from '@/services/i18n';
import { readTextFileFromUri } from '@/services/whatsappImport';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
    Easing,
    FadeIn,
    FadeInDown,
    FadeOut,
    interpolate,
    useAnimatedRef,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming
} from 'react-native-reanimated';

interface Props {
    visible: boolean;
    onClose: () => void;
    onTextExtracted: (text: string) => void;
}

const getSlides = (t: any) => [
    {
        id: 0,
        title: t('waGuide.step1.title'),
        instruction: t('waGuide.step1.desc'),
    },
    {
        id: 1,
        title: t('waGuide.step2.title'),
        instruction: t('waGuide.step2.desc'),
    },
    {
        id: 2,
        title: t('waGuide.step3.title'),
        instruction: t('waGuide.step3.desc'),
    },
    {
        id: 3,
        title: t('waGuide.step4.title'),
        instruction: t('waGuide.step4.desc'),
    },
    {
        id: 4,
        title: t('waGuide.step5.title'),
        instruction: t('waGuide.step5.desc'),
    },
    {
        id: 5,
        title: t('waGuide.step6.title'),
        instruction: t('waGuide.step6.desc'),
    },
];

const HandCursor = ({ style }: { style: any }) => {
    const pulseY = useSharedValue(0);

    useEffect(() => {
        pulseY.value = withRepeat(
            withTiming(1, { duration: 600, easing: Easing.inOut(Easing.ease) }),
            -1,
            true
        );
    }, [pulseY]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [
            { translateY: interpolate(pulseY.value, [0, 1], [0, 8]) },
        ],
    }));

    return (
        <Animated.View style={[
            {
                position: 'absolute',
                zIndex: 100,
                alignItems: 'center',
                justifyContent: 'center',
                width: 48,
                height: 48,
                backgroundColor: 'rgba(255, 182, 193, 0.2)', // Light pink glow
                borderRadius: 24,
            },
            style,
            animatedStyle
        ]}>
            <View style={{
                width: 30,
                height: 30,
                backgroundColor: '#FFB6C1', // Proper cursor pink
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: '#fff',
                shadowColor: '#FF69B4',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.5,
                shadowRadius: 6,
                elevation: 5,
            }}>
                <View style={{ width: 10, height: 10, backgroundColor: '#fff', borderRadius: 5 }} />
            </View>
        </Animated.View>
    );
};

// Simulated WhatsApp UI component
const WhatsAppMockUI = ({ step }: { step: number }) => {
    const { t } = useI18n();
    const scrollViewRef = useAnimatedRef<ScrollView>();

    useEffect(() => {
        if (step === 1) {
            // Animate scrolling down to "Diğer" after a short delay
            setTimeout(() => {
                scrollViewRef.current?.scrollTo({ y: 120, animated: true });
            }, 800);
        }
    }, [scrollViewRef, step]);

    return (
        <View style={styles.mockContainer}>
            {/* Header */}
            <View style={styles.mockHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="arrow-back" size={20} color="#fff" />
                    <View style={styles.mockAvatar}>
                        <Ionicons name="person" size={16} color="rgba(255,255,255,0.7)" />
                    </View>
                    <Text style={styles.mockName}>RelateIQ Hedef</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                    <Ionicons name="videocam" size={20} color="#fff" />
                    <Ionicons name="call" size={18} color="#fff" />
                    <Ionicons name="ellipsis-vertical" size={20} color="#fff" />
                </View>

                {/* Step 0 Hand: Pointing at 3 dots */}
                {step === 0 && <HandCursor style={{ top: 20, right: 0 }} />}
            </View>

            {/* Chat Body */}
            <View style={styles.mockBody}>
                <View style={styles.mockE2EMessage}>
                    <Ionicons name="lock-closed" size={10} color="#FFD700" style={{ marginRight: 6 }} />
                    <Text style={styles.mockE2EText}>
                        {t('waGuide.mock.encryption')}
                    </Text>
                </View>

                <View style={styles.mockDatePill}>
                    <Text style={styles.mockDateText}>{t('waGuide.mock.today')}</Text>
                </View>

                <View style={styles.mockChatBubble}>
                    <Text style={styles.mockBubbleText}>{t('waGuide.mock.msg')}</Text>
                    <Text style={styles.mockBubbleTime}>17:28</Text>
                    <Ionicons name="checkmark-done" size={14} color="#34B7F1" style={{ position: 'absolute', bottom: 4, right: 6 }} />
                </View>

                {/* Menus Overlay */}
                {(step === 1 || step === 2) && (
                    <Animated.View entering={FadeIn.duration(200)} style={styles.mockMenuOverlay}>
                        {step === 1 ? (
                            <View style={[styles.mockMenuBox, { maxHeight: 180 }]}>
                                <ScrollView
                                    ref={scrollViewRef}
                                    showsVerticalScrollIndicator={true}
                                    indicatorStyle="white"
                                >
                                    <Text style={styles.mockMenuItem}>{t('waGuide.menu.viewContact')}</Text>
                                    <Text style={styles.mockMenuItem}>{t('waGuide.menu.media')}</Text>
                                    <Text style={styles.mockMenuItem}>{t('waGuide.menu.search')}</Text>
                                    <Text style={styles.mockMenuItem}>{t('waGuide.menu.mute')}</Text>
                                    <Text style={styles.mockMenuItem}>{t('waGuide.menu.disappearing')}</Text>
                                    <Text style={styles.mockMenuItem}>{t('waGuide.menu.wallpaper')}</Text>
                                    <View style={[styles.mockMenuItemActive, { flexDirection: 'row', justifyContent: 'space-between' }]}>
                                        <Text style={styles.mockMenuItemTextActive}>{t('waGuide.menu.more')}</Text>
                                        <Ionicons name="caret-forward" size={12} color="#fff" />
                                        <HandCursor style={{ right: 20, top: 4 }} />
                                    </View>
                                </ScrollView>
                            </View>
                        ) : (
                            <View style={[styles.mockMenuBox, { top: 60 }]}>
                                <Text style={styles.mockMenuItem}>{t('waGuide.menu.report')}</Text>
                                <Text style={styles.mockMenuItem}>{t('waGuide.menu.block')}</Text>
                                <Text style={styles.mockMenuItem}>{t('waGuide.menu.clearChat')}</Text>
                                <View style={styles.mockMenuItemActive}>
                                    <Text style={styles.mockMenuItemTextActive}>{t('waGuide.menu.export')}</Text>
                                    <HandCursor style={{ left: 100, top: 4 }} />
                                </View>
                                <Text style={styles.mockMenuItem}>{t('waGuide.menu.shortcut')}</Text>
                            </View>
                        )}
                    </Animated.View>
                )}

                {/* Export Dialog Popup Step 3 */}
                {step === 3 && (
                    <Animated.View entering={FadeIn.duration(200)} style={styles.mockDialogOverlay}>
                        <View style={styles.mockDialogBox}>
                            <Text style={styles.mockDialogText}>{t('waGuide.dialog.title')}</Text>
                            <View style={styles.mockDialogActions}>
                                <View style={styles.mockDialogBtn}>
                                    <Text style={styles.mockDialogBtnText}>{t('waGuide.dialog.without')}</Text>
                                    <HandCursor style={{ top: 10, left: 30 }} />
                                </View>
                                <View style={[styles.mockDialogBtn, { borderLeftWidth: 1, borderColor: '#333' }]}>
                                    <Text style={styles.mockDialogBtnText}>{t('waGuide.dialog.include')}</Text>
                                </View>
                            </View>
                        </View>
                    </Animated.View>
                )}

                {step === 4 && (
                    <Animated.View entering={FadeIn.duration(200)} style={styles.mockShareSheetOverlay}>
                        <View style={styles.mockShareSheet}>
                            <View style={styles.mockShareHandle} />
                            <Text style={styles.mockShareTitle}>{t('waGuide.share.title')}</Text>
                            <View style={styles.mockShareApps}>
                                <View style={styles.mockShareApp}>
                                    <View style={[styles.mockShareIcon, { backgroundColor: '#2E2E2E' }]}>
                                        <Ionicons name="document-text-outline" size={22} color="#fff" />
                                    </View>
                                    <Text style={styles.mockShareLabel}>{t('waGuide.share.files')}</Text>
                                </View>
                                <View style={styles.mockShareApp}>
                                    <View style={[styles.mockShareIcon, { backgroundColor: '#2E2E2E' }]}>
                                        <Ionicons name="mail-outline" size={22} color="#fff" />
                                    </View>
                                    <Text style={styles.mockShareLabel}>{t('waGuide.share.mail')}</Text>
                                </View>
                                <View style={styles.mockShareAppActive}>
                                    <View style={[styles.mockShareIcon, { backgroundColor: '#0D0620', borderColor: '#00F0FF', borderWidth: 2 }]}>
                                        <Ionicons name="sparkles" size={22} color="#00F0FF" />
                                    </View>
                                    <Text style={styles.mockShareLabelActive}>RelateIQ</Text>
                                    <HandCursor style={{ top: -6, right: -10 }} />
                                </View>
                            </View>
                        </View>
                    </Animated.View>
                )}

                {step === 5 && (
                    <Animated.View entering={FadeIn.duration(300)} style={[styles.mockDialogOverlay, { backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center' }]}>
                        <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(0, 240, 255, 0.1)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#00F0FF' }}>
                            <Ionicons name="checkmark-done" size={40} color="#00F0FF" />
                        </View>
                    </Animated.View>
                )}
            </View>
        </View>
    );
};


export default function WhatsAppGuideModal({ visible, onClose, onTextExtracted }: Props) {
    const { t } = useI18n();
    const [step, setStep] = useState(0);
    const slides = getSlides(t);

    const handleNext = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (step < slides.length - 1) {
            setStep(step + 1);
        }
    };

    const handlePrev = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (step > 0) {
            setStep(step - 1);
        }
    };

    const handlePickFile = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: 'text/plain',
                copyToCacheDirectory: true,
            });

            if (result.canceled) return;
            if (!result.assets || result.assets.length === 0) return;

            const fileUri = result.assets[0].uri;

            const textContentStr = await readTextFileFromUri(fileUri);
            const importedText = textContentStr.trim();

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            onTextExtracted(importedText);
            onClose();
            setStep(0);
        } catch (error: any) {
            Alert.alert(t('waGuide.error.readTitle'), error?.message || t('waGuide.error.readDesc'));
        }
    };

    const openWhatsApp = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const openCandidate = async (candidate: string, shouldCheck = true) => {
            if (shouldCheck) {
                try {
                    const canOpen = await Linking.canOpenURL(candidate);
                    if (!canOpen) return false;
                } catch {
                    return false;
                }
            }
            try {
                await Linking.openURL(candidate);
                return true;
            } catch {
                return false;
            }
        };

        const appCandidates =
            Platform.OS === 'android'
                ? [
                    { url: 'whatsapp://', check: false },
                    { url: 'whatsapp://app', check: false },
                    { url: 'intent://#Intent;scheme=whatsapp;package=com.whatsapp;end', check: false },
                  ]
                : [
                    { url: 'whatsapp://', check: true },
                    { url: 'whatsapp://app', check: true },
                  ];

        for (const candidate of appCandidates) {
            const opened = await openCandidate(candidate.url, candidate.check);
            if (opened) return;
        }

        const storeCandidates =
            Platform.OS === 'android'
                ? [
                    { url: 'market://details?id=com.whatsapp', check: false },
                    { url: 'https://play.google.com/store/apps/details?id=com.whatsapp', check: false },
                  ]
                : [{ url: 'https://apps.apple.com/app/whatsapp-messenger/id310633997', check: false }];

        for (const candidate of storeCandidates) {
            const opened = await openCandidate(candidate.url, candidate.check);
            if (opened) return;
        }

        Alert.alert(t('waGuide.error.appTitle'), t('waGuide.error.appDesc'));
    };

    if (!visible) return null;

    return (
        <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
            <View style={styles.overlay}>
                <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
                <Animated.View entering={FadeInDown.duration(400).springify()} exiting={FadeOut.duration(300)} style={styles.modalContent}>
                    <LinearGradient
                        colors={['rgba(26, 17, 74, 0.95)', '#080414']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 0, y: 1 }}
                        style={StyleSheet.absoluteFillObject}
                    />

                    <View style={styles.header}>
                        <View style={styles.dragPill} />
                        <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                            <Ionicons name="close" size={24} color="#B1A8D9" />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.carouselContainer}>
                        <View style={styles.brandHero}>
                            <Text style={styles.heroPreTitle}>{t('waGuide.preTitle')}</Text>
                            <Text style={styles.heroTitle}>{t('waGuide.title')}</Text>
                        </View>

                        <Animated.View key={`slide-${step}`} entering={FadeIn.duration(300)} style={styles.slideContent}>
                            <Text style={styles.slideTitle}>{slides[step].title}</Text>

                            <View style={styles.mockUpWrapper}>
                                <WhatsAppMockUI step={step} />
                            </View>

                            <Text style={styles.slideInstruction}>{slides[step].instruction}</Text>
                        </Animated.View>
                    </View>

                    <View style={styles.footer}>
                        <View style={styles.pagination}>
                            {slides.map((_, i) => (
                                <View key={i} style={[styles.dot, step === i && { backgroundColor: '#FFD700', width: 24, opacity: 1 }]} />
                            ))}
                        </View>

                        {step < slides.length - 1 ? (
                            <View style={styles.navButtons}>
                                <TouchableOpacity style={[styles.navBtn, { opacity: step === 0 ? 0 : 1 }]} onPress={handlePrev} disabled={step === 0}>
                                    <Ionicons name="arrow-back" size={20} color="#FFD700" />
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.nextBtn} onPress={handleNext}>
                                    <Text style={styles.nextBtnText}>{t('waGuide.btn.next')}</Text>
                                    <Ionicons name="arrow-forward" size={18} color="#080414" />
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <View style={styles.actionButtons}>
                                <TouchableOpacity style={styles.waBtn} onPress={openWhatsApp}>
                                    <Ionicons name="logo-whatsapp" size={20} color="#fff" />
                                    <Text style={styles.waBtnText}>{t('waGuide.btn.openWa')}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.fileBtn} onPress={handlePickFile}>
                                    <Ionicons name="document-text" size={20} color="#080414" />
                                    <Text style={styles.fileBtnText}>{t('waGuide.btn.selectFile')}</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                        <View style={styles.privacyBanner}>
                            <Ionicons name="shield-checkmark" size={12} color="#00F0FF" />
                            <Text style={styles.privacyText}>{t('waGuide.privacy')}</Text>
                        </View>
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
    },
    modalContent: {
        backgroundColor: '#080414',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        height: '92%',
        overflow: 'hidden',
        borderTopWidth: 1,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.3)',
    },
    header: {
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 20,
        zIndex: 10,
    },
    dragPill: {
        width: 40,
        height: 5,
        backgroundColor: 'rgba(177, 168, 217, 0.3)',
        borderRadius: 3,
        marginBottom: 8,
    },
    closeBtn: {
        position: 'absolute',
        top: 16,
        right: 20,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    carouselContainer: {
        flex: 1,
        paddingHorizontal: 20,
    },
    brandHero: {
        alignItems: 'center',
        marginTop: 5,
        marginBottom: 10,
        paddingVertical: 16,
        backgroundColor: 'rgba(255, 215, 0, 0.1)',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.2)',
    },
    heroPreTitle: {
        color: 'rgba(255, 215, 0, 0.8)',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 2,
        marginBottom: 4,
    },
    heroTitle: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '600',
        textAlign: 'center',
    },
    slideContent: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'flex-start',
    },
    slideTitle: {
        color: '#fff',
        fontSize: 20,
        fontWeight: '700',
        textAlign: 'center',
        marginBottom: 16,
    },
    mockUpWrapper: {
        width: '100%',
        height: 280,
        backgroundColor: '#000',
        borderRadius: 24,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: '#333',
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.8,
        shadowRadius: 15,
        elevation: 10,
    },
    slideInstruction: {
        color: '#B1A8D9',
        fontSize: 14,
        lineHeight: 22,
        textAlign: 'center',
        paddingHorizontal: 10,
    },

    // --- Mock UI Styles ---
    mockContainer: {
        flex: 1,
        backgroundColor: '#0d1418', // WhatsApp dark background
    },
    mockHeader: {
        height: 55,
        backgroundColor: '#1f2c34',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
        zIndex: 10,
    },
    mockAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#667781',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 4,
        marginRight: 10,
    },
    mockName: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '500',
    },
    mockBody: {
        flex: 1,
        paddingTop: 16,
        paddingHorizontal: 12,
        // Dotted background effect
        backgroundColor: '#0b141a',
    },
    mockE2EMessage: {
        backgroundColor: '#182229',
        borderRadius: 8,
        padding: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'center',
        marginBottom: 16,
        maxWidth: '96%',
    },
    mockE2EText: {
        color: '#FFD700',
        fontSize: 9,
        textAlign: 'center',
        lineHeight: 12,
        flex: 1,
    },
    mockDatePill: {
        backgroundColor: '#182229',
        borderRadius: 6,
        paddingVertical: 4,
        paddingHorizontal: 10,
        alignSelf: 'center',
        marginBottom: 16,
    },
    mockDateText: {
        color: '#8696a0',
        fontSize: 10,
    },
    mockChatBubble: {
        backgroundColor: '#005c4b', // Sent bubble dark green
        borderRadius: 12,
        borderTopRightRadius: 0,
        padding: 8,
        paddingRight: 32,
        paddingBottom: 20,
        maxWidth: '80%',
        alignSelf: 'flex-end',
        position: 'relative',
    },
    mockBubbleText: {
        color: '#e9edef',
        fontSize: 14,
        lineHeight: 18,
    },
    mockBubbleTime: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: 9,
        position: 'absolute',
        bottom: 4,
        right: 24,
    },
    mockMenuOverlay: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: 'rgba(0,0,0,0)',
        zIndex: 50,
    },
    mockMenuBox: {
        position: 'absolute',
        top: -6, // overlaps header slightly to fit
        right: 4,
        backgroundColor: '#233138',
        borderRadius: 4,
        paddingVertical: 6,
        width: 180,
        overflow: 'hidden', // to bound scroll view
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
        elevation: 6,
    },
    mockMenuItem: {
        color: '#d1d7db',
        fontSize: 14,
        paddingVertical: 10,
        paddingHorizontal: 16,
    },
    mockMenuItemActive: {
        backgroundColor: 'rgba(255,182,193,0.1)',
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: '#FFB6C1',
    },
    mockMenuItemTextActive: {
        color: '#fff',
        fontSize: 14,
        fontWeight: 'bold',
    },
    mockDialogOverlay: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: 'rgba(0,0,0,0.6)',
        zIndex: 60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mockDialogBox: {
        backgroundColor: '#233138', // WhatsApp dark dialog
        width: '85%',
        borderRadius: 3,
        paddingTop: 16,
    },
    mockDialogText: {
        color: '#d1d7db',
        fontSize: 14,
        lineHeight: 20,
        paddingHorizontal: 20,
        marginBottom: 20,
    },
    mockDialogActions: {
        flexDirection: 'row',
        borderTopWidth: 1,
        borderColor: '#333',
    },
    mockShareSheetOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        justifyContent: 'flex-end',
        padding: 14,
    },
    mockShareSheet: {
        backgroundColor: '#171717',
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 18,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
    },
    mockShareHandle: {
        width: 46,
        height: 5,
        borderRadius: 3,
        backgroundColor: 'rgba(255,255,255,0.22)',
        alignSelf: 'center',
        marginBottom: 12,
    },
    mockShareTitle: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'center',
        marginBottom: 14,
    },
    mockShareApps: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 12,
    },
    mockShareApp: {
        flex: 1,
        alignItems: 'center',
        gap: 8,
    },
    mockShareAppActive: {
        flex: 1,
        alignItems: 'center',
        gap: 8,
    },
    mockShareIcon: {
        width: 58,
        height: 58,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mockShareLabel: {
        color: '#E6E6E6',
        fontSize: 12,
        fontWeight: '600',
        textAlign: 'center',
    },
    mockShareLabelActive: {
        color: '#00F0FF',
        fontSize: 12,
        fontWeight: '800',
        textAlign: 'center',
    },
    mockDialogBtn: {
        flex: 1,
        paddingVertical: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mockDialogBtnText: {
        color: '#00a884', // WhatsApp teal
        fontSize: 14,
        fontWeight: '600',
    },
    // --- End Mock UI Styles ---

    footer: {
        padding: 24,
        paddingBottom: 40,
        backgroundColor: 'rgba(8, 4, 20, 0.8)',
    },
    pagination: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
        marginBottom: 24,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: 'rgba(177, 168, 217, 0.3)',
    },
    navButtons: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    navBtn: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: 'rgba(255, 215, 0, 0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    nextBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFD700',
        paddingVertical: 14,
        paddingHorizontal: 24,
        borderRadius: 25,
        gap: 8,
    },
    nextBtnText: {
        color: '#080414',
        fontSize: 16,
        fontWeight: '700',
    },
    actionButtons: {
        gap: 12,
    },
    waBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#25D366', // WhatsApp color
        paddingVertical: 16,
        borderRadius: 16,
        gap: 10,
    },
    waBtnText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    fileBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#00F0FF',
        paddingVertical: 16,
        borderRadius: 16,
        gap: 10,
    },
    fileBtnText: {
        color: '#080414',
        fontSize: 16,
        fontWeight: '700',
    },
    privacyBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 20,
        gap: 6,
    },
    privacyText: {
        color: 'rgba(177, 168, 217, 0.6)',
        fontSize: 11,
    },
});
