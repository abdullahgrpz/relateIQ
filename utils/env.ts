/**
 * Reads public Expo env vars in one place and falls back to embedded Expo config
 * so standalone APK builds can still resolve runtime configuration.
 */

import Constants from 'expo-constants';

type EmbeddedEnvContainer = {
    publicEnv?: Record<string, string | undefined> | null;
};

const getEmbeddedEnv = (): Record<string, string | undefined> => {
    const expoExtra = (Constants.expoConfig?.extra as EmbeddedEnvContainer | undefined)?.publicEnv;
    if (expoExtra) return expoExtra;

    const manifestExtra = ((Constants as any)?.manifest?.extra as EmbeddedEnvContainer | undefined)?.publicEnv;
    if (manifestExtra) return manifestExtra;

    return {};
};

export const getPublicEnv = (key: string): string | null => {
    const runtimeValue = process.env[key];
    const embeddedValue = getEmbeddedEnv()[key];
    const value = runtimeValue ?? embeddedValue ?? null;
    if (!value) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
};

export const getRequiredPublicEnv = (key: string): string => {
    const value = getPublicEnv(key);
    if (!value) {
        throw new Error(`Eksik ortam değişkeni: ${key}`);
    }
    return value;
};
