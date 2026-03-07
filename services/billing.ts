import { Platform } from 'react-native';

import { getBillingConfigurationStatus, getRevenueCatConfig } from '@/services/appConfig';
import { ensureAnonymousFirebaseUser } from '@/services/firebase';
import {
    type PremiumEntitlementStatus,
    useRelateStore,
} from '@/store/useRelateStore';

import type {
    CustomerInfo,
    CustomerInfoUpdateListener,
    PurchasesError,
    PurchasesOffering,
    PurchasesPackage,
} from 'react-native-purchases';

let hasConfiguredPurchases = false;
let customerInfoListener: CustomerInfoUpdateListener | null = null;
let purchasesModuleUnavailable = false;

const getPurchasesModule = async () => {
    if (purchasesModuleUnavailable) {
        return null;
    }

    try {
        const module = await import('react-native-purchases');
        return module.default ?? (module as any);
    } catch (error: any) {
        purchasesModuleUnavailable = true;
        console.warn('[RelateIQ] RevenueCat module unavailable:', error?.message ?? error);
        return null;
    }
};

const getEntitlementStatusFromCustomerInfo = (
    customerInfo: CustomerInfo | null | undefined
): PremiumEntitlementStatus => {
    const entitlementId = getRevenueCatConfig().entitlementId;
    if (!entitlementId || !customerInfo) {
        return 'inactive';
    }

    const entitlement = customerInfo.entitlements.active[entitlementId];
    if (!entitlement?.isActive) {
        return 'inactive';
    }

    return entitlement.billingIssueDetectedAt ? 'grace' : 'active';
};

const syncCustomerInfoToStore = (customerInfo: CustomerInfo | null | undefined): PremiumEntitlementStatus => {
    const status = getEntitlementStatusFromCustomerInfo(customerInfo);
    const store = useRelateStore.getState();
    store.setPremiumEntitlementStatus(status, new Date().toISOString());

    return status;
};

export const hasPremiumEntitlement = (status: PremiumEntitlementStatus): boolean =>
    status === 'active' || status === 'grace';

export const initializeBilling = async (): Promise<boolean> => {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
        return false;
    }

    if (getBillingConfigurationStatus() !== 'ready') {
        useRelateStore.getState().setPremiumEntitlementStatus('inactive', new Date().toISOString());
        return false;
    }

    if (hasConfiguredPurchases) {
        await refreshBillingStatus();
        return true;
    }

    const config = getRevenueCatConfig();
    const Purchases = await getPurchasesModule();
    if (!Purchases) {
        useRelateStore.getState().setPremiumEntitlementStatus('inactive', new Date().toISOString());
        return false;
    }

    Purchases.setLogLevel(__DEV__ ? Purchases.LOG_LEVEL.DEBUG : Purchases.LOG_LEVEL.INFO);
    Purchases.configure({
        apiKey: config.apiKey!,
    });

    if (!customerInfoListener) {
        customerInfoListener = (customerInfo) => {
            syncCustomerInfoToStore(customerInfo);
        };
        Purchases.addCustomerInfoUpdateListener(customerInfoListener);
    }

    const firebaseUser = await ensureAnonymousFirebaseUser();
    if (firebaseUser) {
        try {
            await Purchases.logIn(firebaseUser.uid);
        } catch (e) {
            console.warn('[RelateIQ] RevenueCat login failed:', e);
        }
    }

    hasConfiguredPurchases = true;
    await refreshBillingStatus();
    return true;
};

export const refreshBillingStatus = async (): Promise<PremiumEntitlementStatus> => {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
        return 'inactive';
    }

    if (getBillingConfigurationStatus() !== 'ready') {
        useRelateStore.getState().setPremiumEntitlementStatus('inactive', new Date().toISOString());
        return 'inactive';
    }

    try {
        const Purchases = await getPurchasesModule();
        if (!Purchases) {
            useRelateStore.getState().setPremiumEntitlementStatus('inactive', new Date().toISOString());
            return 'inactive';
        }
        const customerInfo = await Purchases.getCustomerInfo();
        return syncCustomerInfoToStore(customerInfo);
    } catch (error: any) {
        console.warn('[RelateIQ] Billing status refresh failed:', error?.message ?? error);
        useRelateStore.getState().setPremiumEntitlementStatus('unknown', new Date().toISOString());
        return 'unknown';
    }
};

export const getPaywallOffering = async (): Promise<PurchasesOffering | null> => {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
        return null;
    }

    if (getBillingConfigurationStatus() !== 'ready') {
        return null;
    }

    await initializeBilling();

    const config = getRevenueCatConfig();
    const Purchases = await getPurchasesModule();
    if (!Purchases) {
        return null;
    }

    if (config.placementId) {
        const placementOffering = await Purchases.getCurrentOfferingForPlacement(config.placementId);
        if (placementOffering) {
            return placementOffering;
        }
    }

    const offerings = await Purchases.getOfferings();
    if (config.offeringId && offerings.all[config.offeringId]) {
        return offerings.all[config.offeringId];
    }

    return offerings.current;
};

export const purchaseBillingPackage = async (
    targetPackage: PurchasesPackage
): Promise<PremiumEntitlementStatus> => {
    const ready = await initializeBilling();
    if (!ready) {
        throw new Error('Billing bu cihaz veya build icin hazir degil.');
    }
    const Purchases = await getPurchasesModule();
    if (!Purchases) {
        throw new Error('Billing modülü bu build içinde yüklenemedi.');
    }
    const result = await Purchases.purchasePackage(targetPackage);
    return syncCustomerInfoToStore(result.customerInfo);
};

export const restoreBillingPurchases = async (): Promise<PremiumEntitlementStatus> => {
    const ready = await initializeBilling();
    if (!ready) {
        throw new Error('Billing bu cihaz veya build icin hazir degil.');
    }
    const Purchases = await getPurchasesModule();
    if (!Purchases) {
        throw new Error('Billing modülü bu build içinde yüklenemedi.');
    }
    const customerInfo = await Purchases.restorePurchases();
    return syncCustomerInfoToStore(customerInfo);
};

export const isPurchaseCancelledError = (error: unknown): boolean => {
    const candidate = error as PurchasesError | null;
    if (!candidate) return false;
    return (
        candidate.userCancelled === true ||
        String(candidate.code) === '1'
    );
};
