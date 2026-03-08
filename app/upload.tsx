import { GlassCard } from '@/components/ui/GlassCard';
import { useI18n } from '@/services/i18n';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function UploadModeSelectScreen() {
    const router = useRouter();
    const { t } = useI18n();

    const uploadPaths = [
        {
            icon: 'logo-whatsapp',
            title: t('upload.input.whatsapp.title'),
            desc: t('upload.input.whatsapp.desc'),
        },
        {
            icon: 'image-outline',
            title: t('upload.input.screenshot.title'),
            desc: t('upload.input.screenshot.desc'),
        },
        {
            icon: 'document-text-outline',
            title: t('upload.input.paste.title'),
            desc: t('upload.input.paste.desc'),
        },
    ];

    const openRelationshipFlow = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        router.push('/upload-relationship' as any);
    };

    return (
        <View style={styles.container}>
            <LinearGradient colors={['#090312', '#19082C', '#05020A']} style={StyleSheet.absoluteFillObject} />
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="chevron-back" size={26} color="#F5FBFF" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{t('upload.title')}</Text>
                    <View style={styles.placeholder} />
                </View>

                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <Animated.View entering={FadeInDown.duration(500)}>
                        <GlassCard style={styles.heroCard}>
                            <Text style={styles.eyebrow}>{t('upload.eyebrow')}</Text>
                            <Text style={styles.heroTitle}>{t('upload.heroTitle')}</Text>
                            <Text style={styles.heroDescription}>
                                {t('upload.heroDescription')}
                            </Text>

                            <TouchableOpacity activeOpacity={0.88} style={styles.primaryButton} onPress={openRelationshipFlow}>
                                <LinearGradient colors={['#7C3AED', '#EC4899']} style={StyleSheet.absoluteFillObject} />
                                <Ionicons name="arrow-forward-circle-outline" size={18} color="#FFFFFF" />
                                <Text style={styles.primaryButtonText}>{t('upload.primaryCta')}</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.82}
                                style={styles.secondaryWorkspaceButton}
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    router.push('/crm' as any);
                                }}
                            >
                                <Ionicons name="briefcase-outline" size={18} color="#8CD3FF" />
                                <Text style={styles.secondaryWorkspaceText}>{t('upload.secondaryCta')}</Text>
                            </TouchableOpacity>
                        </GlassCard>
                    </Animated.View>

                    <Animated.View entering={FadeInUp.delay(80).duration(520)} style={styles.section}>
                        <Text style={styles.sectionTitle}>{t('upload.supportedInputs')}</Text>
                        {uploadPaths.map((item, index) => (
                            <TouchableOpacity key={item.title} activeOpacity={0.85} onPress={openRelationshipFlow}>
                                <Animated.View entering={FadeInUp.delay(140 + index * 70).duration(500)}>
                                    <GlassCard style={styles.formatCard}>
                                        <View style={styles.formatIconWrap}>
                                            <Ionicons name={item.icon as any} size={22} color="#C8E8E1" />
                                        </View>
                                        <View style={styles.formatTextWrap}>
                                            <Text style={styles.formatTitle}>{item.title}</Text>
                                            <Text style={styles.formatDesc}>{item.desc}</Text>
                                        </View>
                                        <Ionicons name="chevron-forward" size={18} color="#7B93A5" />
                                    </GlassCard>
                                </Animated.View>
                            </TouchableOpacity>
                        ))}
                    </Animated.View>

                    <Animated.View entering={FadeInUp.delay(220).duration(520)}>
                        <GlassCard style={styles.noteCard}>
                            <View style={styles.noteRow}>
                                <Ionicons name="shield-checkmark-outline" size={18} color="#9FB8FF" />
                                <Text style={styles.noteText}>
                                    {t('upload.note.processing')}
                                </Text>
                            </View>
                            <View style={styles.noteRow}>
                                <Ionicons name="checkmark-done-outline" size={18} color="#9FB8FF" />
                                <Text style={styles.noteText}>
                                    {t('upload.note.correction')}
                                </Text>
                            </View>
                        </GlassCard>
                    </Animated.View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#090312',
    },
    safeArea: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 8,
        paddingBottom: 14,
    },
    backButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.06)',
    },
    headerTitle: {
        color: '#F5FBFF',
        fontSize: 20,
        fontWeight: '700',
    },
    placeholder: {
        width: 36,
    },
    content: {
        paddingHorizontal: 20,
        paddingBottom: 40,
        gap: 18,
    },
    heroCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.88)',
        borderColor: 'rgba(201, 143, 255, 0.16)',
        gap: 14,
    },
    eyebrow: {
        color: '#C79DFF',
        fontSize: 11,
        letterSpacing: 1.5,
        fontWeight: '700',
    },
    heroTitle: {
        color: '#F5FBFF',
        fontSize: 28,
        lineHeight: 34,
        fontWeight: '800',
        letterSpacing: -0.8,
    },
    heroDescription: {
        color: '#D8C8F2',
        fontSize: 14,
        lineHeight: 21,
    },
    primaryButton: {
        marginTop: 6,
        height: 54,
        borderRadius: 18,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '800',
    },
    secondaryWorkspaceButton: {
        marginTop: 8,
        height: 48,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.18)',
        backgroundColor: 'rgba(255,255,255,0.05)',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    secondaryWorkspaceText: {
        color: '#F1D7FF',
        fontSize: 14,
        fontWeight: '700',
    },
    section: {
        gap: 10,
    },
    sectionTitle: {
        color: '#C79DFF',
        fontSize: 11,
        letterSpacing: 1.5,
        fontWeight: '700',
    },
    formatCard: {
        marginTop: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: 'rgba(29, 10, 53, 0.84)',
        borderColor: 'rgba(201, 143, 255, 0.14)',
        padding: 18,
    },
    formatIconWrap: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: 'rgba(255, 112, 211, 0.12)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    formatTextWrap: {
        flex: 1,
        gap: 4,
    },
    formatTitle: {
        color: '#F5FBFF',
        fontSize: 16,
        fontWeight: '700',
    },
    formatDesc: {
        color: '#CDB7ED',
        fontSize: 13,
        lineHeight: 19,
    },
    noteCard: {
        backgroundColor: 'rgba(29, 10, 53, 0.84)',
        borderColor: 'rgba(201, 143, 255, 0.14)',
        gap: 12,
    },
    noteRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    noteText: {
        flex: 1,
        color: '#D8C8F2',
        fontSize: 13,
        lineHeight: 20,
    },
});
