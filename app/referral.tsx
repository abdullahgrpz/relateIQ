import { GlassCard } from '@/components/ui/GlassCard';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const rolloutNotes = [
    'Davet kodu dogrulama akisi backend tarafinda tamamlanmadan bonus verilmez.',
    'Bu buildde paylasimdan premium veya ekstra analiz hakki acilmaz.',
    'Referral ekrani, kapali beta acildiginda ayni route uzerinden yayina alinacak.',
];

export default function ReferralScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#0D0620', '#1A114A', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />
            <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="chevron-back" size={28} color="#fff" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Referral Kapali Beta</Text>
                <View style={{ width: 28 }} />
            </View>

            <Animated.ScrollView
                entering={FadeInDown.duration(500)}
                contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
                showsVerticalScrollIndicator={false}
            >
                <Animated.View entering={FadeInUp.delay(100).duration(600)} style={styles.heroSection}>
                    <View style={styles.iconWrap}>
                        <Ionicons name="git-network-outline" size={34} color="#FFD700" />
                    </View>
                    <Text style={styles.heroTitle}>Davet sistemi bu buildde acik degil</Text>
                    <Text style={styles.heroDesc}>
                        Referral yuzeyi ileride backend dogrulamasi ve abuse kontrolleri tamamlandiginda acilacak.
                        Su an paylasim veya kod kullanimi premium ya da bonus analiz dogurmaz.
                    </Text>
                </Animated.View>

                <Animated.View entering={FadeInUp.delay(200).duration(600)}>
                    <GlassCard style={styles.infoCard}>
                        <Text style={styles.sectionLabel}>NEDEN KAPALI?</Text>
                        {rolloutNotes.map((note) => (
                            <View key={note} style={styles.noteRow}>
                                <Ionicons name="checkmark-circle-outline" size={18} color="#00F0FF" />
                                <Text style={styles.noteText}>{note}</Text>
                            </View>
                        ))}
                    </GlassCard>
                </Animated.View>

                <Animated.View entering={FadeInUp.delay(280).duration(600)}>
                    <GlassCard style={styles.nextCard}>
                        <Text style={styles.sectionLabel}>SONRA NE OLACAK?</Text>
                        <Text style={styles.nextText}>
                            Referral tekrar acildiginda davet kodu, claim sonucu ve bonus haklar yalnizca backend
                            dogrulamasiyla islenecek. Kullanici tarafinda yerel bonus acma akisi olmayacak.
                        </Text>
                    </GlassCard>
                </Animated.View>
            </Animated.ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#080414' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingBottom: 12,
    },
    backBtn: { padding: 4 },
    headerTitle: { color: '#fff', fontSize: 20, fontWeight: '700' },
    content: { paddingHorizontal: 20, gap: 16 },
    heroSection: { alignItems: 'center', marginVertical: 20 },
    iconWrap: {
        width: 84,
        height: 84,
        borderRadius: 42,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 215, 0, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255, 215, 0, 0.18)',
        marginBottom: 16,
    },
    heroTitle: { color: '#fff', fontSize: 26, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
    heroDesc: { color: '#B1A8D9', fontSize: 15, lineHeight: 22, textAlign: 'center' },
    infoCard: { padding: 20, gap: 14 },
    nextCard: { padding: 20, gap: 12 },
    sectionLabel: {
        color: '#FFD700',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.4,
    },
    noteRow: {
        flexDirection: 'row',
        gap: 12,
        alignItems: 'flex-start',
    },
    noteText: {
        flex: 1,
        color: '#E6E1FF',
        fontSize: 14,
        lineHeight: 21,
    },
    nextText: {
        color: '#CFC7F5',
        fontSize: 14,
        lineHeight: 22,
    },
});
