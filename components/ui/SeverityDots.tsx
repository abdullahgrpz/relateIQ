import React from 'react';
import { StyleSheet, View } from 'react-native';

interface SeverityDotsProps {
    severity: number; // 1-5
    color: string;
    size?: number;
}

export const SeverityDots = ({ severity, color, size = 8 }: SeverityDotsProps) => {
    return (
        <View style={styles.container}>
            {Array.from({ length: 5 }, (_, i) => (
                <View
                    key={i}
                    style={[
                        styles.dot,
                        {
                            width: size,
                            height: size,
                            borderRadius: size / 2,
                            backgroundColor: i < severity ? color : 'rgba(177, 168, 217, 0.15)',
                            shadowColor: i < severity ? color : 'transparent',
                            shadowOpacity: i < severity ? 0.6 : 0,
                            shadowRadius: 4,
                            shadowOffset: { width: 0, height: 0 },
                        },
                    ]}
                />
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        gap: 4,
    },
    dot: {},
});
