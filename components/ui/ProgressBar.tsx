import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';

interface ProgressBarProps {
    label: string;
    value: number;
    color: string;
    icon: keyof typeof Ionicons.glyphMap;
    maxValue?: number;
}

export const ProgressBar = ({
    label,
    value,
    color,
    icon,
    maxValue = 100,
}: ProgressBarProps) => {
    const animatedWidth = useSharedValue(0);

    useEffect(() => {
        animatedWidth.value = withTiming((value / maxValue) * 100, {
            duration: 1200,
            easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        });
    }, [animatedWidth, maxValue, value]);

    const barStyle = useAnimatedStyle(() => ({
        width: `${animatedWidth.value}%`,
    }));

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <View style={styles.labelRow}>
                    <Ionicons name={icon} size={18} color={color} />
                    <Text style={styles.label}>{label}</Text>
                </View>
                <Text style={[styles.value, { color }]}>%{value}</Text>
            </View>
            <View style={styles.trackContainer}>
                <View style={styles.track}>
                    <Animated.View
                        style={[
                            styles.fill,
                            barStyle,
                            {
                                backgroundColor: color,
                                shadowColor: color,
                            },
                        ]}
                    />
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: 8,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    label: {
        color: '#E0AAFF',
        fontSize: 15,
        fontWeight: '500',
    },
    value: {
        fontSize: 18,
        fontWeight: '700',
    },
    trackContainer: {
        height: 8,
        justifyContent: 'center',
    },
    track: {
        height: 6,
        backgroundColor: 'rgba(157, 78, 221, 0.15)',
        borderRadius: 3,
        overflow: 'hidden',
    },
    fill: {
        height: '100%',
        borderRadius: 3,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 6,
    },
});
