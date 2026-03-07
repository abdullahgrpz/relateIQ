import { AnalysisReport } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
    Easing,
    FadeInDown,
    interpolate,
    type SharedValue,
    useAnimatedProps,
    useSharedValue,
    withTiming
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, Stop, LinearGradient as SvgLinearGradient, Text as SvgText } from 'react-native-svg';
import { GlassCard } from './GlassCard';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface TimelineDataPointProps {
    chartHeight: number;
    chartWidth: number;
    createdAt: string;
    index: number;
    padding: number;
    progress: SharedValue<number>;
    reportsLength: number;
    riskScore: number;
}

function TimelineDataPoint({
    chartHeight,
    chartWidth,
    createdAt,
    index,
    padding,
    progress,
    reportsLength,
    riskScore,
}: TimelineDataPointProps) {
    const stepX = (chartWidth - padding * 2) / Math.max(1, reportsLength - 1);
    const x = reportsLength === 1 ? chartWidth / 2 : padding + index * stepX;

    const animatedDotProps = useAnimatedProps(() => {
        const targetY = chartHeight - padding - (riskScore / 100) * (chartHeight - padding * 2);
        const startY = chartHeight - padding;
        const currentY = interpolate(progress.value, [0, 1], [startY, targetY]);
        return { cy: currentY, cx: x };
    });

    return (
        <>
            <AnimatedCircle
                animatedProps={animatedDotProps}
                r="6"
                fill="#080414"
                stroke={riskScore > 70 ? '#FF007F' : riskScore > 40 ? '#FF9900' : '#00F0FF'}
                strokeWidth="3"
            />
            <SvgText
                x={x}
                y={chartHeight - 10}
                fill="#B1A8D9"
                fontSize="10"
                textAnchor="middle"
                opacity={0.7}
            >
                {new Date(createdAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
            </SvgText>
        </>
    );
}

interface TimelineVisualizerProps {
    partyName: string;
    reports: AnalysisReport[];
    onClose: () => void;
}

export function TimelineVisualizer({ partyName, reports, onClose }: TimelineVisualizerProps) {
    const screenWidth = Dimensions.get('window').width;
    const chartWidth = Math.max(screenWidth - 40, reports.length * 80);
    const chartHeight = 220;
    const padding = 30;

    const sortedReports = useMemo(() => {
        return [...reports].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }, [reports]);

    const progress = useSharedValue(0);

    useEffect(() => {
        progress.value = withTiming(1, { duration: 1500, easing: Easing.out(Easing.exp) });
    }, [progress]);

    const animatedPathProps = useAnimatedProps(() => {
        // We draw the full path but animate its stroke-dashoffset or just draw it normally if standard.
        // Actually, animating a generic path from 0 to actual values requires complex morphing.
        // We will animate the vertical position instead for simplicity.
        const stepX = (chartWidth - padding * 2) / Math.max(1, sortedReports.length - 1);
        let d = '';

        sortedReports.forEach((r, i) => {
            const targetY = chartHeight - padding - (r.riskScore / 100) * (chartHeight - padding * 2);
            const startY = chartHeight - padding; // start from bottom
            const currentY = interpolate(progress.value, [0, 1], [startY, targetY]);
            const x = padding + i * stepX;

            if (i === 0) {
                d += `M ${x},${currentY}`;
            } else {
                const prevTargetY = chartHeight - padding - (sortedReports[i - 1].riskScore / 100) * (chartHeight - padding * 2);
                const prevCurrentY = interpolate(progress.value, [0, 1], [startY, prevTargetY]);
                const prevX = padding + (i - 1) * stepX;

                const cp1x = prevX + stepX / 2;
                const cp1y = prevCurrentY;
                const cp2x = x - stepX / 2;
                const cp2y = currentY;

                d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${x},${currentY}`;
            }
        });

        // Handle single report case
        if (sortedReports.length === 1) {
            const targetY = chartHeight - padding - (sortedReports[0].riskScore / 100) * (chartHeight - padding * 2);
            const startY = chartHeight - padding;
            const currentY = interpolate(progress.value, [0, 1], [startY, targetY]);
            d = `M ${padding},${currentY} L ${chartWidth - padding},${currentY}`;
        }

        return { d };
    });

    const getTrendAnalysis = () => {
        if (sortedReports.length < 2) return { status: 'Yetersiz Veri', color: '#B1A8D9', desc: 'Daha fazla analiz yapmalısın.' };
        const first = sortedReports[0].riskScore;
        const last = sortedReports[sortedReports.length - 1].riskScore;
        const diff = last - first;

        if (diff > 15) return { status: 'Kırmızı Alarm 🚨', color: '#FF007F', desc: 'İlişki giderek daha toksik bir hale bürünüyor. Radikal adımlar atmalısın.' };
        if (diff < -15) return { status: 'İyileşme Var 🌟', color: '#00F0FF', desc: 'İlişkideki toksisite ve gerginlik azalıyor, doğru yoldasın.' };
        if (last > 70) return { status: 'Yüksek Risk', color: '#FF9900', desc: 'Gerilim stabil ancak tehlikeli sularda seyrediyor.' };
        return { status: 'Sağlıklı', color: '#B1A8D9', desc: 'İlişki stabil ve kabul edilebilir sınırlar içerisinde.' };
    };

    const trend = getTrendAnalysis();

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#1A114A', '#0D0620', '#080414']}
                style={StyleSheet.absoluteFillObject}
            />

            <View style={styles.header}>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                    <Ionicons name="chevron-down" size={24} color="#B1A8D9" />
                </TouchableOpacity>
                <View style={styles.headerTitleWrap}>
                    <Ionicons name="analytics" size={18} color="#00F0FF" />
                    <Text style={styles.headerTitle}>Risk Timeline</Text>
                </View>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <Animated.View entering={FadeInDown.duration(600).springify()}>
                    <GlassCard style={styles.summaryCard}>
                        <Text style={styles.partyName}>{partyName}</Text>
                        <Text style={styles.subtitle}>{sortedReports.length} Analiz Geçmişi</Text>

                        <View style={styles.trendRow}>
                            <Ionicons name="pulse" size={24} color={trend.color} />
                            <Text style={[styles.trendTitle, { color: trend.color }]}>{trend.status}</Text>
                        </View>
                        <Text style={styles.trendDesc}>{trend.desc}</Text>
                    </GlassCard>
                </Animated.View>

                {sortedReports.length > 0 ? (
                    <Animated.View entering={FadeInDown.delay(200).duration(800)} style={styles.chartWrapper}>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <Svg width={chartWidth} height={chartHeight}>
                                <Defs>
                                    <SvgLinearGradient id="grad" x1="0%" y1="0%" x2="0%" y2="100%">
                                        <Stop offset="0%" stopColor="#FF007F" stopOpacity="1" />
                                        <Stop offset="50%" stopColor="#FF9900" stopOpacity="1" />
                                        <Stop offset="100%" stopColor="#00F0FF" stopOpacity="1" />
                                    </SvgLinearGradient>
                                </Defs>

                                {/* Y Axis Lines */}
                                {[0, 50, 100].map((val, i) => {
                                    const y = chartHeight - padding - (val / 100) * (chartHeight - padding * 2);
                                    return (
                                        <React.Fragment key={`grid-${i}`}>
                                            <Path
                                                d={`M ${padding},${y} L ${chartWidth - padding},${y}`}
                                                stroke="rgba(177, 168, 217, 0.15)"
                                                strokeDasharray="4,4"
                                            />
                                            <SvgText
                                                x={10}
                                                y={y + 4}
                                                fill="rgba(177, 168, 217, 0.5)"
                                                fontSize="10"
                                            >
                                                {val}%
                                            </SvgText>
                                        </React.Fragment>
                                    );
                                })}

                                {/* The Line */}
                                <AnimatedPath
                                    animatedProps={animatedPathProps}
                                    stroke="url(#grad)"
                                    strokeWidth="4"
                                    fill="none"
                                />

                                {/* Data Points */}
                                {sortedReports.map((r, i) => {
                                    return (
                                        <TimelineDataPoint
                                            key={`pt-${i}`}
                                            chartHeight={chartHeight}
                                            chartWidth={chartWidth}
                                            createdAt={r.createdAt}
                                            index={i}
                                            padding={padding}
                                            progress={progress}
                                            reportsLength={sortedReports.length}
                                            riskScore={r.riskScore}
                                        />
                                    );
                                })}
                            </Svg>
                        </ScrollView>
                    </Animated.View>
                ) : (
                    <Text style={styles.emptyText}>Henüz bu profile ait analiz geçmişi bulunmuyor.</Text>
                )}
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#080414',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 16,
    },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(26, 17, 74, 0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitleWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    headerTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
    },
    content: {
        padding: 20,
        paddingBottom: 40,
        gap: 20,
    },
    summaryCard: {
        alignItems: 'center',
        padding: 24,
    },
    partyName: {
        color: '#fff',
        fontSize: 24,
        fontWeight: '900',
        letterSpacing: 1,
    },
    subtitle: {
        color: '#B1A8D9',
        fontSize: 13,
        marginTop: 4,
        marginBottom: 20,
    },
    trendRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 8,
    },
    trendTitle: {
        fontSize: 18,
        fontWeight: '800',
    },
    trendDesc: {
        color: '#E0AAFF',
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
        paddingHorizontal: 10,
    },
    chartWrapper: {
        backgroundColor: 'rgba(26, 17, 74, 0.3)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.1)',
        overflow: 'hidden',
        paddingVertical: 10,
    },
    emptyText: {
        color: '#B1A8D9',
        textAlign: 'center',
        marginTop: 40,
    }
});
