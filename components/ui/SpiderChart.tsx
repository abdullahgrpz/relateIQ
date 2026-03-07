import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
    Easing,
    interpolate,
    type SharedValue,
    useAnimatedProps,
    useSharedValue,
    withTiming
} from 'react-native-reanimated';
import Svg, { Circle, Line, Polygon, Text as SvgText } from 'react-native-svg';

const AnimatedPolygon = Animated.createAnimatedComponent(Polygon);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface SpiderChartDotProps {
    angle: number;
    center: number;
    color: string;
    progress: SharedValue<number>;
    radius: number;
    value: number;
}

function SpiderChartDot({ angle, center, color, progress, radius, value }: SpiderChartDotProps) {
    const animatedDotProps = useAnimatedProps(() => {
        const currentVal = interpolate(progress.value, [0, 1], [0, value]);
        const dist = (currentVal / 100) * radius;
        const x = center + dist * Math.cos(angle);
        const y = center + dist * Math.sin(angle);
        return { cx: x, cy: y };
    });

    return (
        <AnimatedCircle
            animatedProps={animatedDotProps}
            r="4"
            fill="#080414"
            stroke={color}
            strokeWidth="2"
        />
    );
}

export interface SpiderChartData {
    label: string;
    value: number; // 0 to 100
    color?: string;
}

interface SpiderChartProps {
    data: SpiderChartData[];
    size?: number;
    color?: string;
}

export function SpiderChart({ data, size = 280, color = '#00F0FF' }: SpiderChartProps) {
    const center = size / 2;
    const radius = (size / 2) * 0.7; // leave room for labels
    const pointsCount = data.length;
    const angleStep = (Math.PI * 2) / pointsCount;

    const progress = useSharedValue(0);

    useEffect(() => {
        progress.value = withTiming(1, { duration: 1500, easing: Easing.out(Easing.exp) });
    }, [progress]);

    // Calculate background mesh (grid) lines and polygons (100%, 75%, 50%, 25%)
    const gridPolygons = [1, 0.75, 0.5, 0.25].map((scale) => {
        const points = data.map((_, i) => {
            const angle = i * angleStep - Math.PI / 2;
            const x = center + radius * scale * Math.cos(angle);
            const y = center + radius * scale * Math.sin(angle);
            return `${x},${y}`;
        });
        return points.join(' ');
    });

    const axisLines = data.map((_, i) => {
        const angle = i * angleStep - Math.PI / 2;
        const x = center + radius * Math.cos(angle);
        const y = center + radius * Math.sin(angle);
        return { x1: center, y1: center, x2: x, y2: y };
    });

    const labelCoords = data.map((d, i) => {
        const angle = i * angleStep - Math.PI / 2;
        const labelRadius = radius * 1.25;
        const x = center + labelRadius * Math.cos(angle);
        const y = center + labelRadius * Math.sin(angle);
        return { x, y, label: d.label, val: d.value };
    });

    const animatedPolygonProps = useAnimatedProps(() => {
        const points = data.map((d, i) => {
            const angle = i * angleStep - Math.PI / 2;
            // animate value from 0 to actual value
            const currentVal = interpolate(progress.value, [0, 1], [0, d.value]);
            const dist = (currentVal / 100) * radius;
            const x = center + dist * Math.cos(angle);
            const y = center + dist * Math.sin(angle);
            return `${x},${y}`;
        });
        return { points: points.join(' ') };
    });

    return (
        <View style={[styles.container, { width: size, height: size }]}>
            <Svg width={size} height={size}>
                {/* Background Grid Polygons */}
                {gridPolygons.map((points, i) => (
                    <Polygon
                        key={`grid-${i}`}
                        points={points}
                        stroke="rgba(177, 168, 217, 0.15)"
                        strokeWidth="1"
                        fill={i % 2 === 0 ? 'rgba(26, 17, 74, 0.2)' : 'rgba(26, 17, 74, 0.1)'}
                    />
                ))}

                {/* Axes */}
                {axisLines.map((line, i) => (
                    <Line
                        key={`axis-${i}`}
                        x1={line.x1}
                        y1={line.y1}
                        x2={line.x2}
                        y2={line.y2}
                        stroke="rgba(177, 168, 217, 0.15)"
                        strokeWidth="1"
                        strokeDasharray="4,4"
                    />
                ))}

                {/* Data Polygon */}
                <AnimatedPolygon
                    animatedProps={animatedPolygonProps}
                    fill={`${color}40`}
                    stroke={color}
                    strokeWidth="2"
                />

                {/* Data Points (Dots on the edges of the shape) */}
                {data.map((d, i) => {
                    const angle = i * angleStep - Math.PI / 2;
                    return (
                        <SpiderChartDot
                            key={`dot-${i}`}
                            angle={angle}
                            center={center}
                            color={color}
                            progress={progress}
                            radius={radius}
                            value={d.value}
                        />
                    );
                })}

                {/* Labels */}
                {labelCoords.map((coord, i) => (
                    <SvgText
                        key={`label-${i}`}
                        x={coord.x}
                        y={coord.y - 6} // offset for double line
                        fill="#fff"
                        fontSize="11"
                        fontWeight="bold"
                        textAnchor="middle"
                        alignmentBaseline="middle"
                    >
                        {coord.label}
                    </SvgText>
                ))}
                {labelCoords.map((coord, i) => (
                    <SvgText
                        key={`val-${i}`}
                        x={coord.x}
                        y={coord.y + 8}
                        fill={color}
                        fontSize="12"
                        fontWeight="bold"
                        textAnchor="middle"
                        alignmentBaseline="middle"
                    >
                        {coord.val}%
                    </SvgText>
                ))}
            </Svg>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
    },
});
