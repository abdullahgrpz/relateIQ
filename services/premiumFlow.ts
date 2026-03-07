import { router } from 'expo-router';

import type { PendingActionRef } from '@/services/monetization';
import { useRelateStore } from '@/store/useRelateStore';

export const openPaywallForFeature = (action: PendingActionRef): void => {
    const store = useRelateStore.getState();
    store.setPendingAction(action);
    store.setShowQuotaModal(false);
    router.push('/paywall' as any);
};
