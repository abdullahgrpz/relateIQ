import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface AnalysisLoadingProps {
    progress: number;
}

export const AnalysisLoading = ({ progress }: AnalysisLoadingProps) => {
    const safeProgress = Math.max(0, Math.min(progress, 100));

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#0D0620', '#1A114A', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />

            <View style={styles.card}>
                <View style={styles.iconWrap}>
                    <LinearGradient
                        colors={['rgba(157, 78, 221, 0.24)', 'rgba(0, 240, 255, 0.18)']}
                        style={StyleSheet.absoluteFillObject}
                    />
                    <Ionicons name="analytics" size={34} color="#00F0FF" />
                </View>

                <Text style={styles.title}>AI analiz hazırlanıyor</Text>
                <Text style={styles.subtitle}>Konuşma işleniyor. Sonuç hazır olduğunda rapor otomatik açılacak.</Text>

                <View style={styles.progressHeader}>
                    <Text style={styles.progressLabel}>İlerleme</Text>
                    <Text style={styles.progressPercent}>{Math.round(safeProgress)}%</Text>
                </View>

                <View style={styles.progressTrack}>
                    <LinearGradient
                        colors={['#7C3AED', '#EC4899', '#00F0FF']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[styles.progressFill, { width: `${safeProgress}%` }]}
                    />
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 28,
    },
    card: {
        width: '100%',
        maxWidth: 360,
        borderRadius: 28,
        paddingHorizontal: 24,
        paddingVertical: 28,
        backgroundColor: 'rgba(12, 3, 25, 0.82)',
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.16)',
        alignItems: 'center',
    },
    iconWrap: {
        width: 88,
        height: 88,
        borderRadius: 44,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.24)',
        marginBottom: 18,
    },
    title: {
        color: '#FFFFFF',
        fontSize: 21,
        fontWeight: '800',
        textAlign: 'center',
    },
    subtitle: {
        marginTop: 10,
        color: '#CDB7ED',
        fontSize: 14,
        lineHeight: 21,
        textAlign: 'center',
    },
    progressHeader: {
        width: '100%',
        marginTop: 24,
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    progressLabel: {
        color: '#B1A8D9',
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.6,
        textTransform: 'uppercase',
    },
    progressPercent: {
        color: '#00F0FF',
        fontSize: 15,
        fontWeight: '800',
    },
    progressTrack: {
        width: '100%',
        height: 10,
        borderRadius: 999,
        backgroundColor: 'rgba(157, 78, 221, 0.16)',
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 999,
    },
});
