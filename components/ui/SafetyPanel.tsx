import { SafetyIntervention } from '@/utils/safety';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { GlassCard } from './GlassCard';

interface SafetyPanelProps {
    intervention: SafetyIntervention;
}

export function SafetyPanel({ intervention }: SafetyPanelProps) {
    const accent = intervention.severity === 'high' ? '#FF8F8F' : '#F2C879';

    return (
        <GlassCard style={[styles.card, { borderColor: `${accent}35` }]}>
            <View style={styles.header}>
                <View style={[styles.iconWrap, { backgroundColor: `${accent}15` }]}>
                    <Ionicons name="shield-checkmark-outline" size={20} color={accent} />
                </View>
                <View style={styles.headerCopy}>
                    <Text style={styles.title}>{intervention.title}</Text>
                    <Text style={styles.summary}>{intervention.summary}</Text>
                </View>
            </View>

            <View style={styles.actions}>
                {intervention.actions.map((action) => (
                    <View key={action} style={styles.actionRow}>
                        <Ionicons name="checkmark-circle" size={14} color={accent} />
                        <Text style={styles.actionText}>{action}</Text>
                    </View>
                ))}
            </View>
        </GlassCard>
    );
}

const styles = StyleSheet.create({
    card: {
        padding: 18,
        marginBottom: 16,
        backgroundColor: 'rgba(14, 20, 28, 0.96)',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
    },
    iconWrap: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerCopy: {
        flex: 1,
        gap: 4,
    },
    title: {
        color: '#F4F7FB',
        fontSize: 16,
        fontWeight: '700',
    },
    summary: {
        color: '#B9C6D6',
        fontSize: 13,
        lineHeight: 19,
    },
    actions: {
        marginTop: 14,
        gap: 10,
    },
    actionRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    actionText: {
        flex: 1,
        color: '#D7E3ED',
        fontSize: 13,
        lineHeight: 19,
    },
});
