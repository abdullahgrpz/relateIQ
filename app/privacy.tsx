import { GlassCard } from '@/components/ui/GlassCard';
import { isFirebaseConfigured } from '@/services/firebase';
import { buildLocalPrivacyExport, clearCloudMetadata } from '@/services/privacy';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import {
    Alert,
    SafeAreaView,
    ScrollView,
    Share,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

const dataPillars = [
    {
        icon: 'phone-portrait-outline',
        title: 'Telefonda Saklananlar',
        lines: ['Analiz geçmişi', 'Tam raporlar', 'Profil ve notlar', 'Yerel ayarlar ve check-in verileri'],
        accent: '#7CE3D1',
    },
    {
        icon: 'server-outline',
        title: 'İşleme İçin Gönderilenler',
        lines: ['Yap dediğinde konuşma metni', 'OCR için ekran görüntüsü içeriği', 'Transkripsiyon için ses dosyası'],
        accent: '#F78FB3',
    },
    {
        icon: 'cloud-outline',
        title: 'Firebase Metadata',
        lines: ['Anonim kullanıcı kimliği', 'Kota ve premium durumu', 'Cihaz kaydı', 'Toplam analiz/profil sayısı'],
        accent: '#F2C879',
    },
];

export default function PrivacyScreen() {
    const router = useRouter();
    const {
        analysisHistory,
        profiles,
        currentReport,
        isPrivateMode,
        setIsPrivateMode,
        isCloudSyncEnabled,
        setCloudSyncEnabled,
        resetAppState,
    } = useRelateStore();

    const deviceSummary = useMemo(() => ({
        analysisCount: analysisHistory.length,
        profileCount: profiles.length,
        hasCurrentReport: Boolean(currentReport),
    }), [analysisHistory.length, currentReport, profiles.length]);

    const handleExport = async () => {
        try {
            Haptics.selectionAsync();
            const payload = buildLocalPrivacyExport();
            await Share.share({
                title: 'RelateIQ Yerel Veri Dışa Aktarımı',
                message: JSON.stringify(payload, null, 2),
            });
        } catch (error: any) {
            Alert.alert('Dışa Aktarım Başarısız', error?.message ?? 'Veri dışarı aktarılamadı.');
        }
    };

    const handleClearCloud = () => {
        Alert.alert(
            'Bulut Metadata Temizlensin mi?',
            'Önce Metadata Sync kapatılacak, sonra Firestore tarafındaki anonim metadata kaydı silinecek. Sen yeniden açana kadar Firebase tarafına yeni kayıt yazılmayacak.',
            [
                { text: 'İptal', style: 'cancel' },
                {
                    text: 'Temizle',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await clearCloudMetadata();
                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                            Alert.alert(
                                'Temizlendi',
                                'Buluttaki metadata kaydı silindi ve Metadata Sync kapatıldı. Yeniden açana kadar Firebase tarafına yeni metadata yazılmaz.'
                            );
                        } catch (error: any) {
                            Alert.alert('Temizlenemedi', error?.message ?? 'Bulut metadata silinemedi.');
                        }
                    },
                },
            ]
        );
    };

    const handleDeleteAll = () => {
        Alert.alert(
            'Tüm Veriler Silinecek',
            'Telefonundaki analiz geçmişi, profiller ve ayarlar geri dönüşsüz silinecek.',
            [
                { text: 'İptal', style: 'cancel' },
                {
                    text: 'Sil',
                    style: 'destructive',
                    onPress: async () => {
                        await resetAppState();
                        router.replace('/onboarding' as any);
                    },
                },
            ]
        );
    };

    return (
        <View style={styles.container}>
            <LinearGradient colors={['#071018', '#0D1622', '#060B12']} style={StyleSheet.absoluteFillObject} />
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
                        <Ionicons name="chevron-back" size={24} color="#F4F7FB" />
                    </TouchableOpacity>
                    <View style={styles.headerTextWrap}>
                        <Text style={styles.headerTitle}>Privacy Center</Text>
                        <Text style={styles.headerSubtitle}>Verinin nereye gittiğini ve nasıl tutulduğunu kontrol et</Text>
                    </View>
                    <View style={styles.headerSpacer} />
                </View>

                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <GlassCard style={styles.heroCard}>
                        <Text style={styles.heroEyebrow}>LOCAL-FIRST MİMARİ</Text>
                        <Text style={styles.heroTitle}>Kalıcı kullanıcı verisi telefonda tutulur.</Text>
                        <Text style={styles.heroText}>
                            Analiz başlattığında konuşma metni, ekran görüntüsü veya ses dosyası işleme için sunucuya gider. Private Mode yalnızca kalıcı geçmiş yazımını kapatır; Metadata Sync yalnızca Firebase metadata yazımını yönetir.
                        </Text>
                    </GlassCard>

                    <View style={styles.pillarGrid}>
                        {dataPillars.map((pillar) => (
                            <GlassCard key={pillar.title} style={styles.pillarCard}>
                                <View style={[styles.pillarIcon, { backgroundColor: `${pillar.accent}18` }]}>
                                    <Ionicons name={pillar.icon as any} size={20} color={pillar.accent} />
                                </View>
                                <Text style={styles.pillarTitle}>{pillar.title}</Text>
                                {pillar.lines.map((line) => (
                                    <Text key={line} style={styles.pillarLine}>• {line}</Text>
                                ))}
                            </GlassCard>
                        ))}
                    </View>

                    <GlassCard style={styles.statusCard}>
                        <Text style={styles.sectionLabel}>MEVCUT DURUM</Text>
                        <View style={styles.statusGrid}>
                            <View style={styles.statusItem}>
                                <Text style={styles.statusValue}>{deviceSummary.analysisCount}</Text>
                                <Text style={styles.statusText}>Yerel analiz</Text>
                            </View>
                            <View style={styles.statusItem}>
                                <Text style={styles.statusValue}>{deviceSummary.profileCount}</Text>
                                <Text style={styles.statusText}>Yerel profil</Text>
                            </View>
                            <View style={styles.statusItem}>
                                <Text style={styles.statusValue}>{deviceSummary.hasCurrentReport ? 'Var' : 'Yok'}</Text>
                                <Text style={styles.statusText}>Açık rapor</Text>
                            </View>
                        </View>
                        <View style={styles.cloudBadge}>
                            <Ionicons
                                name={isFirebaseConfigured() && isCloudSyncEnabled ? 'cloud-done-outline' : 'cloud-offline-outline'}
                                size={16}
                                color={isFirebaseConfigured() && isCloudSyncEnabled ? '#7CE3D1' : '#F2C879'}
                            />
                            <Text style={styles.cloudBadgeText}>
                                {isFirebaseConfigured()
                                    ? isCloudSyncEnabled
                                        ? 'Firebase metadata sync açık'
                                        : 'Firebase bağlı, metadata sync kapalı'
                                    : 'Firebase bağlı değil'}
                            </Text>
                        </View>
                    </GlassCard>

                    <GlassCard style={styles.toggleCard}>
                        <Text style={styles.sectionLabel}>KONTROLLER</Text>

                        <View style={styles.toggleRow}>
                            <View style={styles.toggleCopy}>
                                <Text style={styles.toggleTitle}>Private Mode</Text>
                                <Text style={styles.toggleDesc}>Yeni analizler kalıcı geçmişe yazılmaz. İçerik analiz için yine sunucuya gönderilir.</Text>
                            </View>
                            <Switch
                                value={isPrivateMode}
                                onValueChange={setIsPrivateMode}
                                trackColor={{ false: 'rgba(177, 168, 217, 0.15)', true: 'rgba(124, 227, 209, 0.38)' }}
                                thumbColor={isPrivateMode ? '#7CE3D1' : '#D9E4EF'}
                            />
                        </View>

                        <View style={styles.toggleDivider} />

                        <View style={styles.toggleRow}>
                            <View style={styles.toggleCopy}>
                                <Text style={styles.toggleTitle}>Metadata Sync</Text>
                                <Text style={styles.toggleDesc}>Yalnızca Firebase üzerindeki operasyonel metadata yazımını açıp kapatır. Analiz işleme akışını değiştirmez.</Text>
                            </View>
                            <Switch
                                value={isCloudSyncEnabled}
                                onValueChange={setCloudSyncEnabled}
                                trackColor={{ false: 'rgba(177, 168, 217, 0.15)', true: 'rgba(124, 227, 209, 0.38)' }}
                                thumbColor={isCloudSyncEnabled ? '#7CE3D1' : '#D9E4EF'}
                            />
                        </View>
                    </GlassCard>

                    <View style={styles.actions}>
                        <TouchableOpacity style={styles.primaryAction} onPress={handleExport}>
                            <Ionicons name="download-outline" size={18} color="#08111B" />
                            <Text style={styles.primaryActionText}>Yerel Veriyi Dışa Aktar</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.secondaryAction} onPress={handleClearCloud}>
                            <Ionicons name="cloud-offline-outline" size={18} color="#F2C879" />
                            <Text style={styles.secondaryActionText}>Bulut Metadata Kaydını Temizle</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.dangerAction} onPress={handleDeleteAll}>
                            <Ionicons name="trash-outline" size={18} color="#FF8F8F" />
                            <Text style={styles.dangerActionText}>Telefondaki Tüm Verileri Sil</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#060B12',
    },
    safeArea: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 8,
        paddingBottom: 14,
        gap: 14,
    },
    headerBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    headerTextWrap: {
        flex: 1,
        gap: 2,
    },
    headerTitle: {
        color: '#F4F7FB',
        fontSize: 20,
        fontWeight: '700',
    },
    headerSubtitle: {
        color: '#8CA0BA',
        fontSize: 12,
        lineHeight: 17,
    },
    headerSpacer: {
        width: 36,
    },
    content: {
        paddingHorizontal: 20,
        paddingBottom: 40,
        gap: 16,
    },
    heroCard: {
        backgroundColor: 'rgba(8, 19, 28, 0.96)',
        borderColor: 'rgba(124, 227, 209, 0.18)',
        padding: 20,
        gap: 8,
    },
    heroEyebrow: {
        color: '#7CE3D1',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.1,
    },
    heroTitle: {
        color: '#F4F7FB',
        fontSize: 21,
        lineHeight: 29,
        fontWeight: '800',
    },
    heroText: {
        color: '#B9C6D6',
        fontSize: 13,
        lineHeight: 20,
    },
    pillarGrid: {
        gap: 12,
    },
    pillarCard: {
        backgroundColor: 'rgba(10, 20, 30, 0.95)',
        borderColor: 'rgba(177, 168, 217, 0.12)',
        padding: 18,
        gap: 6,
    },
    pillarIcon: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    pillarTitle: {
        color: '#F4F7FB',
        fontSize: 16,
        fontWeight: '700',
    },
    pillarLine: {
        color: '#B9C6D6',
        fontSize: 13,
        lineHeight: 19,
    },
    statusCard: {
        backgroundColor: 'rgba(10, 20, 30, 0.95)',
        borderColor: 'rgba(177, 168, 217, 0.12)',
        padding: 18,
        gap: 14,
    },
    sectionLabel: {
        color: '#8CA0BA',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.1,
    },
    statusGrid: {
        flexDirection: 'row',
        gap: 10,
    },
    statusItem: {
        flex: 1,
        borderRadius: 16,
        paddingVertical: 16,
        paddingHorizontal: 12,
        backgroundColor: 'rgba(17, 34, 48, 0.94)',
        alignItems: 'center',
        gap: 4,
    },
    statusValue: {
        color: '#F4F7FB',
        fontSize: 20,
        fontWeight: '800',
    },
    statusText: {
        color: '#8CA0BA',
        fontSize: 11,
        textAlign: 'center',
    },
    cloudBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 14,
        backgroundColor: 'rgba(17, 34, 48, 0.94)',
    },
    cloudBadgeText: {
        color: '#D4E3EE',
        fontSize: 12,
        fontWeight: '600',
    },
    toggleCard: {
        backgroundColor: 'rgba(10, 20, 30, 0.95)',
        borderColor: 'rgba(177, 168, 217, 0.12)',
        padding: 18,
        gap: 12,
    },
    toggleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    toggleCopy: {
        flex: 1,
        gap: 4,
    },
    toggleTitle: {
        color: '#F4F7FB',
        fontSize: 15,
        fontWeight: '700',
    },
    toggleDesc: {
        color: '#8CA0BA',
        fontSize: 12,
        lineHeight: 18,
    },
    toggleDivider: {
        height: 1,
        backgroundColor: 'rgba(177, 168, 217, 0.08)',
    },
    actions: {
        gap: 12,
        paddingBottom: 12,
    },
    primaryAction: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 52,
        borderRadius: 18,
        backgroundColor: '#7CE3D1',
    },
    primaryActionText: {
        color: '#08111B',
        fontSize: 14,
        fontWeight: '800',
    },
    secondaryAction: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 50,
        borderRadius: 18,
        backgroundColor: 'rgba(17, 34, 48, 0.94)',
        borderWidth: 1,
        borderColor: 'rgba(242, 200, 121, 0.2)',
    },
    secondaryActionText: {
        color: '#F2C879',
        fontSize: 14,
        fontWeight: '700',
    },
    dangerAction: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 50,
        borderRadius: 18,
        backgroundColor: 'rgba(255, 143, 143, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 143, 143, 0.18)',
    },
    dangerActionText: {
        color: '#FF8F8F',
        fontSize: 14,
        fontWeight: '700',
    },
});
