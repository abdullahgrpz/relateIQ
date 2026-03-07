import { useI18n } from '@/services/i18n';
import { useRelateStore } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

export const AppLockScreen = ({ children }: { children: React.ReactNode }) => {
    const { isAppLockEnabled } = useRelateStore();
    const { t } = useI18n();
    const [isLocked, setIsLocked] = useState(false);
    const [authFailed, setAuthFailed] = useState(false);
    const appStateRef = useRef<AppStateStatus>(AppState.currentState);

    const authenticate = useCallback(async () => {
        if (!isAppLockEnabled) return;

        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();

        if (!hasHardware || !isEnrolled) {
            setIsLocked(false);
            return;
        }

        try {
            const result = await LocalAuthentication.authenticateAsync({
                promptMessage: t('appLock.prompt'),
                fallbackLabel: t('appLock.fallback'),
                cancelLabel: t('appLock.cancel'),
                disableDeviceFallback: false,
            });

            if (result.success) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                setIsLocked(false);
                setAuthFailed(false);
            } else {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                setAuthFailed(true);
            }
        } catch (error) {
            console.error('Biometric auth error:', error);
            setAuthFailed(true);
        }
    }, [isAppLockEnabled, t]);

    useEffect(() => {
        if (isAppLockEnabled) {
            setIsLocked(true);
            setAuthFailed(false);
            void authenticate();
        } else {
            setIsLocked(false);
            setAuthFailed(false);
        }
    }, [authenticate, isAppLockEnabled]);

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (nextAppState) => {
            const previousState = appStateRef.current;

            if (previousState.match(/inactive|background/) && nextAppState === 'active' && isAppLockEnabled) {
                setIsLocked(true);
                setAuthFailed(false);
                void authenticate();
            } else if ((nextAppState === 'background' || nextAppState === 'inactive') && isAppLockEnabled) {
                setIsLocked(true);
            }

            appStateRef.current = nextAppState;
        });

        return () => {
            subscription.remove();
        };
    }, [authenticate, isAppLockEnabled]);

    return (
        <View style={{ flex: 1 }}>
            {children}

            {isLocked && isAppLockEnabled && (
                <Animated.View entering={FadeIn.duration(300)} exiting={FadeOut.duration(300)} style={StyleSheet.absoluteFill}>
                    <BlurView intensity={100} tint="dark" style={styles.blurContainer}>
                        <LinearGradient
                            colors={['rgba(8, 4, 20, 0.95)', 'rgba(13, 6, 32, 0.98)', '#080414']}
                            style={StyleSheet.absoluteFillObject}
                        />

                        <View style={styles.content}>
                            <View style={[styles.iconContainer, authFailed && styles.iconContainerError]}>
                                <Ionicons name={authFailed ? "lock-closed" : "finger-print"} size={64} color={authFailed ? "#FF007F" : "#00F0FF"} />
                            </View>

                            <Text style={styles.title}>{t('appLock.title')}</Text>
                            <Text style={styles.subtitle}>
                                {authFailed ? t('appLock.subtitleFail') : t('appLock.subtitleReq')}
                            </Text>

                            <TouchableOpacity style={styles.button} onPress={() => void authenticate()} activeOpacity={0.8}>
                                <LinearGradient
                                    colors={authFailed ? ['#FF007F', '#C2005F'] : ['#00F0FF', '#007AA3']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={StyleSheet.absoluteFillObject}
                                />
                                <Text style={styles.buttonText}>{authFailed ? t('appLock.btnFail') : t('appLock.btnUnlock')}</Text>
                            </TouchableOpacity>
                        </View>
                    </BlurView>
                </Animated.View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    blurContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
        elevation: 9999,
    },
    content: {
        alignItems: 'center',
        paddingHorizontal: 32,
    },
    iconContainer: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: 'rgba(0, 240, 255, 0.1)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
        borderWidth: 1,
        borderColor: 'rgba(0, 240, 255, 0.3)',
    },
    iconContainerError: {
        backgroundColor: 'rgba(255, 0, 127, 0.1)',
        borderColor: 'rgba(255, 0, 127, 0.3)',
    },
    title: {
        color: '#fff',
        fontSize: 28,
        fontWeight: '800',
        marginBottom: 12,
        letterSpacing: 0.5,
    },
    subtitle: {
        color: '#B1A8D9',
        fontSize: 15,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 40,
    },
    button: {
        width: 200,
        height: 56,
        borderRadius: 28,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#00F0FF',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
    },
    buttonText: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
});
