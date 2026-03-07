import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
    Easing,
    interpolate,
    useAnimatedProps,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Path, Stop, LinearGradient as SvgGradient } from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface AnimatedWaveProps {
    color: string;
    height?: number;
    intensity?: number; // 0-100, drives wave amplitude
}

export const AnimatedWave = ({
    color,
    height = 50,
    intensity = 50,
}: AnimatedWaveProps) => {
    const phase = useSharedValue(0);

    useEffect(() => {
        phase.value = withRepeat(
            withTiming(1, { duration: 3000, easing: Easing.linear }),
            -1,
            false
        );
    }, [phase]);

    const width = 300;
    const amplitude = (intensity / 100) * (height * 0.4);
    const midY = height / 2;

    const animatedProps = useAnimatedProps(() => {
        const shift = interpolate(phase.value, [0, 1], [0, width]);

        // Generate a smooth bezier path simulating an EKG-like wave
        const points: string[] = [];
        const segments = 8;
        const segWidth = width / segments;

        points.push(`M ${-shift} ${midY}`);

        for (let i = 0; i < segments * 2; i++) {
            const x = i * segWidth - shift;
            const isPeak = i % 3 === 1;
            const isValley = i % 5 === 2;
            const peakHeight = isPeak ? -amplitude : isValley ? amplitude * 0.6 : 0;

            points.push(
                `Q ${x + segWidth / 2} ${midY + peakHeight} ${x + segWidth} ${midY}`
            );
        }

        return {
            d: points.join(' '),
        };
    });

    return (
        <View style={[styles.container, { height }]}>
            <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
                <Defs>
                    <SvgGradient id="waveGradient" x1="0" y1="0" x2="1" y2="0">
                        <Stop offset="0" stopColor={color} stopOpacity="0.1" />
                        <Stop offset="0.5" stopColor={color} stopOpacity="0.8" />
                        <Stop offset="1" stopColor={color} stopOpacity="0.1" />
                    </SvgGradient>
                </Defs>
                <AnimatedPath
                    animatedProps={animatedProps}
                    stroke="url(#waveGradient)"
                    strokeWidth={2.5}
                    fill="transparent"
                    strokeLinecap="round"
                />
            </Svg>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        overflow: 'hidden',
        borderRadius: 8,
    },
});
