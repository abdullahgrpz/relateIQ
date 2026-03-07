import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, Text, TouchableWithoutFeedback, View } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withSpring,
    withTiming
} from 'react-native-reanimated';

interface NeonButtonProps {
    title: string;
    onPress: () => void;
    icon?: keyof typeof Ionicons.glyphMap;
    variant?: 'primary' | 'secondary';
    fullWidth?: boolean;
    disabled?: boolean;
}

export const NeonButton = ({ title, onPress, icon, variant = 'primary', fullWidth, disabled }: NeonButtonProps) => {
    const isPrimary = variant === 'primary';
    const scale = useSharedValue(1);
    const glowOpacity = useSharedValue(0.5);

    useEffect(() => {
        if (isPrimary) {
            glowOpacity.value = withRepeat(
                withSequence(
                    withTiming(0.8, { duration: 1500 }),
                    withTiming(0.4, { duration: 1500 })
                ),
                -1, // infinite
                true // reverse
            );
        }
    }, [glowOpacity, isPrimary]);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ scale: scale.value }],
            shadowOpacity: isPrimary ? glowOpacity.value : 0,
        };
    });

    const handlePressIn = () => {
        scale.value = withSpring(0.95);
    };

    const handlePressOut = () => {
        scale.value = withSpring(1);
    };

    return (
        <TouchableWithoutFeedback
            onPressIn={!disabled ? handlePressIn : undefined}
            onPressOut={!disabled ? handlePressOut : undefined}
            onPress={!disabled ? onPress : undefined}
            disabled={disabled}
        >
            <Animated.View style={[
                styles.button,
                isPrimary ? styles.primaryButton : styles.secondaryButton,
                fullWidth && styles.fullWidth,
                disabled && styles.disabled,
                animatedStyle
            ]}>
                <View style={styles.content}>
                    {icon && <Ionicons name={icon} size={24} color={isPrimary ? '#fff' : '#B1A8D9'} style={styles.icon} />}
                    <Text style={[styles.text, !isPrimary && styles.secondaryText]}>{title}</Text>
                </View>
            </Animated.View>
        </TouchableWithoutFeedback>
    );
};

const styles = StyleSheet.create({
    button: {
        paddingVertical: 16,
        paddingHorizontal: 32,
        borderRadius: 30,
        alignItems: 'center',
        justifyContent: 'center',
    },
    primaryButton: {
        backgroundColor: '#9D4EDD',
        borderWidth: 1,
        borderColor: '#E0AAFF',
        shadowColor: '#FF007F',
        shadowOffset: {
            width: 0,
            height: 0,
        },
        shadowOpacity: 0.5,
        shadowRadius: 10,
        elevation: 5,
    },
    secondaryButton: {
        backgroundColor: 'rgba(26, 17, 74, 0.6)',
        borderWidth: 1,
        borderColor: 'rgba(157, 78, 221, 0.3)',
    },
    fullWidth: {
        width: '100%',
    },
    disabled: {
        opacity: 0.5,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    text: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '600',
        letterSpacing: 0.5,
    },
    secondaryText: {
        color: '#B1A8D9',
    },
    icon: {
        marginRight: 8,
    }
});
