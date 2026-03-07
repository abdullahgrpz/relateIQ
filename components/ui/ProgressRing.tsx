import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedProps,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ProgressRingProps {
    percentage: number;
    radius?: number;
    strokeWidth?: number;
    color: string;
    label?: string;
    sublabel?: string;
    delay?: number;
}

export const ProgressRing = ({
    percentage,
    radius = 55,
    strokeWidth = 6,
    color,
    label,
    sublabel,
    delay = 0,
}: ProgressRingProps) => {
    const animatedPercentage = useSharedValue(0);
    const circumference = 2 * Math.PI * radius;
    const size = (radius + strokeWidth) * 2;

    useEffect(() => {
        animatedPercentage.value = withTiming(percentage, {
            duration: 1500,
            easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        });
    }, [animatedPercentage, percentage]);

    const animatedProps = useAnimatedProps(() => {
        const strokeDashoffset =
            circumference - (circumference * animatedPercentage.value) / 100;
        return {
            strokeDashoffset,
        };
    });

    return (
        <View style={[styles.container, { width: size, height: size }]}>
            <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                {/* Background Track */}
                <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="rgba(157, 78, 221, 0.15)"
                    strokeWidth={strokeWidth}
                    fill="transparent"
                />
                {/* Animated Progress */}
                <AnimatedCircle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={color}
                    strokeWidth={strokeWidth}
                    fill="transparent"
                    strokeDasharray={circumference}
                    animatedProps={animatedProps}
                    strokeLinecap="round"
                    rotation="-90"
                    origin={`${size / 2}, ${size / 2}`}
                />
                {/* Inner Glow Circle */}
                <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius - strokeWidth - 4}
                    stroke={color}
                    strokeWidth={1}
                    fill="transparent"
                    opacity={0.15}
                />
            </Svg>
            <View style={[styles.labelContainer, { width: size, height: size }]}>
                <Text style={[styles.percentageText, { color }]}>%{percentage}</Text>
                {label && <Text style={styles.label}>{label}</Text>}
                {sublabel && <Text style={[styles.sublabel, { color }]}>{sublabel}</Text>}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
    },
    labelContainer: {
        position: 'absolute',
        alignItems: 'center',
        justifyContent: 'center',
    },
    percentageText: {
        fontSize: 28,
        fontWeight: '800',
    },
    label: {
        color: '#B1A8D9',
        fontSize: 11,
        fontWeight: '600',
        letterSpacing: 1,
        marginTop: 2,
    },
    sublabel: {
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.5,
        marginTop: 2,
    },
});
