import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { useI18n } from '@/services/i18n';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface TabItem {
    name: string;
    icon: string;
    iconActive: string;
    label: string;
}

interface AnimatedTabBarProps {
    state: any;
    descriptors: any;
    navigation: any;
}

export const AnimatedTabBar = ({ state, descriptors: _descriptors, navigation }: AnimatedTabBarProps) => {
    const insets = useSafeAreaInsets();
    const { t } = useI18n();
    const tabs: TabItem[] = [
        { name: 'index', icon: 'home-outline', iconActive: 'home', label: t('tab.home') },
        { name: 'history', icon: 'time-outline', iconActive: 'time', label: t('tab.history') },
        { name: 'reports', icon: 'document-text-outline', iconActive: 'document-text', label: t('tab.people') },
        { name: 'profile', icon: 'person-outline', iconActive: 'person', label: t('tab.profile') },
    ];
    const leftRoutes = state.routes.filter((route: any) => route.name === 'index' || route.name === 'history');
    const rightRoutes = state.routes.filter((route: any) => route.name === 'reports' || route.name === 'profile');

    const renderTab = (route: any) => {
        const tab = tabs.find((item) => item.name === route.name);
        if (!tab) return null;

        const index = state.routes.findIndex((item: any) => item.key === route.key);
        const isFocused = state.index === index;

        const onPress = () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
            }
        };

        return (
            <TouchableOpacity
                key={route.key}
                onPress={onPress}
                style={styles.tab}
                activeOpacity={0.8}
            >
                <Animated.View style={styles.tabContent}>
                    <View style={[styles.iconContainer, isFocused && styles.iconContainerActive]}>
                        <Ionicons
                            name={(isFocused ? tab.iconActive : tab.icon) as any}
                            size={20}
                            color={isFocused ? '#FF63D2' : '#CBB5F4'}
                        />
                    </View>
                    <Animated.Text
                        style={[
                            styles.label,
                            { color: isFocused ? '#FFE7FB' : '#B9A3E6' },
                            isFocused && styles.labelActive,
                        ]}
                    >
                        {tab.label}
                    </Animated.Text>
                    <View style={[styles.activeIndicator, isFocused && styles.activeIndicatorVisible]} />
                </Animated.View>
            </TouchableOpacity>
        );
    };

    return (
        <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <View style={styles.tabBar}>
                <View style={styles.group}>
                    {leftRoutes.map(renderTab)}
                </View>

                <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        router.push('/upload' as any);
                    }}
                    activeOpacity={0.88}
                >
                    <LinearGradient colors={['#7C3AED', '#EC4899']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFillObject} />
                    <View style={styles.actionButtonContent}>
                        <Ionicons name="sparkles-outline" size={18} color="#FFFFFF" />
                        <Animated.Text style={styles.actionLabel}>{t('tab.analyze')}</Animated.Text>
                    </View>
                </TouchableOpacity>

                <View style={styles.group}>
                    {rightRoutes.map(renderTab)}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingHorizontal: 14,
    },
    tabBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderRadius: 28,
        backgroundColor: 'rgba(13, 5, 28, 0.96)',
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 99, 210, 0.16)',
        borderWidth: 1,
        borderColor: 'rgba(159, 99, 255, 0.16)',
        paddingVertical: Platform.OS === 'ios' ? 10 : 8,
        paddingHorizontal: 10,
        shadowColor: '#9D4EDD',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 18,
        elevation: 10,
    },
    group: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    tab: {
        flex: 1,
        alignItems: 'center',
    },
    tabContent: {
        alignItems: 'center',
        gap: 4,
        paddingVertical: 4,
        minWidth: 0,
    },
    iconContainer: {
        width: 34,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 11,
        borderWidth: 1,
        borderColor: 'transparent',
    },
    iconContainerActive: {
        backgroundColor: 'rgba(255, 99, 210, 0.12)',
        borderColor: 'rgba(255, 99, 210, 0.22)',
    },
    label: {
        fontSize: 11,
        fontWeight: '600',
        letterSpacing: 0.3,
    },
    labelActive: {
        fontWeight: '800',
    },
    activeIndicator: {
        width: 16,
        height: 3,
        borderRadius: 999,
        backgroundColor: 'transparent',
        marginTop: 1,
    },
    activeIndicatorVisible: {
        backgroundColor: '#FF63D2',
        shadowColor: '#FF63D2',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 4,
    },
    actionButton: {
        width: 84,
        height: 54,
        borderRadius: 18,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.14)',
        shadowColor: '#EC4899',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
        elevation: 9,
    },
    actionButtonContent: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
    },
    actionLabel: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 0.4,
    },
});
