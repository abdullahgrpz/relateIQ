import * as SecureStore from 'expo-secure-store';

const INSTALLATION_ID_KEY = 'relateiq_installation_id';

let cachedInstallationId: string | null = null;

const createInstallationId = (): string =>
    `riq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

export const getInstallationId = async (): Promise<string> => {
    if (cachedInstallationId) return cachedInstallationId;

    try {
        const isAvailable = await SecureStore.isAvailableAsync();
        if (!isAvailable) {
            cachedInstallationId = createInstallationId();
            return cachedInstallationId;
        }

        const existing = await SecureStore.getItemAsync(INSTALLATION_ID_KEY);
        if (existing?.trim()) {
            cachedInstallationId = existing.trim();
            return cachedInstallationId;
        }

        const nextInstallationId = createInstallationId();
        await SecureStore.setItemAsync(INSTALLATION_ID_KEY, nextInstallationId);
        cachedInstallationId = nextInstallationId;
        return nextInstallationId;
    } catch (error) {
        console.warn('[RelateIQ] Secure installation ID fallback:', error);
        cachedInstallationId ??= createInstallationId();
        return cachedInstallationId;
    }
};
