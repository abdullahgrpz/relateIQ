/**
 * Notification service for RelateIQ
 * Uses expo-notifications with graceful fallback for Expo Go
 */

type DayPlan = {
    day: number;
    title: string;
    description: string;
    status: string;
};

let Notifications: any = null;

const getNotifications = async () => {
    if (Notifications) return Notifications;
    try {
        Notifications = await import('expo-notifications');
        return Notifications;
    } catch {
        console.warn('expo-notifications not available');
        return null;
    }
};

/**
 * Request notification permissions
 */
export const requestNotificationPermission = async (): Promise<boolean> => {
    try {
        const N = await getNotifications();
        if (!N) return false;

        const { status: existingStatus } = await N.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
            const { status } = await N.requestPermissionsAsync();
            finalStatus = status;
        }

        return finalStatus === 'granted';
    } catch {
        return false;
    }
};

/**
 * Schedule 7-day plan notifications
 */
export const schedule7DayPlanNotifications = async (dayPlan: DayPlan[]): Promise<void> => {
    try {
        const N = await getNotifications();
        if (!N) return;

        await N.cancelAllScheduledNotificationsAsync();

        const hasPermission = await requestNotificationPermission();
        if (!hasPermission) return;

        for (const plan of dayPlan) {
            if (plan.status === 'completed') continue;

            const triggerDate = new Date();
            triggerDate.setDate(triggerDate.getDate() + (plan.day - 1));
            triggerDate.setHours(9, 0, 0, 0);

            if (triggerDate <= new Date()) continue;

            await N.scheduleNotificationAsync({
                content: {
                    title: `📅 Gün ${plan.day}: ${plan.title}`,
                    body: plan.description,
                    sound: true,
                },
                trigger: { date: triggerDate },
            });
        }
    } catch (e) {
        console.warn('Failed to schedule notifications:', e);
    }
};

/**
 * Cancel all scheduled notifications
 */
export const cancelAllNotifications = async (): Promise<void> => {
    try {
        const N = await getNotifications();
        if (N) await N.cancelAllScheduledNotificationsAsync();
    } catch {
        // Silently fail
    }
};
